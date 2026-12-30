import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {makeWorker,verify} from './worker.mjs';
const sql=new DatabaseSync(':memory:');
sql.exec(fs.readFileSync('schema.sql','utf8'));
const DB={
  prepare(query){
    const s=sql.prepare(query);
    return {bind(...args){return {
      all:()=>({results:s.all(...args)}),
      run:()=>({meta:s.run(...args)}), first:()=>s.get(...args),
      execute:()=>s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}
    }}};
  },
  batch(q){return q.map(x=>x.execute())}
};
const bot='8183589302';
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const pub=Buffer.from(await crypto.subtle.exportKey('raw',keys.publicKey)).toString('hex');
async function signed(id,age=0,first_name='Sinov',last_name='',photo_url){
  const p=new URLSearchParams({user:JSON.stringify({id,first_name,last_name,photo_url,username:'other_handle'}),auth_date:Math.floor(Date.now()/1000)-age,query_id:'abc'});
  const msg=bot+':WebAppData\nauth_date='+p.get('auth_date')+'\nquery_id=abc\nuser='+p.get('user');
  p.set('signature',Buffer.from(await crypto.subtle.sign('Ed25519',keys.privateKey,Buffer.from(msg))).toString('base64url'));
  p.set('hash','unused');return p.toString();
}
const auth=(s,b)=>verify(s,b,pub);
const worker=makeWorker(auth);
async function api(path,data,token='',origin='https://test.local'){
  const req=new Request('https://test.local/api/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({subject:'mehnat',...data})});
  const r=await worker.fetch(req,{BOT_ID:bot,DB});
  return {status:r.status,...await r.json()};
}
const avatarUrl='https://t.me/i/userpic/320/test.jpg';
const pictured=await signed(937,0,'Nodira','',avatarUrl);
assert.equal((await auth(pictured,bot)).photo,avatarUrl);
assert.equal((await auth(await signed(938,0,'Ali','','https://t.me.example.com/i/userpic/320/test.jpg'),bot)).photo,undefined);
const raw=await signed(101);
assert.equal(await verify(raw,bot),null);
assert.equal(await auth(raw,'123'),null);
for(const initData of ['bad',raw+'&user=2',raw.replace('Sinov','Soxta'),await signed(101,301),await signed(102,-90)]){
  assert.equal((await api('login',{initData})).status,401);
}
const login=async id=>api('login',{initData:await signed(id)});
const a=await login(101),b=await login(102);
assert.equal(a.user.id,'101');assert.equal(b.data,null);
assert.equal((await api('progress',{})).status,401);
const data={sessions:{},log:[],missed:[4],active:0,kazuslarV2:{id:45,work:{45:{phase:3,index:1}}}};
const req={revision:0,data};
assert.equal((await api('progress',req,a.token,'https://other.local')).status,403);
assert.equal((await api('progress',{...req,subject:'other'},a.token)).status,404);
assert.equal((await api('progress',{...req,data:{...data,termBest:'<script>'}},a.token)).status,400);
assert.equal((await api('progress',{...req,data:{...data,huge:'a'.repeat(525000)}},a.token)).status,413);
assert.equal((await api('progress',req,a.token)).revision,1);
assert.equal((await api('progress',req,a.token)).revision,1);
assert.equal((await api('progress',{...req,data:{...data,active:2}},a.token)).status,409);
assert.equal((await api('progress',{...req,revision:1,data:{...data,active:2}},a.token)).revision,2);
assert.equal((await login(101)).data.kazuslarV2.work[45].phase,3);
assert.equal((await login(102)).data,null);
assert.equal((await api('profile',{revision:0,profile:{name:' Nodira '},userId:'102'},a.token)).revision,1);
assert.equal((await api('profile',{revision:0,profile:{}},a.token)).status,409);
assert.equal((await login(101)).profile.name,undefined);
assert.deepEqual((await login(102)).profile,{});
const entry={id:'q200',text:'Yozma javob.\nQonun <va> uning qo‘llanishi.',uid:'a'.repeat(32),time:Date.now()};
assert.equal((await api('writing',{entry})).status,401);
for(const bad of [{id:'q0'},{id:'q201'},{id:'c101'},{uid:'!'},{time:-1},{text:' '},{text:'x'.repeat(12001)}])
  assert.equal((await api('writing',{entry:{...entry,...bad}},a.token)).status,400);
assert.equal((await api('writing',{entry,userId:'102'},a.token)).uid,entry.uid);
assert.equal((await api('writing',{entry},a.token)).uid,entry.uid);
assert.equal((await api('writing',{entry:{...entry,text:'yangi'}},a.token)).status,409);
assert.deepEqual((await api('writing',{},b.token)).entries,[]);
const mine=(await api('writing',{},(await login(101)).token)).entries;
assert.equal(mine.length,1);
assert.equal(mine[0].text,entry.text);
for(let i=0;i<25;i++){
  const row={...entry,id:'c100',uid:i.toString(16).padStart(32,'0')};
  assert.equal((await api('writing',{entry:row},a.token)).uid,row.uid);
}
const firstPage=await api('writing',{},a.token);
assert.equal(firstPage.entries.length,25);
assert.deepEqual((await api('writing',{before:firstPage.before},a.token)).entries,mine);
const storage={};
const local={read:k=>storage[k],put:(k,v)=>!!(storage[k]=v),remove:k=>delete storage[k]};
const factory=new Function('localStorage','window',fs.readFileSync('writing.js','utf8')+'\nreturn createWriting;')(storage,{addEventListener(){}});
let online=false;
const mock=async (...args)=>{if(!online)throw Error();return api(...args)};
const guest=factory({ctx:{},api:mock,local});
await guest.put('q1','Mehmon javobi');
const cloud=factory({ctx:{key:'u102',login:b},api:mock,local});
assert.equal((await cloud.put('c1','Oflayn javob')).pending,true);
assert.equal((await cloud.list()).length,1);
assert(cloud.offline);
online=true;
assert.equal((await cloud.list())[0].pending,false);
assert.equal((await api('writing',{},b.token)).entries[0].text,'Oflayn javob');
assert.equal((await guest.list())[0].text,'Mehmon javobi');
assert.equal(Object.keys(storage).length,1);
sql.exec('UPDATE sessions SET expires=0');
assert.equal((await api('writing',{},a.token)).status,401);
assert.equal((await api('progress',req,a.token)).status,401);
// Verify full-capacity statV1 payload fits unchanged safeSnapshot rules and 512 KB limit
const fullQ=Object.fromEntries(Array.from({length:200},(_,i)=>[String(i),[2,2,5,1,4,1,20261223,1]]));
const fullC=Object.fromEntries(Array.from({length:100},(_,i)=>[String(i+1),{r:3,b:9,p:6,l:9,d:3,f:2,h:1,w:2,ld:20261223,s:2}]));
const fullD=Object.fromEntries(Array.from({length:120},(_,i)=>[String(20260101+i),[20,16,4,2,1,15,2,1800]]));
const statData={
  ...data,
  statV1:{
    v:1,start:20260101,lastDay:20261223,q:fullQ,c:fullC,d:fullD,
    g:{rounds:12,practiceRounds:3,totalPoints:840,totalCards:120,defHit:48,defTotal:60,sitHit:42,sitTotal:60,best:90},
    m:{sec:36000,testSec:18000,caseSec:14000,gameSec:4000,retries:15,testRetries:9,caseRetries:6,xatolarFixed:11,xatolarAttempts:14}
  }
};
const statSize=Buffer.byteLength(JSON.stringify(statData));
assert(statSize<40000,'statV1 kutilganidan katta: '+statSize);
const cUser=await login(103);
assert.equal((await api('progress',{revision:0,data:statData},cUser.token)).revision,1);
assert.equal((await login(103)).data.statV1.m.xatolarFixed,11);
assert.equal((await api('progress',{revision:1,data:{...statData,statV1:{...statData.statV1,bad_key:1}}},cUser.token)).status,400);
assert.equal((await api('progress',{revision:1,data:{...statData,statV1:{...statData.statV1,v:-1}}},cUser.token)).status,400);
console.log('Telegram imzosi, foydalanuvchi ajratilishi, profil, natijalar va statV1 ('+statSize+' bayt) tekshirildi.');


// Test the complete progress payload, including all topic and case sessions.
const src=fs.readFileSync('index.html','utf8');
const cases=JSON.parse(src.match(/const caseBank=(.*);/)[1]);
const tick=String.fromCharCode(96);
const rows=src.split('const bank='+tick)[1].split(tick)[0].trim().split(/\r?\n/);
const questions=[];
let topic=0;
for(const row of rows){
  if(row.startsWith('#')){topic++;continue}
  const group=row.split('|')[7];
  questions.push({id:questions.length,topic:group?Number(group):topic,scenario:!!group});
}
assert.equal(questions.length,200);
assert.equal(cases.length,100);
const sessions={};
for(const mode of ['','v'])for(let i=0;i<=topic;i++){
  const ids=questions.filter(q=>(!mode||q.scenario)&&(!i||q.topic===i)).map(q=>q.id);
  sessions[mode+i]={ids,pos:ids.length-1,picks:Object.fromEntries(ids.map(id=>[id,2])),
    order:ids.map(()=>[3,2,0,1]),time:2400,done:true};
}
const work={};
for(const c of cases){
  const n=c.links.length;
  work[c.id]={found:c.parts.flatMap((p,i)=>typeof p==='number'?[i]:[]),wrong:[],help:[],
    step:2,index:n,phase:0,answers:Array.from({length:n*4},(_,i)=>i%4?[0]:[1,2,3,0]),
    order:Array.from({length:n*4},()=>[0,1,2,3]),done:true};
}
const full={...statData,sessions,missed:questions.map(q=>q.id),kazuslarV2:{topicReview:1,id:1,work},
  log:Array.from({length:50},()=>({topic:1,mode:'Vaziyatli',points:10,n:12,time:530,date:'23.12.2026'}))};
full.study={scores:Object.fromEntries(questions.map(q=>[q.id+1,{r:4,d:21500}])),
  today:21000,date:21015,newCount:2,lastExam:{sum:15,day:21000,marks:{q1:4,q2:3,q3:4,c45:4}}};
Object.assign(full.study,{recent:[85,52,100,0,94],ticketScore:99,full:true,
  lesson:{ids:[100],i:2,level:1,full:true,seed:831,answers:{0:[1,0],1:[3,2]}},
  paper:{ids:[65,125,191],c:14,i:2,level:2,seed:888,full:false,retry:true,
    answers:Object.fromEntries(Array.from({length:36},(_,i)=>[i,i===2?[1]:[1,0]]))}});
const payload={revision:1,data:full};
const bytes=Buffer.byteLength(JSON.stringify(payload));
assert(bytes<524288);
assert.equal((await api('progress',payload,cUser.token)).revision,2);
assert.deepEqual((await login(103)).data,full);
console.log('To‘liq sinov so‘rovi:',bytes,'bayt');

// Admin routes use verified identity. Browser credentials have no access to learning records.
async function panel(path,body={},token='',ADMIN_ID='901'){
 const req=new Request('https://test.local/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:token?'Bearer '+token:''},body:JSON.stringify({subject:'mehnat',...body})});
 const ASSETS={fetch:async url=>Response.json(JSON.parse(fs.readFileSync('dist'+new URL(url).pathname)))};
 const resp=await worker.fetch(req,{BOT_ID:bot,DB,ADMIN_ID,ASSETS});return {status:resp.status,...await resp.json()};
}
const admin=await panel('login',{initData:await signed(901)}),student=await panel('login',{initData:await signed(902)});
assert(admin.admin&&!student.admin);
for(const p of ['overview','code','notice','reports','change']){
 assert.equal((await panel('admin/'+p,{admin:true,user_id:'901'},student.token)).status,403);
 assert.equal((await panel('admin/'+p)).status,401);
}
const message={area:'tests',ref:'Test №8',reason:'answer',note:'<script> tekshiruv'};
assert.equal((await panel('report',message)).status,401);
assert.equal((await panel('report',{...message,note:' '},student.token)).status,400);
const rep=await panel('report',message,student.token);assert(rep.number);
assert.equal((await panel('report',message,student.token)).status,429);
assert.equal((await panel('myreports',{},admin.token)).items.length,0);
assert.equal((await panel('visit',{area:'tests'},student.token)).status,200);
const {code}=await panel('admin/code',{},admin.token);
const web=await panel('admin/exchange',{code});assert(web.token);
assert.equal((await panel('admin/exchange',{code})).status,401);
assert.equal((await panel('writing',{},web.token)).status,401);
assert.equal((await panel('admin/code',{},web.token)).status,403);
const stats=await panel('admin/overview',{},web.token);
assert.equal(stats.today,1);assert.equal(stats.open,1);assert.equal(stats.online,1);
assert.equal(stats.top[0].name,'Sinov');
{
 // Simulate upgrading the original one-subject database with existing users and completed work.
 const schema=fs.readFileSync('schema.sql','utf8');
 const titles=()=>Object.fromEntries(sql.prepare('SELECT id,title FROM subjects').all().map(row=>[row.id,row.title]));

 const expected={mehnat:'Mehnat huquqi',notariat:'Notariat'};
 assert.deepEqual(titles(),expected);
 const preserve=()=>['users','progress','written_answers'].map(table=>sql.prepare(
   'SELECT * FROM '+table+(table==='users'?'':" WHERE subject='mehnat'")+' ORDER BY rowid').all());
 const original=preserve();
 sql.exec("DELETE FROM subjects WHERE id='notariat'");
 const subject='notariat';
 const read=(token=cUser.token)=>api('subject',{subject},token);
 const put=(data,revision=0,token=cUser.token)=>api('progress',{subject,revision,data},token);
 const source=fs.readFileSync('notariat.html','utf8');
 const logic=source.slice(source.indexOf('function lpCalculateLevel('),source.indexOf('function lpGradeAuditChoice('));
 const lp=new Function('LAW_SUBJECTS',logic+';return {lpCreateDefaultState,lpNormalizeState,lpRecordMistake,lpEnsureSubjectProgress}')({notariat:{}});
 const initial=lp.lpCreateDefaultState();
 assert.equal((await read('')).status,401);
 assert.equal((await read(web.token)).status,401);
 assert.equal((await read(a.token)).status,401);
 assert.equal((await api('subject',{subject:'mamuriy'},cUser.token)).status,200);
 for(const bad of ['mehnat','all','jpk','fuqarolik','unknown','__proto__','constructor',[subject],null]){
   assert.equal((await api('subject',{subject:bad},cUser.token)).status,404);
 }
 for(const path of ['login','admin/overview','writing','profile','report','materials','durak']){
   assert.equal((await api(path,{subject},cUser.token)).status,404);
 }
 assert.equal((await put(initial,0,'')).status,401);
 assert.equal((await put(full)).status,400);
 assert.equal((await api('progress',{subject:'mehnat',revision:2,data:initial},cUser.token)).status,400);
 assert.deepEqual(await read(),{status:200,data:null,revision:0,updated:null});
 const next={...initial,xp:305,level:3,theme:'dark',lastActiveDate:'2026-12-27',streak:2,subjects:{}};
 const progress=lp.lpEnsureSubjectProgress(next,subject);
 progress.audit={checkedClean:['w2'],foundErrors:['w1'],rewardedKeys:['audit:w1']};
 const {validNotariat}=await import('./subject-api.mjs');
 const prior=structuredClone(next);
 delete prior.subjects.notariat.tests;
 assert(validNotariat(prior));
 assert.deepEqual(lp.lpNormalizeState(prior),next);
 for(const tests of [{completed:[1,1],answers:[]},{completed:[46],answers:[]},{completed:[],answers:Array(46).fill(1)},{completed:[],answers:[4]}]){
   assert(!validNotariat({...next,subjects:{notariat:{...progress,tests}}}));
 }
 progress.tests={completed:[1,2,45],answers:[3,3,1,0]};
 progress.blitz={plays:4,bestScore:9,bestAccuracy:75};
 for(const [module,id,prefix] of [['audit','w1','audit'],['simulator','sim1','sim'],['competency','c12','comp'],['deadlines','d10','dead'],['algorithm','alg_exec','algo'],['blitz','b1','blitz']]){
   if(progress[module].completed)progress[module]={completed:[id],rewardedKeys:[prefix+':'+id]};
   lp.lpRecordMistake(next,{id:prefix+':'+id,module,question:'Hujjat — savol?',yourAnswer:'Noto‘g‘ri',correctAnswer:'To‘g‘ri',article:'1-modda',explanation:'1) Tekshirish → 2) Ro‘yxat; 3) Tasdiq.'});
 }
 const normalized=lp.lpNormalizeState(next);
 assert.deepEqual(next,normalized);
 for(const bad of [{xp:-1},{level:0},{activeSubject:'mehnat'},{subjects:{mehnat:progress}},{subjects:{notariat:{...progress,blitz:{plays:1,bestAccuracy:101,bestScore:0}}}},
  {mistakes:[{...next.mistakes[0],subjectId:'mehnat'}]},{mistakes:Array(121).fill(next.mistakes[0])},{unknown:true}]){
   assert.equal((await put({...next,...bad})).status,400);
 }
 assert.equal((await put(initial)).revision,1);
 assert.equal((await put(initial)).revision,1);
 assert.deepEqual(titles(),expected);
 assert.equal((await put(normalized)).status,409);
 assert.equal((await put(normalized,1)).revision,2);
 assert.equal((await put(initial,1)).status,409);
 assert.deepEqual((await read()).data,normalized);
 assert.equal((await read(student.token)).data,null);
 assert.equal((await put(initial,0,student.token)).revision,1);
 assert.deepEqual((await api('subject',{subject,userId:'902'},cUser.token)).data,normalized);
 sql.exec(schema);
 assert.deepEqual(preserve(),original);
 const overview=await panel('admin/overview',{},web.token);
 assert.equal(overview.total,stats.total);
 assert.deepEqual(overview.tests,stats.tests);
 assert.deepEqual(overview.cases,stats.cases);
 const after=await login(103);
 assert.equal(after.revision,2);
 assert.deepEqual(after.data,full);
 assert.deepEqual((await read(after.token)).data,normalized);
 const crime={subject:'jinoyat'};
 const query=token=>api('subject',crime,token);
 const record={...crime,version:1,updatedAt:Date.now(),exercises:{},examHistory:[],specialModes:{},
   caseV1:{1:{found:[0],hints:[],misses:[1],answers:[],wrong:[],step:0}}};
 const store=(data,revision=0)=>api('progress',{...crime,data,revision},after.token);
 assert.equal((await query('')).status,401);
 assert.equal((await query(after.token)).data,null);
 for(const route of ['login','admin/overview','profile','writing','report','durak']){
   assert.equal((await api(route,crime,after.token)).status,404);
 }
 for(const bad of [full,normalized,{...record,caseV1:{15:record.caseV1[1]}},{...record,exercises:{bad:1}}]){
   assert.equal((await store(bad)).status,400);
 }
 assert.equal((await store(record)).revision,1);
 assert.equal((await store({...record,caseV1:{}})).status,409);
 assert.deepEqual((await query(after.token)).data,record);
 assert.equal((await query((await login(102)).token)).data,null);
 assert.deepEqual((await read(after.token)).data,normalized);
 assert.deepEqual((await login(103)).data,full);
 assert.equal(titles().jinoyat,'Jinoyat huquqi');
 const court={moduleId:'sud',version:1,theme:'light',answers:{'q-1':{
   itemId:'q-1',correct:true,attempts:1,wrongCount:0}},examHistory:[]};
 const getCourt=token=>api('subject',{subject:'sud'},token);
 const putCourt=(data,revision=0)=>api('progress',{subject:'sud',data,revision},after.token);
 assert.equal((await getCourt('')).status,401);
 assert.equal((await putCourt(record)).status,400);
 assert.equal((await putCourt(court)).revision,1);
 assert.equal((await putCourt({...court,theme:'dark'})).status,409);
 assert.deepEqual((await getCourt(after.token)).data,court);
 assert.equal((await getCourt((await login(102)).token)).data,null);
 assert.deepEqual((await query(after.token)).data,record);
 assert.deepEqual((await read(after.token)).data,normalized);
 assert.deepEqual((await login(103)).data,full);
 assert.equal(titles().sud,'Sud hokimiyati');
 console.log('Jinoyat huquqi · uch fan, hisoblar ajratilishi va saqlash ziddiyati OK');
 console.log('Lexora · Notariat natijalari alohida saqlandi, eski hisoblar, yozma ishlar va mehnat natijalari saqlandi.');
}
const topName=async()=>(await panel('admin/overview',{},web.token)).top[0].name;
await panel('login',{initData:await signed(902,0,' Dilnoza ',' Aliyeva ')});
assert.equal(await topName(),'Dilnoza Aliyeva');
await panel('profile',{revision:0,profile:{name:' Dilorom ',telegramName:'Soxta'}},student.token);
assert.equal(await topName(),'Dilnoza Aliyeva');
sql.exec(`UPDATE users SET profile=json_object('name','Avvalgi ism') WHERE id='902'`);
const oldStats=await panel('admin/overview',{},web.token);
assert.equal(oldStats.pendingNames,1);assert.equal(oldStats.top.length,0);assert.equal(oldStats.month,1);
const again=await panel('login',{initData:await signed(902,0,'Dilnoza','Umarova')});
assert.equal(again.profileRev,1);assert.equal(await topName(),'Dilnoza Umarova');
assert.equal(again.user.name,'Dilnoza Umarova');assert.equal(again.profile.name,undefined);
assert.equal((await panel('admin/overview',{},web.token)).pendingNames,0);
await panel('profile',{revision:1,profile:{name:'  '}},student.token);
assert.equal(await topName(),'Dilnoza Umarova');
assert.equal((await panel('admin/reports',{},web.token)).items[0].note,message.note);
const change={status:'fixed',number:rep.number,revision:0};
assert.equal((await panel('admin/change',change,web.token)).status,200);
assert.equal((await panel('admin/change',change,web.token)).status,409);
assert.equal((await panel('myreports',{},student.token)).items[0].status,'fixed');
assert.equal((await panel('admin/notice',{message:'Sinov',revision:0},web.token)).status,200);
assert.equal((await panel('visit',{area:'calc'},student.token)).notice.message,'Sinov');
assert.equal((await panel('admin/overview',{},web.token,'905')).status,403);
assert.equal((await panel('admin/logout',{},web.token)).status,200);
assert.equal((await panel('admin/overview',{},web.token)).status,401);
const exp=await panel('admin/code',{},admin.token);
sql.exec('UPDATE access_panel SET expires=0');
assert.equal((await panel('admin/exchange',{code:exp.code})).status,401);
console.log('Admin, bir martalik kod, murojaatlar, e’lon, faollik va ruxsatlar tekshirildi.');
const cms=(body,token=admin.token)=>panel('admin/cms',body,token);
const edit={op:'write',item:'t1',revision:0,stage:'draft',patch:{q:'Qoralama savol?'}};
const liveItems=async()=>(await panel('materials',{})).items;
assert.equal((await cms(edit,student.token)).status,403);
assert.equal((await cms(edit,'')).status,401);
assert.equal((await cms({...edit,patch:{q:'<script>'}})).status,400);
assert.equal((await cms({...edit,patch:{'__proto__.q':'test'}})).status,400);
assert.equal((await cms(edit)).revision,1);
assert.equal((await cms(edit)).status,409);
assert.deepEqual(await liveItems(),[]);
assert.equal((await cms({...edit,stage:'live',revision:1})).revision,2);
assert.equal((await cms({...edit,revision:2,patch:{q:'Yangi qoralama'}})).revision,3);
assert.equal((await liveItems())[0].patch.q,edit.patch.q);
assert.equal((await cms({...edit,stage:'hidden',revision:3})).revision,4);
assert((await liveItems())[0].hidden);
assert.equal((await cms({op:'read',item:'t1',revision:3})).patch.q,'Yangi qoralama');
assert.equal((await cms({...edit,stage:'live',revision:4,patch:{}})).revision,5);
assert.deepEqual((await liveItems())[0].patch,{});
assert.equal((await cms({...edit,item:'s1',patch:{answer:'Markerlarsiz javob'}})).status,400);
for(const [item,patch] of Object.entries({s1:{summary:'Sinov'},c1:{'links.0.rule':'Sinov'},g1:{term:'Sinov'},t201:{q:'Savol?',note:'Izoh',article:'106','answers.0':'A','answers.1':'B','answers.2':'C','answers.3':'D'}})){
 assert.equal((await cms({...edit,item,patch,stage:'live'})).revision,1,item);
}
console.log('CMS ruxsatlari, qoralama, nashr, yashirish, versiyalar va tiklash tekshirildi.');

{
 const cards=(await import('./durak-cards.mjs')).default;
 const host=await panel('login',{initData:pictured});
 assert.equal(host.profile.telegramPhoto,undefined);
 const room=await panel('durak',{op:'start',size:2,private:true},host.token);
 assert.deepEqual(room.players,[{name:'Nodira',photo:avatarUrl}]);
 const guest=await login(938);
 const pairView=await panel('durak',{op:'start',code:room.code},guest.token);
 assert.equal(pairView.players[0].photo,avatarUrl);
 assert.equal(pairView.players[1].photo,null);
 await panel('durak',{op:'leave',match:pairView.match},guest.token);
 await login(937);
 assert.equal(sql.prepare("SELECT json_extract(profile,'$.telegramPhoto') AS photo FROM users WHERE id='937'").get().photo,null);
 const players=await Promise.all([931,932,933,934,935,936].map(async id=>(await panel('login',{initData:await signed(id)})).token));
 const game=(i,op,b={})=>panel('durak',{op,...b},players[i]);
 assert.equal((await panel('durak',{op:'start'})).status,401);
 assert.equal((await game(0,'start')).count,1);
 assert.equal((await game(0,'start')).count,1);
 assert.equal((await game(0,'cancel')).phase,'idle');
 assert.equal((await game(0,'poll')).phase,'idle');
 for(let i=0;i<6;i++)await game(i,'start',{size:3});
 const seats=await Promise.all(players.map((_,i)=>game(i,'poll')));
 assert.equal(new Set(seats.map(s=>s.match)).size,2);
 const {match,rev,turn}=seats[0];
 assert.equal(seats[0].phase,'attack');
 const state=()=>JSON.parse(sql.prepare('SELECT state FROM hd_rooms WHERE room=?').get(match).state);
 const initial=state(),all=[...initial.deck,...initial.players.flatMap(p=>p.hand)];
 assert.equal(new Set(all).size,36);
 for(const suit of ['green','blue','red','purple'])assert.equal(all.filter(id=>cards.find(c=>c.id===id).suit===suit).length,9);
 assert(seats.every(s=>s.hand.length===6&&s.players.every(p=>!p.uid&&!p.hand)));
 const play={match,rev,index:0};
 assert.equal((await game(3,'play',play)).status,409);
 assert.equal((await game((turn+1)%3,'play',play)).status,409);
 const v=await game(turn,'play',play);
 assert.equal(v.phase,'defend');assert.equal(v.table[0].answer,null);
 assert.equal((await game(turn,'play',play)).status,409);
 const h=await game(v.turn,'help',{match,rev:v.rev});
 assert.equal(h.hand.filter(c=>c.enabled).length,2);
 const d=state(),index=d.choices.indexOf(d.table[0].id);
 const after=await game(v.turn,'play',{match,rev:h.rev,index});
 assert.equal(after.players[v.turn].xp,10);
 assert.equal((await game(0,'leave',{match,rev:after.rev})).phase,'idle');
 assert.equal((await game(1,'poll')).phase,'end');
 assert.equal((await game(1,'finish',{match})).phase,'idle');
 assert.equal((await game(3,'poll')).phase,'attack');
 console.log('Durak · ikki stol, navbat, maxfiy qo‘l, ranglar, yurish va chiqish OK');

 assert.equal((await game(0,'start',{size:5})).status,400);
 const invite=await game(0,'start',{size:4,private:true});
 assert.match(invite.code,/^[A-F0-9]{12}$/);
 assert.equal((await game(1,'start',{size:4})).count,1);
 await game(1,'cancel');
 assert.equal((await game(1,'start',{code:'FFFF00001234'})).status,404);
 assert.equal((await game(1,'start',{code:invite.code})).count,2);
 assert.equal((await game(0,'cancel')).phase,'idle');
 assert.equal((await game(1,'poll')).phase,'idle');
 assert.equal((await game(1,'start',{code:invite.code})).status,404);
 const pair=await game(0,'start',{private:true,size:2});
 assert.equal((await game(1,'start',{code:pair.code})).players.length,2);
 console.log('Taklif, yopiq stol va bekor qilish OK');
}

{
 const {matchmaking}=await import('./durak-match.mjs');
 const ids=['941','942','943','944'];
 for(const id of ids)await login(Number(id));
 let time=Date.now();
 const call=(i,op,options={})=>matchmaking({id:ids[i],body:{op,...options},db:DB,time,
   sql:(s,...args)=>DB.prepare(s).bind(...args),reply:v=>v,err:status=>({status})});
 const roomCount=()=>sql.prepare('SELECT count(*) AS n FROM hd_rooms').get().n;
 for(const closed of [true,false]){
   const before=roomCount(),a=await call(0,'start',{private:closed,size:4});
   const join={size:4,code:a.code};
   assert.equal(a.waitMs,15000);assert.equal(a.ballot,null);
   time+=14999;
   assert.equal((await call(0,'approveBots',{ballot:'early'})).status,409);
   time++;
   const alone=await call(0,'poll');
   assert(alone.ballot);assert.equal(alone.phase,'wait');
   const b=await call(1,'start',join);
   assert.equal(b.count,2);
   assert.equal((await call(0,'approveBots',{ballot:alone.ballot})).status,409);
   const vote={ballot:b.ballot};
   const one=await call(0,'approveBots',vote);
   assert(one.consented);assert.equal(one.approved,1);
   assert.equal((await call(0,'approveBots',vote)).approved,1);
   time+=30000;
   assert.equal((await call(1,'poll')).phase,'wait');
   assert.equal(roomCount(),before);
   assert.equal((await call(1,'declineBots',vote)).approved,0);
   assert.equal((await call(0,'poll')).consented,false);
   await call(1,'approveBots',vote);
   await call(1,'declineBots',vote);
   assert.equal((await call(0,'poll')).approved,0);
   await call(0,'approveBots',vote);
   const third=await call(2,'start',join);
   assert.equal(third.approved,0);assert.notEqual(third.ballot,b.ballot);
   assert.equal((await call(1,'approveBots',vote)).status,409);
   await call(2,'cancel');
   assert.equal((await call(1,'poll')).approved,0);
   await call(0,'approveBots',vote);
   time+=61000;
   assert.equal((await call(1,'poll')).approved,0);
   assert.equal((await call(1,'approveBots',vote)).phase,'wait');
   assert.equal(roomCount(),before);
   const table=await call(0,'approveBots',vote);
   assert.equal(table.phase,'attack');assert.equal(roomCount(),before+1);
   assert.deepEqual(table.players.map(p=>p.bot),[false,false,'normal','normal']);
   assert(table.players.every(p=>!p.uid&&!p.hand));
   assert.equal((await call(1,'poll')).match,table.match);
   assert.equal(sql.prepare('SELECT count(*) AS n FROM hd_seats WHERE room=?').get(table.match).n,2);
   let current=table;
   for(let j=0;j<120&&current.phase!=='end';j++){
     const state=JSON.parse(sql.prepare('SELECT state FROM hd_rooms WHERE room=?').get(current.match).state);
     const address={match:current.match,rev:current.rev};
     if(current.players[current.turn].bot){
       time=state.until;
       current=await call(0,'poll');
       assert.equal(current.rev,address.rev+1);
       assert.equal((await call(1,'poll')).rev,current.rev);
     }else{
       const index=state.phase==='defend'?state.choices.indexOf(state.table.at(-1).id):(await call(current.turn,'poll')).hand.findIndex(c=>c.enabled);
       current=await call(current.turn,'play',{...address,index});
     }
   }
   assert.equal(current.phase,'end');
   for(const i of [0,1])await call(i,'finish',{match:table.match});
 }
 await call(0,'start',{size:3});time+=16000;
 const vote=await call(1,'start',{size:3});
 await call(0,'approveBots',{ballot:vote.ballot});
 const full=await call(2,'start',{size:3});
 assert.equal(full.phase,'attack');assert(full.players.every(p=>!p.bot));
 await call(3,'start',{private:true,size:2});time+=15001;
 const waiting=await call(3,'poll');
 assert.equal(waiting.phase,'wait');
 const pair=await call(3,'approveBots',{ballot:waiting.ballot});
 assert.equal(pair.players[1].bot,'normal');
 console.log('Botlar · 15 soniya, bir ovozdan rozilik, rad etish, tarkib o‘zgarishi, ochiq va yopiq stol OK');
}
