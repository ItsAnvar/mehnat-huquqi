const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const html=fs.readFileSync('dist/index.html','utf8');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 let rev=0,remote=null,profile={},drop=false;
 try{
 async function device(w){
  const p=await browser.newPage({viewport:{width:w,height:844}});p.setDefaultTimeout(5500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.route('**/*',async route=>{
   const req=route.request();
   if(req.url().startsWith('https://telegram.org/'))return route.fulfill({contentType:'application/javascript',body:''});
   if(req.method()==='GET')return route.fulfill({contentType:'text/html',body:html});
   if(req.url().endsWith('/materials'))return route.fulfill({json:{items:[]}});
   const b=req.postDataJSON();
   if(req.url().endsWith('/login'))return route.fulfill({json:{user:{id:'555',name:'Komila'},revision:rev,data:remote,profile,profileRev:0,token:'TEST'}});
   if(req.url().endsWith('/profile')){profile=b.profile;return route.fulfill({json:{revision:1,profile}})}
   if(drop)return route.abort();
   if(b.revision!==rev)return route.fulfill({status:409,json:{revision:rev}});
   remote=b.data;return route.fulfill({json:{revision:++rev}});
  });
  return p;
 }
 const url='https://test.local/',tg=url+'#tgWebAppData=sample';
 const p=await device(390);
 await p.goto(url);await p.click('[data-a="2"]');await p.click('#next');
 await p.goto(url+'?app=1#tgWebAppData=sample');
 await p.click('#use');await p.click('#profileBtn');assert.equal(await p.innerText('#displayName'),'Komila');
 await p.click('.extraProfile summary');await p.fill('input[name="university"]','O‘zMU');assert.equal(await p.locator('input[name="name"]').count(),0);
 await p.click('#profileForm button');await p.waitForSelector('#profileNote:not(:empty)');
 await p.click('#closeBtn');
 await p.click('#kazus');await p.click('[data-kid="45"]');
 while(await p.isDisabled('#kGo'))await p.click('#kHint');
 await p.click('#kGo');await p.click('[data-norm="0"]');await p.click('#kAdvance');
 await p.click('[data-norm="2"]');await p.click('#kAdvance');
 await p.waitForResponse(r=>r.url().endsWith('/progress'));
 assert.equal(remote.kazuslarV2.work[45].phase,2);assert.equal(remote.missed.length,1);
 const q=await device(320);await q.goto(tg);await q.click('#profileBtn');
 assert.equal(await q.innerText('#displayName'),'Komila');
 assert.equal(await q.inputValue('input[name="university"]'),'O‘zMU');
 await q.click('#resumeWork');assert(await q.isVisible('#kRead'));
 await q.click('[data-norm="3"]');await q.waitForResponse(r=>r.url().endsWith('/progress'));
 await p.click('[data-norm="1"]');await p.waitForSelector('#syncAlert');await p.click('#syncAlert');
 assert(await p.isVisible('#cloudCopy'));await p.click('#cloudCopy');
 await p.waitForSelector('#profileBtn:visible');await p.click('#kazus');
 assert(await p.isVisible('#kAdvance'));
 drop=true;await p.click('#kAdvance');await p.waitForSelector('#syncAlert');
 drop=false;await p.reload();await p.click('#kazus');assert(await p.isVisible('#kRead'));
 await p.waitForFunction(()=>document.querySelector('#profileBtn').title.includes('saqlandi'));
 for(const width of [320,360,390,600,768,850,851,940,1024,1161,1280]){
  await p.setViewportSize({width,height:850});
  for(const id of ['tests','kazus','play','sessionTab','mistakes','calc']){
   await p.click('#'+id);
   const gap=await p.evaluate(()=>document.body.scrollWidth-innerWidth);
   assert(gap<=1,width+'/'+id+' '+gap);
  }
 }
 assert.deepEqual(errors,[]);console.log('Mobil va desktop, mehmon importi, profil, kazusni davom ettirish, ziddiyat va oflayn tiklash PASS',rev);
 }finally{await browser.close()}
})()

