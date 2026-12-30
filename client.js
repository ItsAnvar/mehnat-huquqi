// Ilova ochilganda foydalanuvchi ma’lumotlarini faqat tekshirilgan javobdan olamiz.
const guestKey='mh.uz.v1';
const local={
  read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}},
  put(key,value){try{localStorage.setItem(key, JSON.stringify(value));return true}catch{return false}},
  remove(key){try{localStorage.removeItem(key)}catch{}}
};
const api=async (action,body,token)=>{
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000);
  try{
    const res=await fetch('/api/'+action,{method:'POST',headers,signal:ctrl.signal,
      body:JSON.stringify({subject:'mehnat',...body}),credentials:'omit',redirect:'error',cache:'no-store'});
    const result=await res.json();
    if(!res.ok) throw Object.assign(new Error('So‘rov bajarilmadi'),{status:res.status,result});
    return result;
  }finally{clearTimeout(timer)}
};

function telegram(){
  const p=new URLSearchParams(location.hash.slice(1));
  if(!p.has('tgWebAppData')&&!window.Telegram?.WebApp&&!p.has('tgWebAppVersion'))return null;
  if(!window.Telegram?.WebApp){
    const script=document.createElement('script');
    script.src='https://telegram.org/js/telegram-web-app.js';
    script.onload=()=>{window.Telegram?.WebApp?.ready();window.dispatchEvent(new Event('telegramReady'))};
    document.head.append(script);
  }
  return p.get('tgWebAppData')||window.Telegram?.WebApp?.initData||'';
}

function hasWork(v){
  return !!(Object.keys(v?.study?.scores||{}).length||v?.study?.lesson||v?.study?.paper||v?.study?.date||v?.log?.length||v?.missed?.length||v?.termBest||
    Object.values(v?.sessions||{}).some(x=>Object.keys(x.picks||{}).length||x.done)||
    Object.values(v?.kazuslarV2?.work||v?.kazuslarV1?.work||{}).some(x=>x?.found?.length||x?.wrong?.length||x?.done));
}
function pickCopy(title,note,a,b){
  const d=document.querySelector('dialog');
  el('dt').textContent=title;
  el('body').innerHTML='<p></p><div class="actions"><button class="border" id="stay"></button><button class="primary" id="use"></button></div>';
  el('body').querySelector('p').textContent=note;
  el('stay').textContent=a;el('use').textContent=b;
  d.showModal();
  return new Promise(resolve=>{
    d.onclose=()=>{d.onclose=null;resolve(d.returnValue==='yes')};
    d.returnValue='';el('stay').onclick=()=>d.close('');el('use').onclick=()=>d.close('yes');
  });
}
async function account(){
  const raw=telegram(),guest=local.read(guestKey)||{};
  if(raw===null)return {initial:guest};
  let login;
  try{
    if(!raw)throw new Error();
    login=await api('login',{initData:raw});
    if(!login?.user?.id||!login.token)throw new Error();
  }catch{
    return {initial:guest,failed:true};
  }
  const key='huquq.mehnat.'+login.user.id;
  let initial=login.data||{},pending=local.read(key+'.pending'),dirty=false;
  if(pending?.data){
    if(pending.revision===login.revision||await pickCopy('Ikki xil natija topildi',
      'Qurilmada yuborilmagan mashq bor. Tanlagan nusxangiz bilan davom etasiz. Ikkinchi nusxa shu qurilmada zaxiralanadi.',
      'Bulutdan olish','Qurilmadan olish')){
      if(login.data)local.put(key+'.backup',login.data);
      initial=pending.data;dirty=true;
    }else{
      if(local.put(key+'.backup',pending.data))local.remove(key+'.pending');
    }
  }else if(!login.revision&&hasWork(guest)&&!local.read(key+'.asked')){
    const ok=await pickCopy('Oldingi natijalar',
      'Bu qurilmadagi mehmon natijalari siznikimi? Rozilik bersangiz, ular Telegram hisobingizga bog‘lanadi. Asl nusxa saqlanadi.',
      'Ko‘chirmaslik','Ko‘chirish');
    if(ok){initial=guest;dirty=true}
    local.put(key+'.asked',true);
  }
  if(initial.dark===undefined)initial.dark=window.Telegram?.WebApp?.colorScheme==='dark'||matchMedia('(prefers-color-scheme:dark)').matches;
  return {initial,login,key,dirty};
}

