import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildLibrary} from './library-build.mjs';
import {makeCatalog} from './cms-build.mjs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
let html=read('index.html');
function replace(find,by){
  assert(html.includes(find),'Qolip o‘zgargan — '+find.slice(0,50));
  html=html.replace(find,()=>by);
}
const stripExports=src=>src.replace(/^export\s+/gm,'');
replace('<style>:root','<style>html:has(body.loading){background:#101a21}:root');
replace('initial-scale=1','initial-scale=1, viewport-fit=cover');
replace('</style>',read('ui.css')+'\n'+read('stats.css')+'\n'+read('sessiya.css')+'\n'+read('admin.css')+'\n'+read('lexora.css')+'</style>');
replace('<main class="wrap">','<main class="wrap"><div id="noticeBar" role="status" hidden></div>');
replace('<footer>','<button id="reportLink">Xatolik haqida xabar berish</button><footer>');
replace('<section id="game" class="card" hidden aria-label="Atamalar bellashuvi"></section>',`<section id="game" hidden aria-label="O‘yinlar">
<div class="hdLaunch"><div class="hdIntro"><svg aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="5" y="6" width="18" height="24" rx="3" transform="rotate(-15 14 18)"/><g transform="rotate(10 22 18)"><rect x="13" y="5" width="18" height="25" rx="3" fill="var(--mint)"/><path d="M22 11v12m-4 0h8m-10-9h12m-10 0-2 5h4zm8 0-2 5h4z"/></g></svg><strong>Huquqiy Durak</strong><p>2–4 o‘yinchi · 36 karta</p><small>Himoyada variantlardan to‘g‘ri javobni toping.</small></div>
<div class="hdOptions">
<div class="hdPick"><label>Stoldagi o‘rinlar<select id="hdSize"><option value="2">2 o‘rin</option><option value="3">3 o‘rin</option><option value="4">4 o‘rin</option></select></label>
<label>Bot darajasi<select id="hdLevel"><option value="easy">Oson</option><option value="normal" selected>O‘rtacha</option><option value="hard">Qiyin</option><option value="expert">Professor</option></select></label></div>
<button id="hdSolo"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M9 12v1m6-1v1m-5 3h4M2 12v3m20-3v3"/></svg>Bot bilan o‘ynash <span id="hdOpponents">1 ta bot</span></button>
<div class="hdOnline"><button id="hdStart">Onlayn o‘ynash</button><button id="hdInvite">Do‘stni taklif qilish</button></div>
<form id="hdJoin"><input id="hdCode" placeholder="Taklif kodi" aria-label="Taklif kodi" required maxlength="12" autocapitalize="characters"><button>Kod bilan kirish</button></form>
<small>Onlayn navbatda 15 soniyadan so‘ng, hamma rozi bo‘lsa, bo‘sh joylarga o‘rtacha darajadagi botlar qo‘shiladi.</small></div></div>
<h2>Atamalar bellashuvi</h2><div class="card" id="termBoard"></div></section>`);
replace("const board=el('game');","const board=el('termBoard');");
replace("play:['Atamalar bellashuvi','Avval ta’rifni tanlang, keyin atamani vaziyatdan toping.',icon('book')+terms.length+' ta atama <b></b>'+icon('pad')+'2 bosqich']", "play:['O‘yinlar','Stolda bellashing yoki atamalarni mustaqil takrorlang.',icon('pad')+'2 ta o‘yin']");
replace("document.querySelectorAll('form').forEach((f,i)=>{","document.querySelectorAll('form:not(#hdJoin)').forEach((f,i)=>{");
const theory=JSON.parse(read('theory.json'));
const [gaps,prof,reasoning]=['gaps','prof','reasoning'].map(n=>JSON.parse(read(n+'.json')));
assert.equal(theory.length,200);
for(const set of [gaps,prof,reasoning])assert.equal(set.length,200);
theory.forEach((q,i)=>{
 assert(q.id===i+1&&q.answer&&q.summary&&q.plan.length&&q.keywords.length);
 q.gaps=gaps[i].slice().sort((a,b)=>a.start-b.start);
 q.tests=[...prof[i],...reasoning[i]];
 assert(q.gaps.length>=3&&q.gaps.length<=7&&prof[i].length===3&&reasoning[i].length===2);
 for(const [j,x] of q.gaps.entries()){
   assert(x.start>=(q.gaps[j-1]?.end||0)&&q.answer.slice(x.start,x.end)===x.options[0],'Bo‘shliq '+q.id);
   assert.equal(x.options.length,4);
 }
 for(const [j,x] of q.tests.entries()){
   assert(x.prompt?.trim()&&(j<3?x.options.length===4:j===3?x.options.length>=3:x.options.length===2),'Test '+q.id);
 }
 for(const x of [...q.gaps,...q.tests])assert(x.options.every(o=>o.trim())&&x.why?.trim()&&new Set(x.options).size===x.options.length,'Variant '+q.id);
});
replace("if(key==='tests')select(state.active);","if(key==='sessionTab')sessionApp.home();if(key==='tests')select(state.active);");
replace('<header>',`<body class="loading">
<div id="loader" role="status" aria-label="Ilova yuklanmoqda">${read('loading-book.svg')}</div>
<header>`);
replace('</header>','</header><button id="syncAlert" hidden></button>');
replace('<i data-i="chart"></i>Natijalarim','<i data-i="clock"></i>Tarix');
replace('id="historyBtn"','id="historyBtn" title="Testlar tarixi" aria-label="Testlar tarixi"');
replace('<button id="theme" class="square"></button>',`<button id="theme" class="square"></button>
<button class="square" id="profileBtn" aria-label="Shaxsiy kabinet"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="4"/><path d="M4.5 21v-2a7.5 5 0 0 1 15 0v2" stroke-linecap="round"/></svg></button>`);
replace('Kalkulyatorlar</button>','Hisoblash</button>');
const start=html.indexOf('function read(){try{return JSON.parse(localStorage');
const end=html.indexOf('const state=read();',start);
assert(start>0&&end>start);
html=html.slice(0,start)+html.slice(end+'const state=read();'.length);
replace("function save(){try{localStorage.setItem('mh.uz.v1',JSON.stringify(state))}catch{}}","function save(){sync.save(state)}");
replace("if(!correct)state.missed.unshift(id);","if(!correct)state.missed.unshift(id);\n statsEngine?.recordAnswer(state,{id,correct,source:practice?2:state.cases?1:0});");
replace('s.done=true;state.log.unshift(','s.done=true;statsEngine?.recordTestFinish(state);state.log.unshift(');
replace('else s=state.sessions[sessionKey()]=create(true);','else{statsEngine?.recordTestRetry(state);s=state.sessions[sessionKey()]=create(true);}');
replace('if(!practiceOnly){state.termBest=Math.max(state.termBest||0,points);save()}','const success0=cards.filter((c,i)=>c.phase===0&&c.answer===c.id).length,success1=cards.filter((c,i)=>c.phase===1&&c.answer===c.id).length;\n if(!practiceOnly)state.termBest=Math.max(state.termBest||0,points);\n statsEngine?.recordGameRound(state,{points,cards:cards.length,defHit:success0,defTotal:cards.length/2,sitHit:success1,sitTotal:cards.length/2,practiceOnly});\n save()');
replace("  save();const b=root.querySelector('[data-part=\"'+i+'\"]');","  statsEngine?.recordCaseAction(state);save();const b=root.querySelector('[data-part=\"'+i+'\"]');");
replace("  attempts.push(id);draw();","  attempts.push(id);statsEngine?.recordCaseAction(state);draw();");
replace("if(t.index===c.links.length){t.done=true;list(true)}","if(t.index===c.links.length){t.done=true;statsEngine?.recordCaseComplete(state,c.id);list(true)}");
replace("t.revised=false;t.done=true;t.phase=0;t.index=c.links.length;list(true);draw();top();return","t.revised=false;t.done=true;t.phase=0;t.index=c.links.length;statsEngine?.recordCaseComplete(state,c.id);list(true);draw();top();return");
replace("function restart(){progress.work[c.id]=fresh();open(c.id);top()}","function restart(){statsEngine?.recordCaseSnapshotBeforeRestart(state,c.id);progress.work[c.id]=fresh();open(c.id);top()}");
replace('if(s.time%10===0)save()', 'if(!ctx.login&&s.time%10===0)save()');
replace("window.addEventListener('pagehide',save);","");
replace("!document.hidden&&!s.done&&!dialog.open&&!el('quiz').hidden","!document.hidden&&!s.done&&!dialog.open&&!statsUI?.isOpen()&&!el('quiz').hidden");
makeCatalog(read('index.html'),theory);
replace('200 ta savol</div>','<span id="cmsCount">200 ta savol</span></div>');
replace("el('errCount').hidden=!state.missed.length;", "const countVisible=state.missed.filter(id=>questions[id]&&!questions[id].hidden).length;el('errCount').hidden=!countVisible;");
replace("el('errCount').textContent=state.missed.length;", "el('errCount').textContent=countVisible;");
replace('if(!state.cases||q.scenario)','if(!q.hidden&&(!state.cases||q.scenario))');
replace('questions.filter(q=>q.scenario','questions.filter(q=>!q.hidden&&q.scenario');
replace('const area=el(\'errors\'),ids=state.missed;', "const area=el('errors'),ids=state.missed.filter(id=>questions[id]&&!questions[id].hidden);");
replace("if(!state.missed.length)return page('mistakes');s=create(true,[...state.missed])","const todo=state.missed.filter(id=>questions[id]&&!questions[id].hidden);if(!todo.length)return page('mistakes');s=create(true,todo)");
replace('save();if(s.done&&!review)return results();', 'if(!s.ids.length){paper.innerHTML="<p>Bu mavzuda hozircha ochiq savol yo‘q.</p>";return}save();if(s.done&&!review)return results();');
replace("if(!document.hidden&&!s.done","if(!document.hidden&&s.ids.length&&!s.done");
replace('<title>Mehnat huquqi — Testlar, kazuslar, sessiya, xatolar, o‘yin va kalkulyatorlar</title>','<title>Yuridik fanlar</title>');
const art=html.match(/<svg class="art"[\s\S]*?<\/svg>/)[0].replace('class="art"','class="lxArt"').replace('0 0 560 200','74 0 486 200').replace(/(id="|#)(g|b|p|col|leaf|sprig|pan|book)(?=["\)])/g,'$1lx$2');
const home=read('lexora.html').replace('<!-- LABOUR_ART -->',art);
replace('<section class="banner">','<section class="banner">'+read('games-art.svg'));
replace('<div class="brand"><span data-i="scales"></span>Mehnat huquqi</div>',`<button id="lexBack" class="brand" aria-label="Bosh sahifa"><i class="lxArrow" data-i="left"></i><span data-i="scales"></span>Bosh sahifa</button>`);
replace('<div class="tools">','<div class="tools"><button id="lexResults" title="Umumiy natijalar" aria-label="Umumiy natijalar"><i data-i="chart"></i><span>Umumiy natijalar</span></button>');
replace('<main class="wrap"><div id="noticeBar" role="status" hidden></div>', '<div class="wrap"><div id="noticeBar" role="status" hidden></div></div>'+home+'<main class="wrap">');
replace('function page(key){',"function page(key){\n showArea(key==='play'?'games':'mehnat');");
replace('if(!document.hidden&&s.ids.length','if(el(\'lexHome\').hidden&&!document.hidden&&s.ids.length');
const split=html.indexOf('state.sessions??=');
assert(split>0);
const original=html.slice(split,html.lastIndexOf('</script>'));
const statsBundle=[stripExports(read('stats.js')),stripExports(read('stats-ui.js')),read('writing.js'),read('sessiya.js'),'const theoryBank='+JSON.stringify(theory).replaceAll('<','\\u003c')+';'].join('\n');
const cmsCode=stripExports(read('cms-shared.mjs'))+'\n'+read('cms-ui.js');
const studyLinks=read('library-links.js').replace('/* LX_NOTARY_SOURCES */ []',()=>read('notariat-tests.json').replaceAll('<','\\u003c'));
const reader=read('library.js').replace('/* LIBRARY_THEME */',()=>read('library.css'));
const code=[cmsCode,reader,read('lexora.js'),read('cms-client.js'),read('admin.js'),read('client.js').replace('// STATS_MODULES',()=>statsBundle).replace('// LIBRARY_LINKS',()=>studyLinks).replace('// ORIGINAL',()=>original)].join('\n');
html=html.slice(0,split)+code+'\n</script></body></html>';
new Function(html.split('<script>')[1].split('</script>')[0]);
fs.mkdirSync('dist',{recursive:true});
buildLibrary();
fs.writeFileSync('dist/index.html',html);
const notaryBank=JSON.parse(read('notariat-tests.json'));
assert.equal(notaryBank.length,45);
for(const [i,q] of notaryBank.entries()){
  assert.equal(q.id,i+1);
  assert.equal(q.options.length,4);
  assert.equal(new Set(q.options.map(s=>s.trim().toLowerCase())).size,4);
  assert(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4);
  assert([q.question,q.source,q.explanation,...q.options].every(s=>typeof s==='string'&&s.trim()));
}
const notary=read('notariat.html').replace('/* NOTARIAT_TEST_BANK */ []',()=>JSON.stringify(notaryBank).replaceAll('<','\u003c'));
assert(notary.includes('const LP_TESTS = [{'));
new Function(notary.split('<script id="lp-core-script">')[1].split('</script>')[0]);
fs.writeFileSync('dist/notariat.html',notary);
const crime=read('jinoyat.html');
assert(crime.includes('jinoyat-ready')&&crime.includes('jinoyat-save')&&crime.includes('u31i10'));
fs.writeFileSync('dist/jinoyat.html',crime);
for(const file of ['admin.html','admin.css','durak.html','durak.css','durak.js'])fs.writeFileSync('dist/'+file,read(file));
// Only the solo table loads the local engine. Multiplayer stays authoritative on the Worker.
const solo=read('durak-engine.mjs').replace("import cards from './durak-cards.mjs';",()=>read('durak-cards.mjs').replace('export default','const cards ='));
assert(solo.includes('const cards ='));
new Function(stripExports(solo));
new Function(read('durak.js'));
fs.writeFileSync('dist/durak-solo.js',solo);
fs.writeFileSync('dist/admin.js',cmsCode+'\n'+read('admin.js'));
fs.writeFileSync('dist/_headers',`/admin*
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Cache-Control: no-store
  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'
`);
const jphFiles=JSON.parse(gunzipSync(fs.readFileSync(new URL('jph-assets.json.gz',import.meta.url))));
assert(Object.hasOwn(jphFiles,'index.html'));
fs.mkdirSync('dist/jph/assets',{recursive:true});
for(const [name,text] of Object.entries(jphFiles)){
  assert(/^(?:index\.html|assets\/[A-Za-z0-9_-]+\.(?:css|js))$/.test(name));
  assert.equal(typeof text,'string');
  fs.writeFileSync('dist/jph/'+name,text);
}
fs.cpSync('mamuriy','dist/mamuriy',{recursive:true});
const courtFiles=JSON.parse(gunzipSync(fs.readFileSync(new URL('sud-assets.json.gz',import.meta.url))));
for(const [name,encoded] of Object.entries(courtFiles)){
  assert(/^[a-zA-Z0-9._/-]+$/.test(name)&&!name.startsWith('/')&&!name.split('/').includes('..'));
  const path='dist/sud/'+name;
  fs.mkdirSync(path.slice(0,path.lastIndexOf('/')),{recursive:true});
  fs.writeFileSync(path,Buffer.from(encoded,'base64'));
}
assert(fs.existsSync('dist/sud/index.html'));
console.log('Tayyor · dist/index.html');
