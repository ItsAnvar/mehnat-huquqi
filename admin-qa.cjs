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
 const worker=(await import('./worker.mjs')).makeWorker(async id=>({id,name:id==='801'?'Dilnoza Aliyeva':'Admin'}));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 async function device(id,width){
  const p=await browser.newPage({viewport:{width,height:820}});
  p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.hostname!=='test.local')return route.fulfill({contentType:'application/javascript',body:''});
    if(req.method()==='GET'){
      const path=url.pathname==='/'?'/index.html':url.pathname;
      return route.fulfill({path:'dist'+path});
    }
    const res=await worker.fetch(new Request(req.url(),{method:'POST',body:req.postData(),headers:req.headers()}),{DB,BOT_ID:'1',ADMIN_ID:'800'});
    return route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await p.goto('https://test.local/'+(id?'#tgWebAppData='+id:'admin.html'));return p;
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
 await desk.click('[data-page=reports]');await desk.selectOption('article select','fixed');await desk.click('[data-change]');
 await desk.waitForSelector('.mgMsg:text("Saqlandi")');await a.click('#myReports');await a.waitForSelector('#reportList strong:text("Tuzatildi")');
 await desk.click('[data-page=notice]');await desk.fill('textarea','Faqat mahalliy sinov');desk.on('dialog',d=>d.accept());
 await desk.click('[data-publish]');await desk.waitForSelector('.mgMsg:text("Saqlandi")');
 await a.reload();await a.waitForSelector('#noticeBar:text("Faqat mahalliy sinov")');
 await a.click('#sessionTab');await a.click('[data-do=daily]');await a.click('#reportLink');await a.waitForSelector('#feedbackForm strong:text("Savol")');
 await desk.click('[data-page=home]');await desk.waitForSelector('.mgNumbers');
 for(const width of [320,390,768,1280]){
   await desk.setViewportSize({width,height:800});assert(await desk.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await desk.click('[data-page=exit]');await desk.waitForSelector('.mgLogin');
 assert.deepEqual(errors,[]);console.log('Admin panel, mobil kirish, murojaat, xabar, veb-kod va chiqish OK');
 }finally{await browser.close();sql.close()}
})()



