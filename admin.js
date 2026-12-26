const sections={tests:'Testlar',kazus:'Kazuslar',sessionTab:'Sessiya',mistakes:'Xatolarim',play:'O‘yin',calc:'Kalkulyatorlar',other:'Boshqa'};
const reasons={answer:'Javob yoki izoh',wording:'Matndagi xato',technical:'Texnik muammo',other:'Boshqa'};
const statuses={new:'Yangi',checking:'Tekshirilmoqda',fixed:'Tuzatildi',closed:'Yopildi'};
const safeText=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const dateUZ=t=>new Date(t*1000).toLocaleString('uz-UZ',{timeZone:'Asia/Tashkent',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function reportCard(r,edit){
 return `<article class="mgCard"><div class="mgFlex"><b>№${r.id} · ${safeText(sections[r.area])}</b><small>${dateUZ(r.created)}</small></div>
 <small>${safeText(reasons[r.reason])} · ${safeText(r.ref)}</small><p class="mgText">${safeText(r.note)}</p>
 ${edit&&cmsReportKey(r)?'<button data-material="'+cmsReportKey(r)+'">Materialni tahrirlash</button>':''}
 ${edit?`<div class="mgFlex"><select aria-label="Murojaat holati">${Object.entries(statuses).map(([k,v])=>'<option value="'+k+'" '+(r.status===k?'selected':'')+'>'+v+'</option>').join('')}</select><button class="mgAction" data-change="${r.id}" data-rev="${r.revision}">Saqlash</button></div>`:'<strong>'+statuses[r.status]+'</strong>'}</article>`;
}
function management(root,call,mini=false){
 const q=x=>root.querySelector(x),button=(k,label)=>'<button data-page="'+k+'">'+label+'</button>';
 root.classList.add('mg');
 root.innerHTML=`<div class="mgHead"><strong>Mehnat huquqi</strong><small>${mini?'Tezkor boshqaruv':'Boshqaruv paneli'}</small></div>
 <div class="mgTabs">${button('home','Umumiy')+button('cms','Materiallar')+button('reports','Murojaatlar')+button('notice','E’lon')+(mini?button('access','Veb-kirish'):button('exit','Chiqish'))}</div>
 <div class="mgMsg" role="status"></div><div class="mgBody"></div>`;
 let tab='home',filter='all',stack=[],version=0;
 const box=q('.mgBody'),msg=q('.mgMsg');
 function fail(e){
   msg.textContent=e.status===409?'Ma’lumot boshqa oynada yangilandi. Bo‘limni qayta oching.':e.status===401||e.status===403?'Kirish muddati tugadi. Qayta kiring.':'Ulanishda xato. Bo‘limni qayta oching.';
 }
 const tile=(name,value)=>'<div class="mgCard"><small>'+name+'</small><b class="mgBig">'+value+'</b></div>';
 const card=(title,content)=>'<section class="mgCard"><h3>'+title+'</h3>'+content+'</section>';
 const list=(arr,format)=>arr.length?arr.map(x=>'<div class="mgLine">'+format(x)+'</div>').join(''):'<small>Hozircha ma’lumot yo‘q.</small>';
 function dashboard(d){
   const series=Array.from({length:7},(_,i)=>d.day-6+i);
   const peak=Math.max(...d.days.map(r=>r.n),1);
   const chart=series.map(day=>{
     const count=d.days.find(r=>r.day===day)?.n;
     return '<div><b>'+(count??'–')+'</b><i style="height:'+Math.round(86*(count||0)/peak)+'px"></i><small>'+new Date(day*86400000).toISOString().slice(5,10).split('-').reverse().join('.')+'</small></div>';
   }).join('');
   const fraction=x=>'<span>№'+x.n+'</span><b>'+x.wrong+' / '+x.total+' · '+Math.round(x.wrong/x.total*100)+'%</b>';
   return `<div class="mgFlex"><h2>Faollik</h2>${button('home','Yangilash')}</div>
   <div class="mgNumbers">${tile('Jami hisoblar',d.total)+tile('So‘nggi 3 daqiqa',d.online)+tile('Bugun',d.today)+tile('7 kun',d.week)+tile('30 kun',d.month)+tile('Ochiq murojaatlar',d.open)}</div>
   <div class="mgGrid">
   ${card('Kunlik foydalanuvchilar','<div class="mgChart">'+chart+'</div><small>Toshkent vaqti · Chiziqcha ma’lumot yo‘qligini bildiradi.</small>')}
   ${card('Bo‘limlar · 30 kun',list(d.sections,x=>'<span>'+safeText(sections[x.area])+'</span><b>'+x.n+' kishi</b>'))}
   ${card('Qaytganlar · 30 kun','<b class="mgBig">'+(d.month?Math.round(d.returning/d.month*100)+'%':'–')+'</b><p>'+d.returning+' kishi kamida ikki kun kirgan.</p><small>Faollik hisobi panel ishga tushgan kundan boshlanadi. Mehmonlar hisobga kirmaydi.</small>')}
   ${card('Eng faol talabalar · 30 kun',(d.top.length||!d.pendingNames?list(d.top,x=>'<span dir="auto">'+safeText(x.name)+'</span><b>'+x.days+' kun</b>'):'')+(d.pendingNames?'<small>'+d.pendingNames+' ta hisobning Telegram ismi ilovaga keyingi kirishda yangilanadi.</small>':''))}
   ${card('Testlar · eng ko‘p xato','<small>Birinchi javobdagi xatolar / javob berganlar</small>'+list(d.tests,fraction))}
   ${card('Kazuslar · xato ulushi','<small>Saqlangan kazus testlaridagi xatolar / javoblar</small>'+list(d.cases,fraction))}
   </div>`;
 }
 let leave;
 async function open(key,target){
   if(leave&&!leave())return;
   leave=null;
   const v=++version;tab=key;msg.textContent='';box.innerHTML='<p>Yuklanmoqda…</p>';
   root.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===key)));
   try{
     if(key==='cms'){
       box.innerHTML='<div class="cms"></div>';
       const guard=await cmsEditor(box.firstChild,call,target);
       if(v===version)leave=guard;
       return;
     }
     if(key==='exit'){await call('logout');location.reload();return}
     if(key==='access'){
       box.innerHTML=card('Veb-panelga kirish','<p>Brauzerda <a target="_blank" rel="noopener noreferrer" href="/admin.html">'+safeText(location.origin)+'/admin.html</a> manzilini oching. Kodni faqat o‘zingiz ochgan panelga kiriting.</p><button class="mgAction" data-code>Kod yaratish</button><div id="mgSecret"></div>');
       return;
     }
     if(key==='reports'){
       const data=await call('reports',{status:filter,before:stack.at(-1)});
       if(v!==version)return;
       box.innerHTML='<div class="mgFlex"><h2>Murojaatlar</h2><select aria-label="Holat bo‘yicha filtr" id="mgFilter">'+Object.entries({all:'Barchasi',...statuses}).map(([k,t])=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
        (data.items.map(r=>reportCard(r,true)).join('')||'<p>Bu holatdagi murojaatlar yo‘q.</p>')+
        (stack.length?'<button data-prev>Avvalgi</button>':'')+(data.more?'<button data-next="'+data.items.at(-1).id+'">Keyingi</button>':'');
       return;
     }
     const d=await call('overview');if(v!==version)return;
     box.innerHTML=key==='home'?dashboard(d):card('Ilovadagi e’lon',`<p>E’lon Telegram orqali kirganlarga ilova ichida ko‘rinadi. Chatga xabar yuborilmaydi.</p><textarea aria-label="E’lon" maxlength="600" rows="5">${safeText(d.notice?.message)}</textarea>
     <div class="mgFlex"><button class="mgAction" data-publish="${d.notice?.revision||0}">E’lon qilish</button>${d.notice?.message?'<button data-clear="'+d.notice.revision+'">Olib tashlash</button>':''}</div>`);
   }catch(e){if(v===version){box.innerHTML='';fail(e)}}
 }
 root.onchange=e=>{if(e.target.id==='mgFilter'){filter=e.target.value;stack=[];open('reports')}};
 root.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return;
   const d=b.dataset;if(d.material)return open('cms',d.material);
   if(b.closest('.cms'))return;
   if(d.page){stack=[];return open(d.page)}
   if(d.next){stack.push(+d.next);return open('reports')}
   if('prev' in d){stack.pop();return open('reports')}
   const v=version;b.disabled=true;
   try{
     if('code' in d){
       const {code}=await call('code');if(v!==version)return;
       const area=q('#mgSecret');area.innerHTML='<p>Kod 2 daqiqa amal qiladi. Hech kimga bermang.</p><input readonly aria-label="Bir martalik kod"><button data-copy>Nusxalash</button>';
       area.querySelector('input').value=code;setTimeout(()=>area.replaceChildren(),120000);return;
     }
     if('copy' in d){const input=q('#mgSecret input');input.select();try{await navigator.clipboard.writeText(input.value);b.textContent='Nusxalandi'}catch{b.textContent='Belgilangan kodni nusxalang'}return}
     if(d.change)await call('change',{number:+d.change,revision:+d.rev,status:b.parentElement.querySelector('select').value});
     else if(d.publish||d.clear){
       const message=d.clear?'':q('textarea').value.trim();
       if(!message&&!d.clear){msg.textContent='E’lon matnini kiriting.';return}
       if(!confirm(message?'E’lon barcha foydalanuvchilarga ko‘rsatilsinmi?':'E’lon olib tashlansinmi?'))return;
       await call('notice',{message,revision:+(d.publish||d.clear)});
     }else return;
     if(v===version){await open(tab);if(!msg.textContent)msg.textContent='Saqlandi.'}
   }catch(err){fail(err)}finally{b.disabled=false}
 };
 open('home');
}
if(document.getElementById('adminSite')){
 const site=document.getElementById('adminSite');
 let key='';
 async function send(path,body={}){
   const r=await fetch('/api/admin/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({subject:'mehnat',...body}),cache:'no-store',redirect:'error'});
   if(!r.ok)throw Object.assign(new Error(),{status:r.status});
   return r.json();
 }
 site.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const input=site.querySelector('input'),b=site.querySelector('button');
   b.disabled=true;
   try{const data=await send('exchange',{code:input.value.trim()});key=data.token;input.value='';management(site,send)}
   catch{site.querySelector('[role=status]').textContent='Kirish tasdiqlanmadi. Yangi kod olib qayta urining.'}
   finally{b.disabled=false}
 };
}
