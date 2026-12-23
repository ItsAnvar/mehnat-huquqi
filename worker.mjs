// Telegram Mini Apps • https://core.telegram.org/bots/webapps#validating-data-for-third-party-use
const TG_KEY = 'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d';
const utf = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(s))));
const now = () => Math.floor(Date.now()/1000);
const reply = (body,status=200) => Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const err = code => reply({error:code},code);
const object = x => x && typeof x==='object' && !Array.isArray(x);
const natural = x => Number.isSafeInteger(x) && x>=0;

export async function verify(raw,bot,publicKey=TG_KEY) {
  if(typeof raw!=='string'||raw.length>16384||!/^\d+$/.test(bot)) return null;
  try {
    const p=new URLSearchParams(raw), keys=[...p.keys()];
    if(new Set(keys).size!==keys.length || [...p].some(([k,v])=> !/^\w+$/.test(k)||/[\r\n]/.test(v))) return null;
    const age=now()-Number(p.get('auth_date'));
    if(!Number.isInteger(age)||age>300||age< -30) return null;
    const sig=p.get('signature');
    if(!/^[\w-]{86}(==)?$/.test(sig)) return null;
    const bytes=Uint8Array.from(atob(sig.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    p.delete('hash'); p.delete('signature'); p.sort();
    const message=[bot+':WebAppData', ...Array.from(p,([k,v])=>k+'='+v)].join('\n');
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(publicKey.match(/../g),x=>parseInt(x,16)), 'Ed25519',false,['verify']);
    if(!await crypto.subtle.verify('Ed25519',key,bytes,utf.encode(message))) return null;
    const u=JSON.parse(p.get('user'));
    if(!natural(u?.id)||!u.id||u.is_bot) return null;
    return {id:String(u.id),name:String(u.first_name||'Talaba').slice(0,80)};
  } catch {return null}
}

const limits={name:80,university:120,course:20,group:32};
function cleanProfile(input){
  if(!object(input)) return null;
  const out={};
  for(const [field,max] of Object.entries(limits)){
    const value=input[field]??'';
    if(typeof value!=='string'||value.length>max||/[\x00-\x1f]/.test(value)) return null;
    out[field]=value.trim();
  }
  return out;
}
// Faqat mashq holati. Reyting ballari uchun bu qiymatlarga tayanilmaydi.
function safeSnapshot(data){
  if(!object(data)||!object(data.sessions)||!Array.isArray(data.log)||data.log.length>50||
     !Array.isArray(data.missed)||data.missed.length>200||!natural(data.active)||data.active>16) return false;
  const stack=[[data,0]];
  while(stack.length){
    const [v,d]=stack.pop();
    if(d>10) return false;
    if(v===null||typeof v==='boolean'||natural(v)) continue;
    if(typeof v==='string'){
      if(v.length>64||!/^[\p{L}\p{N} .,:/‘’'\-]*$/u.test(v)) return false;
    }else if(typeof v==='object'){
      for(const [k,x] of Object.entries(v)){
        if(!/^[a-zA-Z0-9]{1,32}$/.test(k)||k==='constructor'||k==='prototype') return false;
        stack.push([x,d+1]);
      }
    }else return false;
  }
  return true;
}

async function handle(req,env,authenticate){
  const url=new URL(req.url), path=url.pathname;
  if(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin) return err(403);
  if(req.method!=='POST'||req.headers.get('Content-Type')?.split(';')[0]!=='application/json') return err(405);
  if(!env.DB||!env.BOT_ID) return err(503);
  const max=path==='/api/progress'?524288:20000;
  if(Number(req.headers.get('Content-Length'))>max) return err(413);
  let body;
  try {
    const reader=req.body.getReader(), decoder=new TextDecoder();
    let total=0,text='';
    for(;;){
      const {done,value}=await reader.read();
      if(done) break;
      total+=value.length;
      if(total>max) {await reader.cancel();return err(413)}
      text+=decoder.decode(value,{stream:true});
    }
    body=JSON.parse(text+decoder.decode());
    if(!object(body))return err(400);
  }catch{return err(400)}
  const db=env.DB, sql=(s,...args)=>db.prepare(s).bind(...args);
  const read=(id,subject)=>sql('SELECT data,revision,updated FROM progress WHERE user_id=? AND subject=?',id,subject);
  const subject=body.subject;
  if(subject!=='mehnat') return err(404);
  if(path==='/api/login'){
    const user=await authenticate(body.initData,env.BOT_ID);
    if(!user) return err(401);
    const token=hex(crypto.getRandomValues(new Uint8Array(32)));
    const results=await db.batch([
      sql('DELETE FROM sessions WHERE expires <= ?',now()),
      sql('INSERT OR IGNORE INTO users (id) VALUES (?)',user.id),
      sql('INSERT INTO sessions VALUES (?,?,?)',await digest(token),user.id,now()+43200),
      sql('SELECT profile,revision FROM users WHERE id=?',user.id),
      read(user.id,subject)
    ]);
    const row=results[3].results[0], progress=results[4].results[0];
    return reply({user,token,profile:JSON.parse(row.profile),profileRev:row.revision,
      data:progress?JSON.parse(progress.data):null,revision:progress?.revision??0});
  }
  const auth=req.headers.get('Authorization')||'';
  if(!/^Bearer [a-f0-9]{64}$/.test(auth)) return err(401);
  const session=await sql('SELECT user_id FROM sessions WHERE digest=? AND expires>?',await digest(auth.slice(7)),now()).first();
  if(!session)return err(401);
  const id=session.user_id, rev=body.revision;
  if(!natural(rev))return err(400);
  if(path==='/api/profile'){
    const profile=cleanProfile(body.profile);
    if(!profile)return err(400);
    const res=await sql('UPDATE users SET profile=?,revision=revision+1 WHERE id=? AND revision=?',JSON.stringify(profile),id,rev).run();
    return res.meta.changes===1?reply({profile,revision:rev+1}):err(409);
  }
  if(path!=='/api/progress')return err(404);
  if(!safeSnapshot(body.data))return err(400);
  const data=JSON.stringify(body.data);
  const change=rev===0
    ?sql('INSERT OR IGNORE INTO progress VALUES (?,?,?,1,?)',id,subject,data,now())
    :sql('UPDATE progress SET data=?,revision=revision+1,updated=? WHERE user_id=? AND subject=? AND revision=?',data,now(),id,subject,rev);
  const [result,latest]=await db.batch([change,read(id,subject)]);
  const current=latest.results[0];
  if(!result.meta.changes&&current?.data!==data)return reply({revision:current?.revision??0,updated:current?.updated},409);
  return reply({revision:current.revision});
}

export function makeWorker(authenticate=verify){
  return {async fetch(req,env){
    try{return await handle(req,env,authenticate)}catch{return err(503)}
  }};
}
export default makeWorker();