function startSync(ctx){
  const {login,key}=ctx;
  let revision=login?.revision, busy=false,timer, conflict,active=false,latest='',sent='',delay=2000;
  const button=el('profileBtn');
  let status=ctx.failed?'Kirish tasdiqlanmadi. Natijalar mehmon sifatida saqlanadi.':login?'Bulutga ulangan':'Faqat shu qurilmada';
  function notify(text,warn=false){
    status=text;button.title='Shaxsiy kabinet · '+text;
    button.dataset.status=warn?'warn':login?'ok':'guest';
    if(el('syncText'))el('syncText').textContent=status;
    el('syncAlert').hidden=!warn;el('syncAlert').textContent=warn?text:'';
  }
  notify(status,ctx.failed);
  function schedule(ms){
    clearTimeout(timer);
    if(login&&!conflict&&latest!==sent)timer=setTimeout(flush,ms);
  }
  async function flush(){
    if(!active||busy||!login||conflict||latest===sent)return;
    busy=true;
    const snapshot=latest;
    notify('Saqlanmoqda…');
    try{
      const r=await api('progress',{revision,data:JSON.parse(snapshot)},login.token);
      if(!Number.isSafeInteger(r.revision))throw new Error();
      revision=r.revision; sent=snapshot;delay=2000;
      if(latest===sent){
        local.remove(key+'.pending');notify('Bulutda saqlandi');
      }else{
        local.put(key+'.pending',{revision,data:JSON.parse(latest)});schedule(200);
      }
    }catch(e){
      if(e.status===409){
        conflict=e.result;
        notify('Boshqa qurilmada natija yangilandi. Profilni ochib nusxani tanlang.',true);
      }else if(e.status===401){
        notify('Kirish muddati tugadi. Mini ilovani qayta oching.',true);
      }else if([400,413].includes(e.status)){
        notify('Natijani bazaga saqlab bo‘lmadi. Profilni tekshiring.',true);
      }else{
        notify('Ulanish uzildi. Qayta urinib ko‘ramiz.',true);
        schedule(delay);delay=Math.min(delay*2,60000);
      }
    }finally{busy=false}
  }
  function save(data){
    if(!login){
      if(!local.put(guestKey,data))notify('Qurilmada saqlashga joy yetmadi.',true);
      return;
    }
    if(!active)return;
    const next=JSON.stringify(data);
    if(next===latest)return;
    latest=next;
    if(!local.put(key+'.pending',{revision,data}))notify('Qurilmaga zaxiralash imkoni bo‘lmadi.',true);
    if(!conflict)schedule(550);
  }
  window.addEventListener('online',flush);
  return {save,activate(data){
    active=true;
    if(login){
      if(ctx.dirty){save(data);flush()}
      else latest=sent=JSON.stringify(data);
    }
  },status:()=>status,conflict:()=>conflict,flush,
  resolve(useHere){
    if(useHere){revision=conflict.revision;conflict=null;local.put(key+'.pending',{revision,data:JSON.parse(latest)});flush()}
    else if(local.put(key+'.backup',JSON.parse(latest))){
      active=false;local.remove(key+'.pending');location.reload();
    }else notify('Nusxani zaxiralash uchun joy yetmadi.',true);
  }};
}

// STATS_MODULES

