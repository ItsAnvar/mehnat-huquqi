import {validMamuriy} from './mamuriy-api.mjs';
// Telegram Mini Apps • https://core.telegram.org/bots/webapps#validating-data-for-third-party-use
import {owner,manage} from './management.mjs';
import {publications} from './cms.mjs';
import {matchmaking} from './durak-match.mjs';
import {validNotariat} from './subject-api.mjs';
import {validSud} from './sud-api.mjs';
import {validJinoyat} from './jinoyat-api.mjs';
import {library} from './library-api.mjs';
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

function telegramPhoto(value) {
  if(typeof value!=='string'||value.length>1024)return '';
  try {
    const url=new URL(value);
    const allowed=/^(?:t\.me|(?:[a-z0-9-]+\.)*(?:telegram\.org|telesco\.pe))$/i;
    if(url.protocol!=='https:'||url.port||url.username||url.password||!allowed.test(url.hostname))return '';
    if(url.hostname==='t.me'&&!url.pathname.startsWith('/i/userpic/'))return '';
    return url.href;
  } catch {return ''}
}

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
    const name=[u.first_name,u.last_name].filter(v=>typeof v==='string').join(' ').replace(/\s+/gu,' ').trim();
    const photo=telegramPhoto(u.photo_url);
    return {id:String(u.id),name:Array.from(name).slice(0,128).join(''),...(photo?{photo}:{})};
  } catch {return null}
}

const limits={university:120,course:20,group:32};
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
     !Array.isArray(data.missed)||data.missed.length>1000||!natural(data.active)||data.active>16) return false;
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

// Yozma ishlar o‘quv holatidan alohida saqlanadi. Qayta yuborish
// bir xil javobni ikkinchi marta yozmaydi.
async function writtenAnswers(sql,user,subject,body){
  const {entry,before}=body;
  if(entry!==undefined){
    if(!object(entry)||typeof entry.id!=='string'||!/^(q(?:[1-9]\d?|1\d\d|200)|c(?:[1-9]\d?|100))$/.test(entry.id)||
       typeof entry.uid!=='string'||!/^[a-f0-9]{32}$/.test(entry.uid)||
       typeof entry.text!=='string'||!entry.text.trim()||entry.text.length>12000||entry.text.includes('\0')||
       !natural(entry.time)||entry.time<1||entry.time>Date.now()+86400000)return err(400);
  }else if(before!==undefined&&(!natural(before)||!before))return err(400);
  await sql(`CREATE TABLE IF NOT EXISTS written_answers (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id),
    subject TEXT NOT NULL REFERENCES subjects(id),
    uid TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL, written INTEGER NOT NULL,
    UNIQUE(user_id,subject,uid)
  )`).run();
  if(entry){
    const {uid,id,text,time}=entry;
    const res=await sql(`INSERT INTO written_answers(user_id,subject,uid,question,answer,written)
      VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,subject,uid) DO NOTHING`,user,subject,uid,id,text,time).run();
    if(!res.meta.changes){
      const row=await sql('SELECT question,answer,written FROM written_answers WHERE user_id=? AND subject=? AND uid=?',user,subject,uid).first();
      if(row?.question!==id||row.answer!==text||row.written!==time)return err(409);
    }
    return reply({uid});
  }
  await sql('CREATE INDEX IF NOT EXISTS written_history ON written_answers(user_id,subject,seq)').run();
  const {results}=await sql(`SELECT seq,uid,question AS id,answer AS text,written AS time FROM written_answers
    WHERE user_id=? AND subject=? AND seq<? ORDER BY seq DESC LIMIT 25`,user,subject,before??Number.MAX_SAFE_INTEGER).all();
  return reply({entries:results,before:results.length===25?results.at(-1).seq:null});
}

