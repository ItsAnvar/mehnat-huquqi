import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {makeWorker} from './worker.mjs';

const sql=new DatabaseSync(':memory:');
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8');
sql.exec(schema);
const table=()=>sql.prepare("SELECT sql FROM sqlite_master WHERE name='library_marks'").get()?.sql;
const initial=table();
assert.ok(initial);
sql.exec('DROP TABLE library_marks'); // Faqat :memory: da oldingi sxemani sinash.
const DB={
  prepare(query){
    const s=sql.prepare(query);
    return {bind(...args){return {
      all:()=>({results:s.all(...args)}), first:()=>s.get(...args), run:()=>({meta:s.run(...args)}),
      execute:()=>s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}
    }}};
  },
  batch(q){return q.map(x=>x.execute())}
};
const worker=makeWorker(async id=>({id,name:'Sinov'}));
const host='https://test.local';
async function call(method,token,data,status=200,origin=host,path='library'){
  const headers={Origin:origin};
  if(token)headers.Authorization='Bearer '+token;
  if(data)headers['Content-Type']='application/json';
  const r=await worker.fetch(new Request(host+'/api/'+path,{method,headers,body:JSON.stringify(data)}),{DB,BOT_ID:'8183589302'});
  assert.equal(r.status,status,method+' '+path+' '+r.status);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  return r.json();
}
async function login(id){
  return (await call('POST',null,{initData:id,subject:'mehnat'},200,host,'login')).token;
}
const alice=await login('101'),phone=await login('101'),bob=await login('102');
const item={doc:'mehnat',anchor:'a-257_1',marked:false,saved:true,note:'Izoh.\nTa’til 📝',rev:0};
await call('GET',null,undefined,401);
await call('PUT',null,item,401);
await call('PUT',alice,item,403,'https://other.local');
await call('DELETE',alice,undefined,405);
await call('GET',alice,undefined,405,host,'progress');
await call('PUT',alice,item,405,host,'progress');
for(const bad of [{doc:''},{doc:'../'},{doc:'a'.repeat(65)},{anchor:null},{anchor:'-'.repeat(129)},{anchor:'a b'},{note:1},{note:'\0'},{note:'\ud800'},{note:'a'.repeat(1001)},{marked:1},{saved:null},{rev:-1},{rev:1.1},{rev:Number.MAX_SAFE_INTEGER}]){
  await call('PUT',alice,{...item,...bad},400);
}
await call('PUT',alice,{...item,note:'1'.repeat(22000)},413);
await call('POST',alice,{item:null},400);
assert.equal(table(),undefined);
assert.deepEqual(await call('GET',alice),{items:[]});
assert.equal(table(),initial);
const v1={...item,rev:1};
assert.deepEqual(await call('PUT',alice,{...item,user_id:'102'}),{item:v1});
assert.deepEqual(await call('POST',phone,{subject:'mehnat'}),{items:[v1]});
assert.deepEqual(await call('GET',bob),{items:[]});
assert.deepEqual(await call('PUT',bob,{...item,rev:1},409),{item:{...item,saved:false,note:''}});
const other={...item,note:'b'.repeat(1000)};
await call('PUT',bob,other);
assert.deepEqual(await call('PUT',phone,item,409),{item:v1});
const v2={...v1,note:'Ikkinchi qurilma',marked:true,rev:2};
assert.deepEqual(await call('POST',phone,{subject:'mehnat',item:{...v2,rev:1}}),{item:v2});
assert.deepEqual(await call('PUT',alice,v1,409),{item:v2});
const clear={...v2,note:'',marked:false,saved:false,rev:3};
assert.deepEqual(await call('PUT',alice,{...clear,rev:2}),{item:clear});
assert.deepEqual(await call('PUT',phone,v2,409),{item:clear});
assert.deepEqual(await call('GET',phone),{items:[clear]});
assert.deepEqual(await call('GET',bob),{items:[{...other,rev:1}]});
await call('PUT',phone,{...item,doc:'notariat'});
await call('PUT',phone,{...item,anchor:'a-258'});
sql.exec(schema);
assert.equal((await call('GET',alice)).items.length,3);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM progress').get().n,0);
sql.exec('UPDATE sessions SET expires=0');
await call('GET',phone,undefined,401);
await call('POST',phone,{item},401);
await call('PUT',phone,item,401);
sql.close();
console.log('Kutubxona API sinovlari muvaffaqiyatli o‘tdi.');
