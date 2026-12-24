function createSession({root,ctx,state,save,caseBank,writing}){
 const bank=theoryBank;
 const labels=['Yangi','Qayta o‘rganish','Mashq kerak','Qisman','Yaxshi','A’lo'];
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const btn=(action,text,cls='')=>`<button type="button" data-do="${action}" class="${cls}">${text}</button>`;
 const tag=t=>`<span class="syTag">${esc(t)}</span>`, get=s=>root.querySelector(s);
 const s=state.study??={};const scores=s.scores??={};
 const day=()=>Math.floor((Date.now()+18000000)/86400000);
 const score=q=>scores[q.id]?.r||0;
 const due=q=>score(q)&&scores[q.id].d<=day();
 const weak=q=>score(q)>0&&score(q)<4;
 const unseen=()=>bank.filter(q=>!score(q));
 const daily=()=>[...bank.filter(due),...unseen().slice(0,Math.max(0,Math.ceil((unseen().length+(s.today===day()?s.newCount||0:0))/Math.max(1,(s.date||day()+14)-day()))-(s.today===day()?s.newCount||0:0)))];
 const sorted=()=>[...bank].sort((a,b)=>(scores[a.id]?.d||0)-(scores[b.id]?.d||0));
 const status=()=>ctx.login?'Telegram hisobingizda saqlanadi.':'Mehmon rejimida faqat shu qurilmada saqlanadi.';
 const name=id=>id[0]==='q'?'Savol №'+id.slice(1):'Kazus №'+id.slice(1);
 const question=id=>id[0]==='q'?bank[+id.slice(1)-1].q:caseBank.find(c=>c.id===+id.slice(1)).title;
 let queue=[],view='',version=0,run,steps=[],examMode=false;
 root.classList.remove('empty');
 function show(key,html){
   version++;view=key;
   root.innerHTML=(key==='home'?'':btn('home','← Sessiya','syBack'))+html;
   if(!root.hidden&&key!=='home')root.scrollIntoView({block:'start'});
 }
 function home(){
   const mastered=bank.filter(q=>score(q)>=4).length,percent=Math.round(mastered/2);
   const d=daily(),pending=s.paper;
   const tile=(a,k,title,sub)=>btn(a,`<b>${k}</b><span><strong>${title}</strong><small>${sub}</small></span>›`,'syTile');
   show('home',`<div class="syHero"><div><small>YOZMA IMTIHONGA TAYYORGARLIK</small><h2>Bugungi mashg‘ulot</h2>
    <p>${d.filter(q=>!score(q)).length} ta yangi savol · ${d.filter(due).length} ta takrorlash</p>
    ${btn(s.lesson?'resume':'daily',s.lesson?'Davom ettirish →':d.length?'Boshlash →':'Qo‘shimcha mashq →','syStart')}</div>
    <div class="syRing" style="--done:${percent}%"><strong>${percent}%</strong></div></div>
    <p class="syNote">${mastered} / 200 ta savol yaxshi yoki a’lo darajada. ${unseen().length} tasi hali ishlanmagan.</p>
   <div class="syRow">${tag(levelName[s.lesson?.level??level()])} ${tag('4 bosqich · 100 ball')}${s.lesson?tag('Savol №'+s.lesson.ids[0]):''}</div>
   <details class="syGuide"><summary>Daraja va ball qanday hisoblanadi?</summary>
   <p>Oxirgi beshtagacha darsning o‘rtacha bali 55 dan kam bo‘lsa 3 ta, 55–84 bo‘lsa 4 ta, 85 yoki undan yuqori bo‘lsa 6 ta bo‘shliq chiqadi. Boshlangan darsning darajasi o‘zgarmaydi.</p>
   <p>Matnni tiklash uchun 30, professor savollari uchun 30, xatoni topish uchun 25, javoblarni taqqoslash uchun 15 ball beriladi. Birinchi urinishda to‘liq, ikkinchisida yarim ball olasiz.</p>
   <p>Biletda uchta dars va bitta kazus teng ulushga ega. Xatolarni tuzatish uchun ikkinchi imkoniyat bilet oxirida beriladi. Tezkor testlar dars bahosini o‘zgartirmaydi.</p></details>
    <div class="syGrid">
    ${tile('all','01','O‘rganish','200 savol · qidiruv va reja')}
    ${tile('exam','02',pending?'Biletni davom ettirish':'Imtihon bileti','3 ta nazariy savol va 1 ta kazus')}
    ${tile('quick','03','Tezkor takrorlash','10 ta qisqa test')}
    ${tile('weak','04','Zaif mavzularim',bank.filter(weak).length+' ta savol')}
    ${tile('history','05','Avvalgi javoblar','Saqlangan javoblarni ko‘rish')}
    ${tile('date','06','Tayyorgarlik rejasi',s.date?'Imtihongacha '+Math.max(0,s.date-day())+' kun':'Imtihon sanasini kiriting')}
    </div>`);
 }
 function plan(){
   const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
   show('plan',`<h2>Tayyorgarlik rejasi</h2><p>Yangi savollar qolgan kunlarga teng taqsimlanadi. Sana kiritilmasa, har kuni qolgan savollarning 1/14 qismi tavsiya etiladi.</p>
   <label>Imtihon sanasi<input type="date" min="${iso(day())}" value="${s.date?iso(s.date):''}"></label>
   <p>Natijangizga qarab savol 1, 3, 7 yoki 14 kundan keyin takrorlanadi.</p>${btn('setDate','Rejani saqlash','syGo')} ${btn('clearDate','Sanani olib tashlash')}`);
 }
 function catalog(items){
   queue=items;
   show('list',`<h2>${items.length===200?'Nazariy savollar':'Zaif mavzularim'}</h2>
   ${items.length?'<input type="search" placeholder="Raqam yoki mavzu bo‘yicha qidirish" aria-label="Savollarni qidirish"><div class="syList"></div>':'<p>Hozircha takrorlashga belgilangan savol yo‘q.</p>'+btn('all','Savollarni ochish')}`);
   if(!items.length)return;
   const norm=t=>t.toLowerCase().replace(/[‘’ʼʻ']/g,'');
   const render=v=>get('.syList').innerHTML=items.map((q,i)=>!norm(q.id+' '+q.q+' '+q.keywords.join(' ')).includes(norm(v.trim()))?'':btn('learn:'+i,`<span>${tag('№'+q.id+' · '+labels[score(q)])}<br>${esc(q.q)}</span>`,'syItem')).join('')||'<p>Savol topilmadi.</p>';
   render('');get('input').oninput=e=>render(e.target.value);
 }
 const model=q=>`<h3>Qisqa konspekt</h3><p>${esc(q.summary)}</p><details><summary>Hujjatdagi asl javob</summary><div class="syText">${esc(q.answer)}</div></details>`;
 async function history(){
   show('history','<h2>Avvalgi yozma javoblar</h2><p>'+status()+'</p><div class="syList">Yuklanmoqda…</div>');
   const v=version, entries=await writing.list();if(v!==version)return;
   get('.syList').innerHTML=(writing.offline?'<p>Bulutga ulanish imkoni bo‘lmadi. Faqat qurilmadagi javoblar ko‘rsatiladi.</p>':'')+(entries.map(a=>`<details><summary>${name(a.id)} · ${new Date(a.time).toLocaleString('uz-UZ')}${a.pending?' · Yuborish kutilmoqda':''}</summary><h3>${esc(question(a.id))}</h3><div class="syText">${esc(a.text)}</div></details>`).join('')||'<p>Hozircha saqlangan javob yo‘q.</p>');
 }

 const levelName=['Boshlang‘ich','O‘rta','Murakkab'];
 const stageName=['Javobni tiklash','Professor savollari','Xatoni topish','Kuchliroq javob','Kazus tahlili','Tezkor takrorlash'];
 const weights=[30,30,25,15];
 function level(){
   const recent=s.recent||[];
   if(!recent.length)return 0;
   const mean=recent.reduce((x,y)=>x+y,0)/recent.length;
   return mean>=85?2:mean>=55?1:0;
 }
 function mix(items,seed){
   const a=items.slice();let z=seed|0;
   for(let k=a.length-1;k>0;k--){
     z=(Math.imul(1664525,z)+1013904223)>>>0;
     const j=Math.floor(z/4294967296*(k+1));[a[k],a[j]]=[a[j],a[k]];
   }
   return a;
 }
 function init(ids,extra={}){
   return {ids,seed:Math.floor(Math.random()*2147483647),level:level(),i:0,answers:{},full:!!s.full,...extra};
 }
 function prepare(){
   steps=[];
   run.ids.forEach((id,n)=>{
     const q=bank[id-1];
     if(run.quick){
       steps.push({...q.tests[(run.seed+n)%3],q,stage:5,weight:100});return;
     }
     const gaps=mix(q.gaps,run.seed+id).slice(0,[3,4,7][run.level]).sort((a,b)=>a.start-b.start);
     gaps.forEach((x,j)=>steps.push({...x,q,stage:0,j,weight:30/gaps.length}));
     q.tests.forEach((x,j)=>steps.push({...x,q,j,stage:j<3?1:j-1,weight:j<3?10:weights[j-1]}));
   });
   if(examMode){
     const c=caseBank.find(c=>c.id===run.c);
     const link=c.links[run.seed%c.links.length];
     link.tasks.slice(1).forEach((t,j)=>steps.push({c,j,stage:4,prompt:t.q,why:t.why,options:t.options,weight:100/3}));
   }
 }
 const attempts=i=>run.answers[i]||[];
 const done=i=>attempts(i).includes(0)||attempts(i).length===2;
 const points=i=>attempts(i)[0]===0?1:attempts(i)[1]===0?0.5:0;
 function checkpoint(){
   if(!run.quick)s[examMode?'paper':'lesson']=run;
   save();
 }
 function startLesson(id){
   if(s.lesson&&s.lesson.ids[0]!==id){
     show('replace',`<h2>Tugallanmagan dars bor</h2><p>№${s.lesson.ids[0]} savoldagi urinishlar saqlangan. Yangi savolni boshlasangiz, bu darsdagi tugallanmagan mashqlar o‘chadi.</p>
     <div class="syRow">${btn('resume','Davom ettirish','syGo')}${btn('replace:'+id,'№'+id+' savolni boshlash')}</div>`);return;
   }
   examMode=false;run=s.lesson||init([id]);prepare();checkpoint();render();
 }
 function exam(){
   examMode=true;
   run=s.paper||init(mix(bank.map(x=>x.id),Math.floor(Math.random()*2**31)).slice(0,3),{c:caseBank[Math.floor(Math.random()*caseBank.length)].id});
   prepare();checkpoint();render();
 }
 function switcher(){
   return '<div class="sySwitch">'+btn('short','Qisqa matn',run.full?'':'syGo')+btn('full','To‘liq matn',run.full?'syGo':'')+'</div>';
 }
 function passage(q,review=false){
   const ranges=steps.map((x,i)=>({...x,i})).filter(x=>x.q===q&&x.stage===0);
   const chunks=[];
   for(const x of ranges){
     const a=q.answer;
     let l=run.full?0:a.lastIndexOf('\n',x.start-1)+1,r=run.full?a.length:a.indexOf('\n',x.end);
     if(r<0)r=a.length;
     const prev=chunks.at(-1);
     if(prev&&l<=prev.r+1)prev.r=Math.max(prev.r,r);else chunks.push({l,r});
   }
   const text=chunks.map(({l,r})=>{
     let from=l,out='';
     for(const x of ranges.filter(g=>g.start>=l&&g.end<=r)){
       out+=esc(q.answer.slice(from,x.start));
       const selected=attempts(x.i).at(-1),resolved=review||(!examMode&&done(x.i));
       const label=resolved?esc(x.options[0]):examMode&&selected!==undefined&&x.i!==run.i?esc(x.options[selected]):'…';
       const cls=resolved?(points(x.i)===1?'syCorrect':'syFixed'):x.i===run.i?'syFocus':'';
       const content=(x.j+1)+' · '+label;
       out+=review?`<mark class="${cls}">${content}</mark>`:`<button type="button" class="syBlank ${cls}" data-do="gap:${x.i}" ${x.i===run.i?'aria-current="step"':''}>${content}</button>`;
       from=x.end;
     }
     return out+esc(q.answer.slice(from,r));
   }).join('\n…\n');
   return '<div class="syPassage" tabindex="0">'+text+'</div>';
 }
 function render(keep=false){
   const i=run.i,x=steps[i],chosen=attempts(i),locked=!examMode&&done(i);
   const prev=keep?window.scrollY:null;
   const group=steps.filter(z=>z.q===x.q&&z.stage===x.stage);
   const stage=x.stage,caseItem=stage===4;
   const stageBar=stage<4?`<div class="syTrack">${weights.map((w,j)=>'<span class="'+(j===stage?'syCurrent':j<stage?'syPast':'')+'">'+(j+1)+' · '+w+' ball</span>').join('')}</div>`:'';
   const choices=mix(x.options.map((_,n)=>n),run.seed+Math.imul(i+1,987713));
   const feedback=locked?`<div class="syExplain" role="status"><strong>${points(i)===1?'To‘g‘ri!':points(i)?'Ikkinchi urinishda to‘g‘ri.':'To‘g‘ri tanlov — '+esc(x.options[0])}</strong><p>${esc(x.why)}</p>${btn('next',i+1===steps.length?'Natijani ko‘rish':stage===steps[i+1].stage?'Davom etish →':'Keyingi bosqich →','syGo')}</div>`:'';
   const heading=caseItem?x.c.title:x.q.q;
   const kind=caseItem?'Kazus №'+x.c.id:'Savol №'+x.q.id;
   const caseText=caseItem?`<details ${x.j===0?'open':''}><summary>Kazus matni</summary><div class="syText">${esc(x.c.parts.map(p=>typeof p==='number'?x.c.links[p].phrase:p).join(''))}</div></details>`:'';
   const info=examMode?(run.retry?'Ikkinchi imkoniyat':(caseItem?'Bilet · 4/4':'Bilet · '+(run.ids.indexOf(x.q.id)+1)+'/4')):levelName[run.level];
   const counter=run.quick?(i+1)+' / '+steps.length:(group.indexOf(x)+1)+' / '+group.length;
   show('task',`<div class="syRow">${tag(kind)}${tag(info)}${tag(counter)}</div>
   ${stageBar}${heading.length>145?'<details class="syLong"><summary>'+esc(heading.slice(0,96).replace(/\s+\S*$/,''))+'…</summary><p>'+esc(heading)+'</p></details>':'<h3 class="syTitle">'+esc(heading)+'</h3>'}${caseText}
   <div class="syRow"><strong>${stageName[stage]}</strong>${stage===0?switcher():''}</div>
   ${stage===0?passage(x.q):''}
   <section class="syPrompt"><strong>${stage===0?(x.j+1)+'-bo‘shliqqa mos iborani tanlang.':esc(x.prompt)}</strong>
   ${chosen.length&&!locked?'<p role="status" class="syRetry">Birinchi tanlov mos kelmadi. Yana bir marta urinib ko‘ring.</p>':''}
   <div class="syAnswers">${choices.map((k,n)=>{
     const tried=chosen.includes(k);
     return `<button type="button" class="syChoice ${locked&&k===0?'syRight':tried?'syWrong':''}" data-do="pick:${n}" ${locked||tried?'disabled':''}><b>${'ABCD'[n]}</b><span>${esc(x.options[k])}${locked&&k===0?' ✓':tried?' ×':''}</span></button>`;
   }).join('')}</div>${feedback}</section>
   <small>${examMode?'Xato topshiriqlar bilet oxirida yana bir marta beriladi. Izohlar yakunda ochiladi.':'Birinchi urinishda to‘liq, ikkinchisida yarim ball.'}</small>`);
   if(prev!==null)window.scrollTo(0,prev);
   const focus=get('.syFocus'),panel=get('.syPassage');
   if(focus)panel.scrollTop=focus.getBoundingClientRect().top-panel.getBoundingClientRect().top-panel.clientHeight/2;
   const f=get('.syExplain')||get('.syRetry');
   if(f&&!examMode)f.scrollIntoView({block:'center'});
   else if(!keep&&stage===0&&x.j>0&&innerWidth<760)get('.sySwitch').parentElement.scrollIntoView({block:'start'});
 }

 function free(i){
   if(!examMode)return !done(i);
   return run.retry?!done(i):!attempts(i).length;
 }
 function advance(){
   let next=steps.findIndex((_,i)=>free(i));
   if(next<0&&examMode&&!run.retry){
     run.retry=true;next=steps.findIndex((_,i)=>free(i));
   }
   if(next<0)return finish();
   run.i=next;checkpoint();render();
 }
 function finish(){
   const results=run.ids.map(id=>{
     const q=bank[id-1],parts=weights.map((_,j)=>steps.reduce((n,x,i)=>n+(x.q===q&&x.stage===j?points(i)*x.weight:0),0));
     const sum=Math.round(parts.reduce((a,b)=>a+b,0));
     return {q,parts,sum};
   });
   const detail=(x,i)=>`<details><summary>${points(i)===1?'✓':points(i)?'½':'✗'} · ${esc(x.prompt||'Bo‘shliq '+(x.j+1))}</summary>
    <p>Tanlovingiz · ${attempts(i).map(k=>esc(x.options[k])).join(' → ')}</p><strong>To‘g‘ri tanlov · ${esc(x.options[0])}</strong><p>${esc(x.why)}</p></details>`;
   if(run.quick){
     const pct=Math.round(steps.reduce((sum,x,i)=>sum+points(i),0)*100/steps.length);
     s.quick=pct;save();
     return show('done','<h2>Tezkor takrorlash · '+pct+'%</h2>'+steps.map(detail).join('')+btn('home','Sessiyaga qaytish','syGo'));
   }
   if(s.today!==day()){s.today=day();s.newCount=0}
   for(const {q,sum} of results){
     const r=sum>=95?5:sum>=80?4:sum>=60?3:sum>=35?2:1;
     if(!score(q))s.newCount++;
     scores[q.id]={r,d:day()+[0,1,1,3,7,14][r],points:sum};
     s.recent=[...(s.recent||[]),sum].slice(-5);
   }
   const casePoints=Math.round(steps.reduce((sum,x,i)=>sum+(x.c?points(i)*x.weight:0),0));
   const total=Math.round(steps.reduce((n,x,i)=>n+points(i)*x.weight,0)/(examMode?4:1));
   if(examMode)s.ticketScore=total;
   delete s[examMode?'paper':'lesson'];save();
   const wrong=steps.filter((_,i)=>points(i)<1).length;
   const next=queue[queue.findIndex(q=>q.id===run.ids[0])+1];
   const review=results.map(({q,parts,sum})=>`<article><strong>№${q.id} · ${sum} / 100</strong><h3>${esc(q.q)}</h3>
    ${parts.map((p,j)=>'<div class="syResult"><span>'+stageName[j]+'</span><b>'+Number(p.toFixed(1))+' / '+weights[j]+'</b></div>').join('')}
    <details><summary>Tiklangan matn va izohlar</summary>${passage(q,true)}
    ${steps.map((x,i)=>x.q===q?detail(x,i):'').join('')}</details>
    <details><summary>Javob rejasi va kalit iboralar</summary><ol>${q.plan.map(p=>'<li>'+esc(p)+'</li>').join('')}</ol>${q.keywords.map(tag).join(' ')}</details>
    ${model(q)}</article>`).join('');
   show('done',`<div class="syHero"><div><small>${examMode?'IMTIHON BILETI':'DARS NATIJASI'}</small><h2>${total} / 100 ball</h2>
   <p>${steps.length-wrong} / ${steps.length} ta topshiriq birinchi urinishda to‘g‘ri.</p></div></div>
   <p>Keyingi daraja · ${levelName[level()]}</p>
   <div class="syRow">${!examMode&&next?btn('learn:'+queue.indexOf(next),'Keyingi dars →','syGo'):''}${btn('weak','Zaif mavzularim')}${btn('home','Bosh sahifa')}</div>
   ${review}${examMode?'<article><h3>Kazus №'+run.c+' · '+casePoints+' / 100</h3>'+steps.map((x,i)=>x.c?detail(x,i):'').join('')+'</article>':''}`);
 }
 root.onclick=e=>{
   const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
   const [a,k]=b.dataset.do.split(':'),n=Number(k);
   if(a==='home')return home();
   if(a==='all')return catalog(bank);
   if(a==='weak')return catalog(bank.filter(weak));
   if(a==='history')return history();
   if(a==='date')return plan();
   if(a==='setDate'||a==='clearDate'){
     const input=get('input');
     if(a==='setDate'){input.required=true;if(!input.reportValidity())return;s.date=input.valueAsNumber/86400000}
     else delete s.date;
     save();return home();
   }
   if(a==='daily'||a==='resume'){
     const list=daily();queue=list.length?list:sorted().slice(0,10);
     if(a==='resume')queue=[bank[s.lesson.ids[0]-1],...queue.filter(x=>x.id!==s.lesson.ids[0])];
     return startLesson(queue[0].id);
   }
   if(a==='exam')return exam();
   if(a==='quick'){
     examMode=false;run=init(mix(sorted().slice(0,30),Date.now()).slice(0,10).map(x=>x.id),{quick:true});
     prepare();return render();
   }
   if(a==='replace'){delete s.lesson;return startLesson(n)}
   if(a==='learn')return startLesson(queue[n].id);
   if(a==='short'||a==='full'){run.full=s.full=a==='full';checkpoint();return render(true)}
   if(a==='gap'){
     const j=steps.findIndex((x,i)=>x.q===steps[run.i].q&&x.stage===0&&x.j===n);
     if(j>=0&&free(j)){run.i=j;checkpoint();render(true)}
     return;
   }
   if(a==='pick'){
     const i=run.i,x=steps[i],choice=mix(x.options.map((_,n)=>n),run.seed+Math.imul(i+1,987713))[n];
     if(!free(i)||choice===undefined||attempts(i).includes(choice))return;
     run.answers[i]=[...attempts(i),choice];
     if(examMode)return advance();
     checkpoint();return render(true);
   }
   if(a==='next'&&done(run.i))advance();
 };
 function reference(){
   const x=steps[run?.i];
   if(view!=='task'||!x)return 'Sessiya';
   return (x.c?'Kazus №'+x.c.id:'Savol №'+x.q.id)+' · '+stageName[x.stage]+' · '+String((x.j??0)+1)+' · '+String(x.prompt||x.options[0]).slice(0,75);
 }
 return {home,history,reference,back(){if(root.hidden||view==='home')return false;home();return true}};
}


