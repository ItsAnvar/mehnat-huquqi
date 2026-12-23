import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
let html=read('index.html');
function replace(find,by){
  assert(html.includes(find),'Qolip o‘zgargan — '+find.slice(0,50));
  html=html.replace(find,()=>by);
}
replace('initial-scale=1','initial-scale=1, viewport-fit=cover');
replace('</style>',read('ui.css')+'</style>');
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
replace('if(s.time%10===0)save()', 'if(!ctx.login&&s.time%10===0)save()');
replace("window.addEventListener('pagehide',save);","if(!ctx.login)window.addEventListener('pagehide',save);");
const split=html.indexOf('state.sessions??=');
assert(split>0);
const original=html.slice(split,html.lastIndexOf('</script>'));
const code=read('client.js').replace('// ORIGINAL',()=>original);
html=html.slice(0,split)+code+'\n</script></body></html>';
new Function(html.split('<script>')[1].split('</script>')[0]);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
console.log('Tayyor · dist/index.html');

