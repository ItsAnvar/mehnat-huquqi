const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const sql=new (require('node:sqlite').DatabaseSync)(':memory:');
sql.exec(fs.readFileSync('schema.sql','utf8'));
const DB={prepare(query){
 const s=sql.prepare(query);return {bind(...args){return {
  all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)}),first:()=>s.get(...args),
  execute:()=>s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}
 }}}
},batch(q){return q.map(x=>x.execute())}};
(async()=>{
 const worker=(await import('./worker.mjs')).makeWorker(async id=>({id,name:id==='801'?'Dilnoza Aliyeva':({'850':'Aziza','851':'Sardor','852':'Madina'})[id]||'Admin'}));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 const enterMehnat=p=>p.click('#lexHome [data-subject="mehnat"]');
 async function refreshMehnat(p){
  await p.reload();
  await enterMehnat(p);
 }
 async function device(id,width,param='',games=false){
  const p=await browser.newPage({viewport:{width,height:820}});
  p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.hostname!=='test.local')return route.fulfill({contentType:'application/javascript',body:''});
    if(req.method()==='GET'){
      const path=url.pathname==='/'?'/index.html':url.pathname;
      return route.fulfill({path:'dist'+path});
    }
    const ASSETS={fetch:async url=>Response.json(JSON.parse(fs.readFileSync('dist'+new URL(url).pathname)))};
    const res=await worker.fetch(new Request(req.url(),{method:'POST',body:req.postData(),headers:req.headers()}),{DB,BOT_ID:'1',ADMIN_ID:'800',ASSETS});
    return route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await p.goto('https://test.local/'+(id?param+'#tgWebAppData='+id:'admin.html'));
  if(id&&!param){
   if(games)await p.click('#lexGames');
   else await enterMehnat(p);
  }
  return p;
 }
 try{
 const a=await device('801',320);await a.click('#profileBtn');assert.equal(await a.locator('#mgOpen').count(),0);
 await a.click('#mgReport');await a.fill('#feedbackForm textarea','<img src=x> Namuna');await a.click('#feedbackForm button');
 await a.waitForSelector('#feedbackForm:text("qabul qilindi")');await a.click('#myReports');await a.waitForSelector('#reportList article');
 assert.equal(await a.locator('#reportList img').count(),0);
 const owner=await device('800',390);
 await owner.click('#profileBtn');await owner.click('#mgOpen');await owner.waitForSelector('.mgNumbers');
 assert((await owner.innerText('#mgPanel .mgGrid')).includes('Dilnoza Aliyeva'));
 await owner.click('[data-page=access]');await owner.click('[data-code]');
 const code=await owner.inputValue('#mgSecret input');
 const desk=await device('',1280);await desk.fill('input',code);await desk.click('button');await desk.waitForSelector('.mgNumbers');
 assert((await desk.innerText('.mgGrid')).includes('Dilnoza Aliyeva'));
 desk.on('dialog',d=>d.accept());
 const go=async action=>desk.click('[data-cms="'+action+'"]');
 const field=path=>'[data-field="'+path+'"]';
 await desk.click('[data-page=cms]');await go('edit:t1');
 const old=await desk.inputValue(field('q'));
 await desk.fill(field('q'),'Mahalliy sinov matni?');await go('preview');await go('draft');
 await desk.waitForSelector('.cmsNotice:text("Qoralama saqlandi")');
 await refreshMehnat(a);await a.waitForSelector('.question');assert.equal(await a.innerText('.question'),old);
 await go('live');await desk.waitForSelector('.cmsNotice:text("Nashr qilindi")');
 await refreshMehnat(a);await a.waitForSelector('.question:text("Mahalliy sinov")');
 await go('hidden');await desk.waitForSelector('.cmsNotice:text("Test yashirildi")');
 await refreshMehnat(a);await a.waitForSelector('.question');assert(!(await a.innerText('.question')).includes('Mahalliy sinov'));
 await desk.click('.cmsView details summary');await go('version:0');await desk.waitForSelector('.cmsNotice:text("Eski nusxa")');
 await go('live');await desk.waitForSelector('.cmsNotice:text("Nashr qilindi")');
 await go('list');await go('new');
 for(const [k,v] of Object.entries({q:'Qo‘shimcha savol?',note:'Sinov','answers.0':'A','answers.1':'B','answers.2':'C','answers.3':'D'}))await desk.fill(field(k),v);
 await desk.selectOption(field('article'),'106');await go('live');await desk.waitForSelector('.cmsNotice:text("Nashr qilindi")');
 await refreshMehnat(a);await a.waitForSelector('#cmsCount:text("201")');
 await owner.click('[data-page=cms]');await owner.selectOption('#cmKind','s');await owner.click('[data-cms="edit:s1"]');await owner.waitForSelector(field('summary'));
 await owner.click('[data-cms=list]');await owner.selectOption('#cmKind','c');await owner.click('[data-cms="edit:c1"]');await owner.waitForSelector(field('title'));
 assert(await owner.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1));
 await desk.click('[data-page=reports]');await desk.selectOption('article select','fixed');await desk.click('[data-change]');
 await desk.waitForSelector('.mgMsg:text("Saqlandi")');await a.click('#reportLink');await a.click('#myReports');await a.waitForSelector('#reportList strong:text("Tuzatildi")');
 await desk.click('[data-page=notice]');await desk.fill('textarea','Faqat mahalliy sinov');
 await desk.click('[data-publish]');await desk.waitForSelector('.mgMsg:text("Saqlandi")');
 await refreshMehnat(a);await a.waitForSelector('#noticeBar:text("Faqat mahalliy sinov")');
 await a.click('#sessionTab');await a.click('[data-do=daily]');await a.click('#reportLink');await a.waitForSelector('#feedbackForm strong:text("Savol")');
 await desk.click('[data-page=home]');await desk.waitForSelector('.mgNumbers');
 for(const width of [320,390,768,1280]){
   await desk.setViewportSize({width,height:800});assert(await desk.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await desk.click('[data-page=exit]');await desk.waitForSelector('.mgLogin');
 const trio=[],frames=[];
 for(const [i,width] of [320,390,768].entries()){
   const p=await device(String(850+i),width,'',true);
   trio.push(p);if(i===0)await p.locator('.hdLaunch').screenshot({path:'hd-entry.png'});await p.selectOption('#hdSize','3');await p.click('#hdStart');
   const f=p.frameLocator('#hdFrame');frames.push(f);
   if(i===0){
     await f.locator('[data-a=cancelWait]').click();
     await p.waitForSelector('#hdFrame',{state:'detached'});
     await p.click('#hdStart');
   }
   if(i<2)await f.getByText((i+1)+' / 3 o‘yinchi').waitFor();
 }
 await Promise.all(frames.map(f=>f.locator('.board').waitFor()));
 const current=async()=>frames[(await Promise.all(frames.map(f=>f.locator('.me .active').count()))).indexOf(1)];
 for(const f of frames)assert.equal(await f.locator('.fan button').count(),6);
 const attacker=await current();
 const index=0;
 await attacker.locator('.fan button').nth(index).evaluate(b=>b.click());
 assert.equal(await attacker.locator('[data-a=flip]').count(),0);
 await attacker.locator('.raised').waitFor();
 assert(await attacker.locator('#face').evaluate(n=>n.scrollHeight<=n.clientHeight+1));
 await attacker.locator('[data-a=play]').click();
 await attacker.locator('.flight').first().waitFor({state:'attached',timeout:2500});
 await Promise.all(frames.map(f=>f.locator('[data-a=focus]').waitFor()));
 const defender=await current();assert.equal(await defender.locator('.fan button').count(),6);await defender.locator('[data-a=help]').click();
 await defender.locator('.fan .locked').first().waitFor();
 await trio[0].screenshot({path:'durak-test.png'});
 await defender.locator('[data-a=pass]').click();
 await defender.locator('.flight').first().waitFor({state:'attached',timeout:2500});
 await Promise.all(frames.map(f=>f.locator('[data-a=focus]').waitFor({state:'detached'})));
 trio[0].once('dialog',d=>d.accept());await frames[0].locator('[data-a=leave]').click();
 await frames[1].locator('[data-a=home]').click();
 console.log('Durak · uch mobil oyna OK');
 const group=[];
 for(let i=0;i<4;i++){
   const p=await device(String(860+i),320,i===3?'?tgWebAppStartParam=hd_'+await group[0].locator('[data-a=copy]').innerText():'',true);
   if(!i){await p.selectOption('#hdSize','4');await p.click('#hdInvite')}
   else if(i!==3){await p.fill('#hdCode',await group[0].locator('[data-a=copy]').innerText());await p.click('#hdJoin button')}
   group.push(p.frameLocator('#hdFrame'));
 }
 await Promise.all(group.map(f=>f.locator('.foes.n4').waitFor()));
 await group[0].locator('.fan button').first().click();
 await group[0].locator('.raised').waitFor();
 await group[0].locator('.board').screenshot({path:'durak-four.png',animations:'disabled'});
 console.log('Durak · yopiq to‘rt kishilik stol OK');
 // Solo practice does not require login or an active network once loaded.
 const guest=await browser.newPage({viewport:{width:320,height:780}});
 guest.setDefaultTimeout(7000);
 guest.on('pageerror',e=>errors.push(e.message));
 await guest.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/api/durak')errors.push('Solo API');
   return u.hostname!=='test.local'||u.pathname.startsWith('/api/')?r.fulfill({body:''}):r.fulfill({path:'dist'+(u.pathname==='/'?'/index.html':u.pathname)});
 });
 await guest.goto('https://test.local/');
 await guest.click('#lexGames');
 for(const w of [320,390,768,1280]){
   await guest.setViewportSize({width:w,height:780});
   assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await guest.setViewportSize({width:320,height:780});
 await guest.selectOption('#hdLevel','expert');await guest.selectOption('#hdSize','4');
 assert.equal(await guest.innerText('#hdOpponents'),'3 ta bot');
 await guest.click('#hdSolo');
 const solo=guest.frameLocator('#hdFrame');
 await solo.locator('.foes.n4').waitFor();
 assert.equal(await solo.locator('.foes .avatar svg').count(),3);
 assert.match(await solo.locator('header').innerText(),/Professor/);
 assert(await solo.locator('html').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 await guest.reload();await solo.locator('.foes.n4').waitFor();
 guest.once('dialog',d=>d.accept());await solo.locator('[data-a=leave]').click();
 await guest.locator('#hdFrame').waitFor({state:'detached'});
 await guest.selectOption('#hdSize','2');
 await guest.selectOption('#hdLevel','easy');
 await guest.click('#hdSolo');await solo.locator('.foes.n2').waitFor();
 assert.match(await solo.locator('header').innerText(),/Oson/);
 await guest.context().setOffline(true);
 await guest.unroute('**/*');
 // The browser can finish an entire bot turn without sending a request.
 await solo.locator('.me .active').waitFor({timeout:10000});
 if(await solo.locator('[data-a=pass]').count())await solo.locator('[data-a=pass]').click();
 else{
   await solo.locator('.fan button').first().click();
   await solo.locator('.raised').click();
 }
 await solo.locator('.foe .active').waitFor();
 await solo.locator('.me .active').waitFor({timeout:18000});
 guest.once('dialog',d=>d.accept());await solo.locator('[data-a=leave]').click();
 await guest.locator('#hdFrame').waitFor({state:'detached'});
 await guest.close();
 const first=await device('890',390,'',true),second=await device('891',320,'',true);
 const host=first.frameLocator('#hdFrame'),friend=second.frameLocator('#hdFrame');
 await first.selectOption('#hdSize','4');await first.click('#hdInvite');
 await second.fill('#hdCode',await host.locator('[data-a=copy]').innerText());
 await second.click('#hdJoin button');
 await host.getByText('2 / 4 o‘yinchi').waitFor();
 assert.equal(await host.locator('[data-a=fill]').count(),0);
 sql.prepare('UPDATE hd_seats SET joined=joined-16000 WHERE uid=?').run('890');
 await host.locator('[data-a=fill]').click();
 await host.locator('#close').click();
 assert.equal(await host.locator('.board').count(),0);
 await host.locator('[data-a=fill]').click();await host.locator('#approveFill').click();
 await friend.locator('[data-a=declineBots]').click();
 await host.locator('[data-a=fill]').waitFor();
 await host.locator('[data-a=fill]').click();await host.locator('#approveFill').click();
 await friend.locator('[data-a=approveBots]').click();
 for(const frame of [host,friend]){
   await frame.locator('.foes.n4').waitFor();
   assert.equal(await frame.locator('.foes .avatar svg').count(),2);
   assert.equal(await frame.locator('.fan button').count(),6);
 }
 console.log('Durak · internetsiz bot bilan o‘yin, tiklash va ikki ishtirokchi roziligi OK');
 assert.deepEqual(errors,[]);console.log('Admin panel, mobil kirish, murojaat, xabar, veb-kod va chiqish OK');
 }finally{await browser.close();sql.close()}
})()

