import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
let html=read('index.html');
function replace(find,by){
  assert(html.includes(find),'Qolip o‘zgargan — '+find.slice(0,50));
  html=html.replace(find,()=>by);
}
const stripExports=src=>src.replace(/^export\s+/gm,'');
replace('initial-scale=1','initial-scale=1, viewport-fit=cover');
replace('</style>',read('ui.css')+'\n'+read('stats.css')+'</style>');
replace('<header>',`<body class="loading">
<button id="loader">Mehnat huquqi · Yuklanmoqda…</button>
<header>`);
replace('</header>','</header><button id="syncAlert" hidden></button>');
replace('id="historyBtn"','id="historyBtn" title="Natijalarim" aria-label="Natijalarim"');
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
const split=html.indexOf('state.sessions??=');
assert(split>0);
const original=html.slice(split,html.lastIndexOf('</script>'));
const statsBundle=stripExports(read('stats.js'))+'\n'+stripExports(read('stats-ui.js'));
const code=read('client.js').replace('// STATS_MODULES',()=>statsBundle).replace('// ORIGINAL',()=>original);
html=html.slice(0,split)+code+'\n</script></body></html>';
new Function(html.split('<script>')[1].split('</script>')[0]);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
console.log('Tayyor · dist/index.html');