async function run(){
  const ctx=await account(),sync=startSync(ctx);
  const state=ctx.initial;
  await loadPublished(state);
  let statsEngine=null,statsUI=null,adjustTgBack=null;
  let platform,motion;
  let homeScroll=0;
  function showArea(area){
    const home=area==='home';
    if(area==='games'&&!el('lexHome').hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      document.querySelector('main.wrap')?.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
    }
    el('lexHome').hidden=!home;
    document.body.classList.toggle('lxHome',home);
    document.body.classList.toggle('lxGames',area==='games');
    if(home)platform?.paint();
    adjustTgBack?.();
  }
  function homePage(){
    const returning=el('lexHome').hidden&&!document.body.classList.contains('lxGames');
    persistActivity();
    function restore(){
      showArea('home');
      window.scrollTo({top:returning?homeScroll:0,behavior:'instant'});
      if(returning)workCard.focus({preventScroll:true});
    }
    if(returning)motion.course(workCard,true,restore);
    else restore();
  }
  el('lexBack').onclick=homePage;
  el('lexGames').onclick=()=>page('play');
  const workCard=document.querySelector('[data-subject=mehnat]');
  workCard.onclick=()=>{
    homeScroll=window.scrollY;
    motion.course(workCard,false,()=>{
      if(!el('game').hidden)page('tests');else showArea('mehnat');
      window.scrollTo({top:0,behavior:'instant'});
    });
  };
  // ORIGINAL

  let hdFrame=null;
  const hdKey='lexora.durak.'+ctx.login?.user.id;
  function openTable(resume=false,mode="open",code=""){
    const solo=mode==='solo';
    if(!ctx.login&&!solo)return popup('Huquqiy Durak','<p>Onlayn o‘yin uchun Telegram bot menyusidan ilovani oching. Bot bilan shu yerda o‘ynashingiz mumkin.</p><a href="https://t.me/nuu_legal_help_bot" target="_blank" rel="noopener">Telegramda ochish</a>');
    if(hdFrame)return;
    hdFrame=document.createElement('iframe');
    hdFrame.id='hdFrame';hdFrame.title='Huquqiy Durak';
    const params=new URLSearchParams({mode:resume?'resume':mode,size:el('hdSize').value,code});
    if(solo){
      params.set('level',el('hdLevel').value);
      params.set('slot',resume?code:crypto.randomUUID());
      params.set('mode','solo');
      params.delete('code');
    }
    hdFrame.src='/durak.html#'+params;
    document.body.append(hdFrame);
    try{sessionStorage.setItem(hdKey,solo?'solo:'+params.get('slot'):'1')}catch{}
    adjustTgBack?.();
  }
  el('hdSize').onchange=()=>el('hdOpponents').textContent=(Number(el('hdSize').value)-1)+' ta bot';
  el('hdSolo').onclick=()=>openTable(false,'solo');
  el('hdStart').onclick=()=>openTable();
  el('hdInvite').onclick=()=>openTable(false,'private');
  el('hdJoin').onsubmit=e=>{
    e.preventDefault();
    const code=el('hdCode').value.trim().toUpperCase();
    if(!/^[A-F0-9]{12}$/.test(code))return popup('Taklif kodi','12 belgili kodni tekshiring.');
    openTable(false,'join',code);
  };
  window.addEventListener('message',async event=>{
    const frame=hdFrame;
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    const {type,id,body}=event.data||{};
    if(type==='hd-identity'){
      const user=ctx.login?.user;
      frame.contentWindow.postMessage({type:'hd-identity',photo:user?.photo||'',name:user?.name||'Siz'},location.origin);
      return;
    }
    if(type==='hd-share'&&/^[A-F0-9]{12}$/.test(body?.code)){
      const url='https://t.me/nuu_legal_help_bot?startapp=hd_'+body.code;
      const share='https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent('Huquqiy Durak o‘ynaymiz! Havola ochilmasa, bot menyusida O‘yin → Kod bilan kirish. Kod '+body.code);
      const tg=window.Telegram?.WebApp;
      if(tg?.openTelegramLink)tg.openTelegramLink(share);else window.open(share,'_blank','noopener');
      return;
    }
    if(type==='hd-close'){
      frame.remove();hdFrame=null;
      const solo=new URL(frame.src).hash.startsWith('#mode=solo');
      try{sessionStorage.removeItem(hdKey)}catch{}
      adjustTgBack?.();el(solo?'hdSolo':'hdStart').focus();return
    }
    if(type!=='hd-request'||!Number.isInteger(id)||!ctx.login)return;
    const result={type:'hd-result',id};
    try{result.value=await api('durak',body,ctx.login.token)}
    catch(e){result.error=e.status||503}
    if(hdFrame===frame)frame.contentWindow.postMessage(result,location.origin);
  });
  {
    const param=ctx.login?(new URLSearchParams(telegram()).get('start_param')||new URLSearchParams(location.search).get('tgWebAppStartParam')||''):'';
    try{
      const saved=sessionStorage.getItem(hdKey);
      if(saved?.startsWith('solo:')&&sessionStorage.getItem('hd.'+saved.slice(5))){page('play');openTable(true,'solo',saved.slice(5))}
      else if(ctx.login&&saved==='1'){page('play');openTable(true)}
      else if(/^hd_[A-F0-9]{12}$/.test(param)&&sessionStorage.getItem(hdKey+'.invite')!==param){
        sessionStorage.setItem(hdKey+'.invite',param);page('play');el('hdCode').value=param.slice(3);openTable(false,'join',param.slice(3));
      }
    }catch{}
  }

  statsEngine=createStatsEngine({subject:'mehnat',topics,questions,caseBank,terms});
  statsUI=createStatsUI({
    engine:statsEngine,
    getState:()=>state,
    icon,
    actions:{
      formatDuration,
      openTopic(i){state.cases=false;page('tests');select(i)},
      openCase(id){state.kazuslarV2??={id,work:{}};state.kazuslarV2.id=id;page('kazus');caseLab.open(id)},
      openMistakes(){page('mistakes')},
      openGame(){page('play')},
      onToggle(){adjustTgBack?.()}
    }
  });
  const sessionApp=createSession({root:el('sessionView'),ctx,state,save,caseBank,writing:createWriting({ctx,api,local})});
  let activeTick=0;
  setInterval(()=>{
    if(!el("lexHome").hidden||hdFrame||document.hidden||dialog.open||statsUI.isOpen())return;
    let kind='';
    if(!el('quiz').hidden&&!s?.done)kind='test';
    else if(!el('caseLab').hidden)kind='case';
    else if(!el('game').hidden)kind='game';
    if(!kind)return;
    statsEngine.recordActiveSecond(state,kind,1);
    activeTick++;
    if(!ctx.login&&activeTick%15===0)save();
  },1000);
  function persistActivity(){
    if(activeTick>0){save();activeTick=0}
    sync.flush();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persistActivity()});
  window.addEventListener('pagehide',persistActivity);
  function profile(){
    const login=ctx.login,work=state.kazuslarV2?.work||{};
    const solved=Object.values(work).filter(w=>w.done).length;
    const summary=statsEngine.compute(state);
    const current=state.kazuslarV2?.id,step=work[current];
    const inCase=step&&!step.done;
    const resume=inCase?current+'-kazus · '+(step.step===1?'Ildizlarni topish':(step.index+1)+'-ildiz · '+(step.phase?step.phase+'-test':'Ta’rif')):'Testlarga o‘tish';
    popup('Shaxsiy kabinet',`
    <div class="identity"><span id="monogram"></span><div><strong id="displayName"></strong><small id="syncText"></small></div></div>
    <strong>Mehnat huquqi</strong><div class="statsBox">
      <div><b>${summary.tests.answered}/${summary.tests.total}</b>Javob berilgan</div>
      <div><b>${solved}/${caseBank.length}</b>Kazus yechilgan</div>
      <div><b>${summary.tests.unmastered}</b>Xatolar</div>
    </div>
    <button id="openStats" class="stStatsTrigger">${icon('chart')}Bilim statistikasi${icon('right')}</button>
    ${login?.admin?'<button id="mgOpen" class="stStatsTrigger">Boshqaruv →</button>':''}
    <button id="mgReport" class="stStatsTrigger">Xatolik haqida xabar berish</button>
    <button id="openWriting" class="stStatsTrigger">${icon('book')}Avvalgi yozma javoblar${icon('right')}</button>
    <button id="resumeWork" class="primary wide">${resume}${icon('right')}</button>
    <button id="viewResults" class="border wide">Natijalar tarixi</button>
    ${sync.conflict()?'<div class="choiceBox"><p>Qaysi nusxa bilan davom etasiz? Qurilmani tanlasangiz, bulutdagi oldingi natija almashtiriladi.</p><button class="border wide" id="cloudCopy">Bulutdan olish</button><button class="border wide" id="ownCopy">Shu qurilmadagini saqlash</button></div>':''}
    ${login?`<details class="extraProfile"><summary>Profilni tahrirlash</summary>
      <form id="profileForm">
      <p>Barcha maydonlar ixtiyoriy. O‘chirish uchun maydonni bo‘sh qoldirib, saqlang.</p>
      <label>Oliy ta’lim muassasasi<input name="university" maxlength="120"></label>
      <div class="pair"><label>Kurs<input name="course" maxlength="20"></label><label>Guruh<input name="group" maxlength="32"></label></div>
      <button class="primary wide">Saqlash</button><small role="status" id="profileNote"></small>
      </form></details>
      <small class="privacy">Telegram ID, Telegram’dagi ism va familiya, ixtiyoriy profil, natijalar va murojaatlar Cloudflare D1 bazasida saqlanadi. Faollik ro‘yxatida administrator Telegram’dagi ism va familiyangizni ko‘radi. Bo‘lim nomi va kirish vaqti 90 kungacha qayd etiladi. Kalkulyatordagi summalar yuborilmaydi.</small>`:
      '<p class="privacy">Natijalarni boshqa qurilmada davom ettirish uchun ilovani Telegram botidagi menyudan oching.</p><a class="wide border botLink" href="https://t.me/nuu_legal_help_bot" target="_blank" rel="noopener noreferrer">Telegram botini ochish</a>'}`);
    function refresh(){
      const name=login?.user.name||(login?'Talaba':'Mehmon');
      el('displayName').textContent=name;el('monogram').textContent=Array.from(name)[0].toUpperCase();
      el('syncText').textContent=sync.status();
    }
    refresh();
    el('mgReport').onclick=report;
    if(login?.admin)el('mgOpen').onclick=()=>{
      dialog.close();popup('Boshqaruv','<div id="mgPanel"></div>');
      management(el('mgPanel'),(name,data)=>api('admin/'+name,data||{},login.token),true);
    };
    el('openStats').onclick=()=>{dialog.close();statsUI.open('overview')};
    el('openWriting').onclick=()=>{dialog.close();page('sessionTab');sessionApp.history()};
    el('resumeWork').onclick=()=>{dialog.close();page(inCase?'kazus':'tests')};
    el('viewResults').onclick=()=>{dialog.close();el('historyBtn').click()};
    if(el('cloudCopy')){
      el('cloudCopy').onclick=()=>sync.resolve(false);
      el('ownCopy').onclick=()=>{dialog.close();confirmAction('Natijani almashtirasizmi?','Bulutdagi nusxa o‘rniga shu qurilmadagi natijalar yoziladi.','Almashtirish',()=>sync.resolve(true))};
    }
    const form=el('profileForm');
    if(!form)return;
    for(const field of form.querySelectorAll('input'))field.value=login.profile[field.name]||'';
    form.onsubmit=async e=>{
      e.preventDefault();
      const submit=form.querySelector('button'),note=form.querySelector('small');submit.disabled=true;
      try{
        const r=await api('profile',{revision:login.profileRev,profile:Object.fromEntries(new FormData(form))},login.token);
        login.profile=r.profile;login.profileRev=r.revision;
        if(form.isConnected){refresh();note.textContent='Profil saqlandi.'}
      }catch(e){
        note.textContent=e.status===409?'Profil boshqa qurilmada o‘zgardi. Ilovani qayta oching.':'Saqlanmadi. Ilovani qayta ochib ko‘ring.';
      }finally{submit.disabled=false}
    };
  }
  el('profileBtn').onclick=profile;
  el('syncAlert').onclick=profile;
  function currentArea(){
    if(!el('lexHome').hidden)return 'other';
    return Object.keys(pages).find(k=>!el(pages[k]).hidden)||'other';
  }
  function contextRef(area){
    if(area==='other')return el('lexFrame')?.title||'Bosh sahifa';
    if(area==='sessionTab')return sessionApp.reference();
    if(area==='tests'){
      const i=s?.ids?.[s.pos];return questions[i]?'Test №'+(i+1)+' · '+questions[i].q.slice(0,110):'Testlar';
    }
    if(area==='kazus'){
      const id=state.kazuslarV2?.id,w=state.kazuslarV2?.work?.[id];
      return id?'Kazus №'+id+(w?' · Ildiz '+((w.index||0)+1)+' · Bosqich '+(w.phase||0):''):'Kazuslar';
    }
    return sections[area]||'Boshqa';
  }
  function report(){
    const area=currentArea(),ref=contextRef(area).replace(/[\x00-\x1f]/g,' ').slice(0,160),login=ctx.login;
    dialog.close();
    if(!login){
      popup('Xatolik haqida xabar',`<p>${safeText(ref)}</p><p>Xabar yuborish va uning holatini kuzatish uchun ilovani Telegram botidagi menyudan oching.</p><a class="wide border botLink" href="https://t.me/nuu_legal_help_bot" target="_blank" rel="noopener noreferrer">Telegram botini ochish</a>`);return;
    }
    popup('Xatolik haqida xabar',`<div class="mg"><form id="feedbackForm">
      <p><strong>${safeText(ref)}</strong></p>
      <label>Xato turi <select name="reason">${Object.entries(reasons).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')}</select></label>
      <label><p>Qayerda qanday xatoni ko‘rdingiz?</p><textarea name="note" required minlength="4" maxlength="1200" rows="4" placeholder="Masalan, izohdagi muddat javobga mos kelmaydi."></textarea></label>
      <small>Bo‘lim, yuqoridagi topshiriq va izohingiz yuboriladi. Shaxsiy ma’lumot kiritmang.</small>
      <p role="status"></p><button class="mgAction">Yuborish</button></form>
      <hr><button id="myReports">Murojaatlarim</button><div id="reportList"></div></div>`);
    const form=el('feedbackForm'),msg=form.querySelector('[role=status]'),list=el('reportList');
    form.onsubmit=async e=>{
      e.preventDefault();const send=form.querySelector('button');send.disabled=true;
      try{
        const res=await api('report',{area,ref,...Object.fromEntries(new FormData(form))},login.token);
        form.textContent='№'+res.number+' murojaat qabul qilindi. Uning holatini «Murojaatlarim» orqali ko‘rishingiz mumkin.';
      }catch(err){
        msg.textContent=err.status===429?'Takroriy xabar yoki soatlik limit. Birozdan so‘ng qayta urinib ko‘ring.':err.status===400?'Kamida 4 ta belgi yozing.':'Yuborilmadi. Ulanishni tekshirib qayta urinib ko‘ring.';send.disabled=false;
      }
    };
    el('myReports').onclick=async()=>{
      list.textContent='Yuklanmoqda…';
      try{const {items}=await api('myreports',{},login.token);list.innerHTML=items.map(r=>reportCard(r,false)).join('')||'<p>Murojaatlar yo‘q.</p>'}
      catch{list.textContent='Murojaatlar yuklanmadi.'}
    };
  }
  motion=createHomeMotion(el('lexHome'),el('theme'));
  platform=createLexora({ctx,api,local,el,popup,icon,motion,summary:()=>({
    tests:statsEngine.compute(state).tests,cases:caseBank.length,termBest:state.termBest||0,
    solved:Object.values(state.kazuslarV2?.work||{}).filter(w=>w.done).length
  }),openStats:()=>statsUI.open('overview'),adjust:()=>adjustTgBack?.()});
  const libraryUI=createLibrary({ctx,local,api,adjust:()=>adjustTgBack?.()});
  window.LexoraLibrary=libraryUI;
  el('lexLibrary').onclick=()=>libraryUI.open();
  // LIBRARY_LINKS
  if(!hdFrame)showArea('home');
  el('reportLink').onclick=report;
  if(ctx.login?.features===3){
    let last='',sent=0,active=Date.now();
    async function visit(){
      if(document.hidden||Date.now()-active>180000)return;
      const area=currentArea();if(last===area&&Date.now()-sent<60000)return;
      last=area;sent=Date.now();
      try{
        const {notice}=await api('visit',{area},ctx.login.token);
        const bar=el('noticeBar');bar.hidden=!notice?.message;bar.textContent=notice?.message||'';
      }catch{}
    }
    for(const event of ['click','keydown','scroll'])document.addEventListener(event,()=>{active=Date.now()},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){active=Date.now();visit()}});
    document.addEventListener('click',()=>queueMicrotask(visit));
    setInterval(visit,65000);visit();
  }

  sync.activate(state);
  document.body.classList.remove('loading');
  el('loader').hidden=true;
  motion.intro();
  function attachTelegram(){
    const tg=window.Telegram?.WebApp;
    if(!tg)return;
    tg.ready();tg.expand();
    const back=tg.BackButton;
    if(back&&tg.isVersionAtLeast?.('6.1')){
      const adjust=()=>libraryUI.isOpen()||hdFrame||statsUI.isOpen()||dialog.open||el('lexFrame')||el('lexHome').hidden?back.show():back.hide();
      adjustTgBack=adjust;
      back.onClick(()=>{if(libraryUI.isOpen())return libraryUI.back();if(hdFrame)return hdFrame.contentWindow.postMessage({type:'hd-back'},location.origin);if(dialog.open)dialog.close();else if(statsUI.isOpen())statsUI.close();else if(!platform.back()&&el('lexHome').hidden&&!sessionApp.back())homePage();adjust()});
      document.addEventListener('click',()=>queueMicrotask(adjust));
      dialog.addEventListener('close',adjust);adjust();
    }
    tg.onEvent?.('themeChanged',()=>{state.dark=tg.colorScheme==='dark';scheme();save()});
  }
  if(window.Telegram?.WebApp)attachTelegram();
  else window.addEventListener('telegramReady',attachTelegram,{once:true});
}
run().catch(()=>{
  el('loader').hidden=false;
  el('loader').removeAttribute('aria-label');
  const retry=document.createElement('button');
  retry.textContent='Ilova ochilmadi. Qayta urinish uchun shu yerga bosing.';
  retry.onclick=()=>location.reload();
  el('loader').replaceChildren(retry);
});
