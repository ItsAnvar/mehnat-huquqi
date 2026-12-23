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
      run:()=>({meta:s.run(...args)}), first:()=>s.get(...args),
      execute:()=>s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}
    }}};
  },
  batch(q){return q.map(x=>x.execute())}
};
const bot='8183589302';
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const pub=Buffer.from(await crypto.subtle.exportKey('raw',keys.publicKey)).toString('hex');
async function signed(id,age=0){
  const p=new URLSearchParams({user:JSON.stringify({id,first_name:'Sinov'}),auth_date:Math.floor(Date.now()/1000)-age,query_id:'abc'});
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
assert.equal((await login(101)).profile.name,'Nodira');
assert.deepEqual((await login(102)).profile,{});
sql.exec('UPDATE sessions SET expires=0');
assert.equal((await api('progress',req,a.token)).status,401);
console.log('Telegram imzosi, foydalanuvchi ajratilishi, profil va natijalar tekshirildi.');

