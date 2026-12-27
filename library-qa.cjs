// Local integration test. Use the real worker with a private in-memory database.
const assert=require('node:assert/strict'),fs=require('node:fs'),{DatabaseSync}=require('node:sqlite');
const {chromium}=require('playwright');
const sql=new DatabaseSync(':memory:');
sql.exec(fs.readFileSync('schema.sql','utf8'));
const DB={
 prepare(query){
  const s=sql.prepare(query);
  return {bind(...args){return {
   all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)}),first:()=>s.get(...args),
   execute:()=>s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}
  }}};
 },
 batch(stmts){return stmts.map(s=>s.execute())}
};
const id='750',profile={telegramName:'Zilola Karimova',university:'O‘zMU',course:'2'};
sql.prepare('INSERT INTO users(id,profile,revision) VALUES(?,?,3)').run(id,JSON.stringify(profile));
const prior={missed:[7,12],termBest:77,dark:true};
sql.prepare('INSERT INTO progress(user_id,subject,data,revision,updated) VALUES(?,?,?,?,?)')
 .run(id,'mehnat',JSON.stringify(prior),9,1700000000);
const progress=(subject,user=id)=>sql.prepare('SELECT * FROM progress WHERE user_id=? AND subject=?').get(user,subject);
const oldRow=progress('mehnat');
const errors=[],origin='https://test.local';
(async()=>{
 const worker=(await import('./worker.mjs')).makeWorker(async user=>({id:user,name:user===id?profile.telegramName:'Sinov'}));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 async function device(user,width){
  const p=await browser.newPage({viewport:{width,height:820}});
  p.setDefaultTimeout(9500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.fulfill({contentType:'application/javascript',body:''});
   if(req.method()==='GET'){
    const path=url.pathname==='/'?'/index.html':url.pathname;
    return route.fulfill({path:'dist'+path});
   }
   const ASSETS={fetch:async url=>Response.json(JSON.parse(fs.readFileSync('dist'+new URL(url).pathname)))};
   const res=await worker.fetch(new Request(req.url(),{method:'POST',body:req.postData(),headers:req.headers()}),{DB,BOT_ID:'1',ADMIN_ID:'800',ASSETS});
   if(!res.ok&&res.status!==409)errors.push(url.pathname+' '+res.status);
   return route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await p.goto(origin+(user?'/#tgWebAppData='+user:'/'));
  await p.waitForSelector('#lexHome');
  assert.equal(await p.locator('#lexHome [data-subject="mehnat"]:visible').count(),1);
  assert.equal(await p.locator('#lexHome [data-subject="notariat"]:visible').count(),1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  return p;
 }

 const reader=p=>p.locator('#libraryHost');
 const check=async p=>assert(await reader(p).locator('#scroll').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
 async function direct(p){
   await p.evaluate(()=>window.LexoraLibrary.open('mehnat','257'));
   await reader(p).locator('article h1').filter({hasText:'257-modda'}).waitFor();
 }
 async function write(p,value){
   const box=reader(p);
   await box.locator('#edit').click();await box.locator('#note').fill(value);await box.locator('#store').click();
 }
 try{
   const p=await device(id,320),b=reader(p);
   await p.click('#lexLibrary');
   await b.getByText('56 ta hujjat').waitFor();
   await check(p);
   await b.locator('#q').fill('Меҳнат кодекси');
   await b.locator('#list .entry').filter({hasText:'Mehnat kodeksi'}).first().click();
   await b.locator('#toc').waitFor({state:'hidden'});
   await b.locator('#q').fill('257');
   await b.locator('#list .entry').filter({hasText:'257-modda'}).first().click();
   await b.locator('article').waitFor();await check(p);
   await b.locator('#lg').click();
   const other=await device(id,960);await direct(other);
   await b.locator('#save').click();await b.locator('#save[aria-pressed=true]').waitFor();
   await b.locator('#mark').click();await b.locator('.marked').waitFor();
   await write(p,'O‘rtacha <b>ish haqi</b>');await b.locator('#memo').filter({hasText:'<b>'}).waitFor();
   await write(other,'Boshqa qurilma');await reader(other).locator('#mine').click();
   await reader(other).locator('#memo').filter({hasText:'Boshqa qurilma'}).waitFor();
   assert(await reader(other).locator('.marked').count());
   await b.locator('#exit').click();await p.click('#lexLibrary');await b.locator('#fav').click();
   await b.locator('.entry').filter({hasText:'Boshqa qurilma'}).click();
   await check(p);await b.locator('#exit').click();
   const guest=await device('',390),g=reader(guest);await direct(guest);
   await write(guest,'Mehmon');await g.locator('#memo').filter({hasText:'Mehmon'}).waitFor();
   await guest.reload();await guest.waitForSelector('#lexHome');await direct(guest);
   assert.equal(await g.locator('#memo').innerText(),'Mehmon');await g.locator('#exit').click();
   await guest.evaluate(()=>window.LexoraLibrary.open('notariat','19¹'));
   await g.locator('article h1').filter({hasText:'19¹-modda'}).waitFor();
   await g.locator('#practice button').first().click();await guest.locator('#body .option').first().click();
   assert.deepEqual(errors,[]);assert.deepEqual(progress('mehnat'),oldRow);
   console.log('Kutubxona: mobil, qidiruv, belgilar, izoh, ziddiyat, mehmon, mashq OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
