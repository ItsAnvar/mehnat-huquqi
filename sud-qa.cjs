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
  p.setDefaultTimeout(35000);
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
 async function notary(p,xp){
  await p.click('#lexHome [data-subject="notariat"]');
  const f=p.frameLocator('#lexFrame');
  await f.locator('#notaryBack').waitFor();
  await f.locator('#lp-level-xp').filter({hasText:new RegExp('· '+xp+' XP$')}).waitFor({state:'attached'});
  return f;
 }
 const tab=(f,key)=>f.locator('[data-tab="'+key+'"]:visible,[data-bnav-tab="'+key+'"]:visible').first().click();
 const save=(p,check)=>p.waitForResponse(r=>{
  if(!r.url().endsWith('/api/progress')||!r.ok())return false;
  const body=r.request().postDataJSON();
  return body.subject==='notariat'&&check(body.data);
 });
 async function checkResults(p){
  await p.waitForSelector('dialog[open] #dt');
  assert.equal(await p.innerText('#dt'),'Umumiy natijalar');
  const report=await p.innerText('dialog[open] #body');
  assert.match(report,/Mehnat huquqi/i);
  assert.match(report,/Notariat/i);
  assert.match(report,/Jinoyat huquqi/);
  await p.click('#closeBtn');
 }
 try{
  const a=await device(id,320),f=await notary(a,0);
  const hooks={audit:'[data-clause-id]',competency:'[data-comp-id]',deadlines:'[data-dead-id]',algorithm:'[data-move-down]',blitz:'#lp-blitz-start',simulator:'#lp-sim-check'};
  for(const [key,hook] of Object.entries(hooks)){
   await tab(f,key);await f.locator(hook).first().waitFor();
   assert(await f.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),key);
  }
  await f.locator('[data-sim-decision="rad_etish"]').click();
  await f.locator('#lp-sim-basis').selectOption('art44_no_consent');
  await Promise.all([save(a,data=>data.xp===25),f.locator('#lp-sim-check').click()]);
  await f.locator('.lp-feedback-ok').waitFor();
  await f.locator('#lp-sim-next').click();
  await f.locator('[data-sim-decision="tasdiqlash"]').click();
  await f.locator('#lp-sim-basis').selectOption({index:1});
  await Promise.all([save(a,data=>data.mistakes.length===1),f.locator('#lp-sim-check').click()]);
  await f.locator('.lp-feedback-err').waitFor();
  await f.locator('#notaryBack').click();await a.waitForSelector('#lexHome');
  assert.deepEqual(progress('mehnat'),oldRow);
  const stored=JSON.parse(progress('notariat').data);
  assert.equal(stored.xp,25);assert.equal(stored.mistakes.length,1);
  assert.deepEqual(JSON.parse(sql.prepare('SELECT profile FROM users WHERE id=?').get(id).profile),profile);
  await a.click('#lexResults');await checkResults(a);
  const b=await device(id,1280),second=await notary(b,25);
  await tab(second,'simulator');
  await second.locator('[data-sim-idx="0"] .lp-sub-status').waitFor();
  await second.locator('#lp-open-mistakes').click();
  assert.equal(await second.locator('.lp-mistake-card').count(),1);
  await second.locator('#lp-done-mistakes').click();
  await second.locator('#notaryResults').click();await checkResults(b);
  const c=await device('751',390),other=await notary(c,0);
  assert.equal(await other.locator('#lp-mistake-count').textContent(),'0');
  assert.deepEqual(progress('mehnat'),oldRow);
  await a.click('#lexHome [data-subject="mehnat"]');
  assert.equal(await a.innerText('#errCount'),'2');
  await a.click('#profileBtn');
  assert.equal(await a.innerText('#displayName'),profile.telegramName);
  assert.equal(await a.inputValue('input[name="university"]'),profile.university);
  const bank=JSON.parse(fs.readFileSync('notariat-tests.json'));
  const pick=(frame,i)=>frame.locator('[data-choice="'+i+'"]').click();
  await tab(other,'tests');
  assert.equal(await other.locator('#lp-tab-tests').count(),1);
  await Promise.all([save(c,d=>d.subjects.notariat.tests.answers.length===1),pick(other,0)]);
  await other.locator('.lp-test .lp-feedback-err').waitFor();
  assert.equal(await other.locator('#lp-mistake-count').textContent(),'1');
  const d=await device('751',1280),quiz=await notary(d,0);
  await tab(quiz,'tests');
  const saved=save(d,data=>data.subjects.notariat.tests.answers.length===bank.length);
  for(let i=1;i<bank.length;i++){
    assert.equal(await quiz.locator('.lp-test h2').textContent(),bank[i].question);
    assert.equal(await quiz.locator('[data-choice]').count(),4);
    await pick(quiz,bank[i].answer);
    assert.equal(await quiz.locator('[data-choice]:disabled').count(),4);
    assert.equal(await quiz.locator('.lp-test .lp-feedback-ok .lp-citation').textContent(),bank[i].source);
    await quiz.locator('#lp-test-next').click();
  }
  await saved;
  assert.match(await quiz.locator('.lp-test h2').textContent(),/44 \/ 45 ball · 98%/);
  await quiz.locator('[data-review="0"]').click();
  await quiz.locator('.lp-test .lp-feedback-err').waitFor();
  await quiz.locator('#lp-test-result').click();
  await quiz.locator('#lp-test-again').click();
  await Promise.all([save(d,data=>data.xp===225&&data.mistakes.length===0),pick(quiz,bank[0].answer)]);
  await quiz.locator('#lp-test-next').click();
  await Promise.all([save(d,data=>data.subjects.notariat.tests.answers.length===2&&data.xp===225),pick(quiz,bank[1].answer)]);
  await quiz.locator('#notaryBack').click();
  await d.locator('#lexFrame').waitFor({state:'detached'});
  assert.match(await d.innerText('#lexNote'),/45 \/ 85/);
  await d.click('#lexResults');await checkResults(d);
  assert.equal(JSON.parse(progress('notariat').data).xp,25);
  assert.deepEqual(progress('mehnat'),oldRow);

  const crime=async p=>{
    await p.click('#lexHome [data-subject=jinoyat]');
    const f=p.frameLocator('#lexFrame');
    await f.getByText('Kazuslar',{exact:true}).waitFor();
    assert(await f.locator('html').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    return f;
  };
  const savedCrime=(p,check)=>p.waitForResponse(r=>{
    if(!r.url().endsWith('/api/progress')||!r.ok())return false;
    const body=r.request().postDataJSON();
    return body.subject==='jinoyat'&&check(body.data);
  });
  await a.evaluate(()=>{document.querySelector('dialog[open]')?.close();document.querySelector('#lexBack').click()});
  const one=await crime(a);
  assert.equal(await one.locator('html').getAttribute('data-theme'),'dark');
  await one.locator('.theme-toggle').click();
  await one.getByText('Testlar',{exact:true}).click();
  await one.locator('.option-btn').first().click();
  await Promise.all([savedCrime(a,x=>Object.keys(x.exercises).length===1),one.getByText('Tekshirish',{exact:true}).click()]);
  await one.locator('.feedback-box').waitFor();
  await one.locator('.back-btn').click();
  await one.getByText('Kazuslar',{exact:true}).click();
  assert.equal(await one.locator('.case-link').count(),13);
  await one.locator('.case-link').first().click();
  await Promise.all([savedCrime(a,x=>x.caseV1?.[1]),one.locator('button.case-token').first().click()]);
  await one.locator('.back-btn').click();
  await one.locator('.back-btn').click();
  await one.locator('.back-btn').click();
  await a.locator('#lexFrame').waitFor({state:'detached'});
  assert.match(await a.innerText('#lexCrime'),/1 \/ 620/);
  const again=await crime(a);
  assert.equal(await again.locator('html').getAttribute('data-theme'),'light');
  const next=await device(id,1280);
  await next.locator('#lexCrime').filter({hasText:'1 / 620'}).waitFor();
  const two=await crime(next);
  await two.getByText('Kazuslar',{exact:true}).click();
  await two.locator('.case-link').first().click();
  await two.locator('button.root-miss,button.root-ok').first().waitFor();
  assert.equal(progress('jinoyat','751'),undefined);
  assert.equal(JSON.parse(progress('notariat').data).xp,25);
  assert.deepEqual(progress('mehnat'),oldRow);
  console.log('Jinoyat huquqi · answer, case, themes, two devices and isolated results OK');
  const court=await device(id,390);
  await court.locator('[data-subject=sud]').click();
  const cf=court.frameLocator('#lexFrame');
  const start=cf.getByRole('button',{name:'Mashqni boshlash',exact:true}).filter({visible:true}).first();
  await start.click();
  const radio=cf.getByRole('radio').nth(1);
  await radio.check();
  const savedCourt=court.waitForResponse(r=>r.url().endsWith('/api/progress')&&r.ok()&&r.request().postDataJSON().subject==='sud');
  await cf.getByRole('button',{name:'Tekshirish',exact:true}).click();
  await savedCourt;
  await court.reload();
  await court.locator('#lexSud').filter({hasText:'1 / 177'}).waitFor();
  const otherCourt=await device('751',320);
  await otherCourt.locator('#lexSud').filter({hasText:'0 / 177'}).waitFor();
  assert.deepEqual(progress('mehnat'),oldRow);
  console.log('Sud hokimiyati · test, serverda saqlash, qayta ochish va hisoblar ajratilishi OK');
  assert.deepEqual(errors,[]);
  console.log('Lexora · eski hisob va natijalar, ikki fan, Notariatning 7 moduli, qurilmalar va hisoblar ajratilishi OK');
 }finally{await browser.close();sql.close()}
})()