async function handle(req,env,authenticate){
  const url=new URL(req.url), path=url.pathname;
  if(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin) return err(403);
  const isLibrary=path==='/api/library', listLibrary=isLibrary&&req.method==='GET';
  if(!listLibrary&&((req.method!=='POST'&&!(isLibrary&&req.method==='PUT'))||
     req.headers.get('Content-Type')?.split(';')[0]!=='application/json'))return err(405);
  if(!env.DB||!env.BOT_ID) return err(503);
  const max=path==='/api/progress'?524288:path==='/api/admin/cms'?160000:path==='/api/writing'?80000:20000;
  if(Number(req.headers.get('Content-Length'))>max) return err(413);
  let body={};
  if(!listLibrary)try {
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
  const titles={mamuriy:'Ma’muriy huquq',notariat:'Notariat',jinoyat:'Jinoyat huquqi',sud:'Sud hokimiyati'};
  const secondary=typeof subject==='string'&&Object.hasOwn(titles,subject);
  if(!isLibrary&&subject!=='mehnat'&&!(secondary&&(path==='/api/subject'||path==='/api/progress'))) return err(404);
  if(path==='/api/materials')return publications({db,sql,body,reply});
  if(path==='/api/login'){
    const user=await authenticate(body.initData,env.BOT_ID);
    if(!user) return err(401);
    const token=hex(crypto.getRandomValues(new Uint8Array(32)));
    const results=await db.batch([
      sql('DELETE FROM sessions WHERE expires <= ?',now()),
      sql(`INSERT INTO users (id,profile) VALUES (?,json_object('telegramName',?,'telegramPhoto',?))
           ON CONFLICT(id) DO UPDATE SET profile=json_set(users.profile,
             '$.telegramName',coalesce(nullif(?,''),json_extract(users.profile,'$.telegramName')),
             '$.telegramPhoto',?)
           WHERE (?<>'' AND json_extract(users.profile,'$.telegramName') IS NOT ?)
              OR json_extract(users.profile,'$.telegramPhoto') IS NOT ?`,
           user.id,user.name,user.photo||null,user.name,user.photo||null,user.name,user.name,user.photo||null),
      sql('INSERT INTO sessions VALUES (?,?,?)',await digest(token),user.id,now()+43200),
      sql("SELECT json_remove(profile,'$.telegramName','$.telegramPhoto','$.name') AS profile,revision FROM users WHERE id=?",user.id),
      read(user.id,subject)
    ]);
    const row=results[3].results[0], progress=results[4].results[0];
    return reply({user,token,admin:await owner(user.id,env,digest),features:3,profile:JSON.parse(row.profile),profileRev:row.revision,
      data:progress?JSON.parse(progress.data):null,revision:progress?.revision??0});
  }
  const auth=req.headers.get('Authorization')||'';
  if(path!=='/api/admin/exchange'&&!/^Bearer [a-f0-9]{64}$/.test(auth)) return err(401);
  const hash=auth?await digest(auth.slice(7)):null;
  const session=hash?await sql('SELECT user_id FROM sessions WHERE digest=? AND expires>?',hash,now()).first():null;
  if(path.startsWith('/api/admin/')||['/api/visit','/api/report','/api/myreports'].includes(path)){
    return manage({path,env,db,sql,body,session,hash,digest,reply,err,now,random:n=>hex(crypto.getRandomValues(new Uint8Array(n)))});
  }
  if(!session)return err(401);
  const id=session.user_id, rev=body.revision;
  if(isLibrary)return library({db,sql,id,body,method:req.method,reply,err});
  if(path==='/api/subject'){
    if(!secondary)return err(404);
    const row=await read(id,subject).first();
    return reply({data:row?JSON.parse(row.data):null,revision:row?.revision??0,updated:row?.updated??null});
  }
  if(path==='/api/durak')return matchmaking({db,sql,id,body,reply,err});
  if(path==='/api/writing')return writtenAnswers(sql,id,subject,body);
  if(!natural(rev))return err(400);
  if(path==='/api/profile'){
    const profile=cleanProfile(body.profile);
    if(!profile)return err(400);
    const res=await sql('UPDATE users SET profile=json_patch(profile,?),revision=revision+1 WHERE id=? AND revision=?',JSON.stringify(profile),id,rev).run();
    return res.meta.changes===1?reply({profile,revision:rev+1}):err(409);
  }
  if(path!=='/api/progress')return err(404);
  const validate=subject==='mamuriy'?validMamuriy:subject==='sud'?validSud:subject==='jinoyat'?validJinoyat:subject==='notariat'?validNotariat:safeSnapshot;
  if(!validate(body.data))return err(400);
  const data=JSON.stringify(body.data);
  const change=rev===0
    ?sql('INSERT OR IGNORE INTO progress VALUES (?,?,?,1,?)',id,subject,data,now())
    :sql('UPDATE progress SET data=?,revision=revision+1,updated=? WHERE user_id=? AND subject=? AND revision=?',data,now(),id,subject,rev);
  const batch=[change,read(id,subject)];
  // Amaldagi D1 bazasida faqat mehnat fani bo‘lishi mumkin. Birinchi saqlashda
  // yetishmayotgan fan va natija bitta tranzaksiyada qo‘shiladi.
  if(secondary&&rev===0)batch.unshift(sql('INSERT OR IGNORE INTO subjects(id,title) VALUES(?,?)',subject,titles[subject]));
  const [result,latest]=(await db.batch(batch)).slice(-2);
  const current=latest.results[0];
  if(!result.meta.changes&&current?.data!==data)return reply(secondary?{data:current?JSON.parse(current.data):null,revision:current?.revision??0,updated:current?.updated??null}:{revision:current?.revision??0,updated:current?.updated},409);
  return reply({revision:current.revision});
}

export function makeWorker(authenticate=verify){
  return {async fetch(req,env){
    try{return await handle(req,env,authenticate)}catch{return err(503)}
  }};
}
export default makeWorker();



