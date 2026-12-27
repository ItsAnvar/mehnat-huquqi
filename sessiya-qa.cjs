const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const width of [320,390,1280]){
 const p=await browser.newPage({viewport:{width,height:820},colorScheme:width===390?'dark':'light'});
 const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});p.setDefaultTimeout(8000);
 const click=a=>p.click('#sessionView [data-do="'+a+'"]'),check=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const study=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mh.uz.v1')).study);
 const enterMehnat=()=>p.click('#lexHome [data-subject="mehnat"]');
 const task=async(correct=true)=>{
   const result=await p.evaluate(ok=>{
     const s=JSON.parse(localStorage.getItem('mh.uz.v1')).study;
     const r=s.paper||s.lesson;
     let z=(r.seed+Math.imul(r.i+1,987713))|0;
     const list=[...document.querySelectorAll('#sessionView .syChoice')],a=list.map((_,i)=>i);
     for(let k=a.length-1;k>0;k--){z=(Math.imul(1664525,z)+1013904223)>>>0;const j=Math.floor(z/4294967296*(k+1));[a[k],a[j]]=[a[j],a[k]]}
     const b=list.find((x,i)=>!x.disabled&&(ok?a[i]===0:a[i]!==0));
     if(!b)return false;b.click();return true
   },correct);assert(result);
 };
 await p.goto(require('url').pathToFileURL(require('path').resolve('dist/index.html')).href);
 await enterMehnat();
 await p.click('#sessionTab');await check();await click('all');assert.equal(await p.locator('.syItem').count(),200);
 await click('learn:0');assert.equal(await p.locator('#sessionView textarea').count(),0);
 assert.equal(await p.locator('.syBlank').count(),3);
 const short=await p.innerText('.syPassage');await click('full');assert((await p.innerText('.syPassage')).length>short.length);
 await click('gap:2');await task(false);await check();await click('short');
 await p.reload();await enterMehnat();await p.click('#sessionTab');await click('resume');assert.equal(await p.locator('.syRetry').count(),1);
 await task(false);assert.equal(await p.locator('.syExplain').count(),1);await click('next');
 await task(false);await task();await click('next');
 for(let i=0;i<6;i++){await task();await check();await click('next')}
 assert.equal((await study()).scores[1].points,85);await click('learn:1');
 assert.equal(await p.locator('.syBlank').count(),6);await click('home');
 await click('exam');await task(false);assert.equal(await p.locator('.syExplain').count(),0);
 await p.reload();await enterMehnat();await p.click('#sessionTab');await click('exam');
 for(let i=1;i<36;i++)await task();
 assert((await study()).paper.retry);await task();await check();
 const final=await study();assert(!final.paper&&final.lesson&&final.ticketScore===99);
 await click('home');await click('quick');await p.locator('.syChoice').first().click();await click('home');
 await click('date');await p.fill('#sessionView input','2030-02-01');await click('setDate');
 await check();assert.deepEqual(errors,[]);console.log(width,'OK');await p.close()
 }
 }finally{await browser.close()}
})()
