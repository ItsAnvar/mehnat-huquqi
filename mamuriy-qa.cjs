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
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.fulfill({contentType:'application/javascript',body:''});
   if(req.method()==='GET'){
    const path=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
    return route.fulfill({path:'dist'+path});
   }
   const ASSETS={fetch:async url=>Response.json(JSON.parse(fs.readFileSync('dist'+new URL(url).pathname)))};
   const res=await worker.fetch(new Request(req.url(),{method:'POST',body:req.postData(),headers:req.headers()}),{DB,BOT_ID:'1',ADMIN_ID:'800',ASSETS});
   if(!res.ok)errors.push(url.pathname+' '+res.status);
   return route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await p.goto(origin+'/#tgWebAppData='+user);
  await p.waitForSelector('#lexHome');
  assert.equal(await p.locator('#lexHome [data-subject="mehnat"]:visible').count(),1);
  assert.equal(await p.locator('#lexHome [data-subject="notariat"]:visible').count(),1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  return p;
 }

 try {
 const p=await device(id,390);
 await p.click('[data-subject=mamuriy]');
 const f=p.frameLocator('#lexFrame');
 const bank=JSON.parse(fs.readFileSync('qa-data/decisions.json'));
 await f.getByText('Boshlash',{exact:true}).first().click();
 const choose=text=>f.locator('button:enabled').filter({hasText:text}).first().click();
 const sheet=f.locator('.decision-sheet').first();
 await sheet.waitFor();
 for(const width of [320,1280,390]){
   await p.setViewportSize({width,height:820});
   for(const dark of [true,false]){
     const result=await sheet.evaluate((element,night)=>{
       document.documentElement.classList.toggle('dark',night);
       return [getComputedStyle(element).backgroundColor,document.documentElement.scrollWidth<=innerWidth+1];
     },dark);
     assert.deepEqual(result,['rgb(255, 255, 255)',true]);
   }
 }
 for(const q of bank){
   await f.getByLabel('Qarorni tanlang').selectOption(q.id);
   await choose(q.clauses.find(x=>x.id===q.stage1.flawedClauseId).text);
   await choose('Tanlovni tekshirish');
   await choose(q.stage1.principleOptions.find(x=>x.id===q.stage1.correctPrincipleId).text);
   await choose('2-bosqichga');
   await choose(q.stage2.defectOptions.find(x=>x.id===q.stage2.correctDefect).label);
   await choose(q.stage2.fixOptions.find(x=>x.id===q.stage2.correctFixId).text);
   await choose('3-bosqichga');
   await choose(q.stage3.competenceOptions.find(x=>x.id===q.stage3.correctCompetenceId).text);
 }
 await p.waitForResponse(r=>r.url().endsWith('/progress')&&r.request().postData()?.includes('q632')&&JSON.parse(r.request().postData()).data.decisionProgress.q632.currentStage==='done'&&r.ok());
 await p.reload();
 await p.click('[data-subject=mamuriy]');
 await f.getByLabel('Testlar bo‘limini ochish').click();
 await f.getByText('Testni boshlash',{exact:true}).first().click();
 await f.locator('button[class*="52px"]').first().click();
 await f.getByRole('status').filter({hasText:/Bulutda saqlandi/}).first().waitFor();
 assert.equal(Object.keys(JSON.parse(progress('mamuriy').data).attempts).length,1);
 assert.deepEqual(progress('mehnat'),oldRow);
 assert.equal(progress('mamuriy','751'),undefined);
 assert.deepEqual(errors,[]);
 console.log('OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
