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
      body:JSON.stringify({...body,subject:'mehnat'}),credentials:'omit',redirect:'error',cache:'no-store'});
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
  let statsEngine=null,statsUI=null,adjustTgBack=null;
  // ORIGINAL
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
    if(document.hidden||dialog.open||statsUI.isOpen())return;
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
    <div class="statsBox">
      <div><b>${summary.tests.answered}/${summary.tests.total}</b>Javob berilgan</div>
      <div><b>${solved}/${caseBank.length}</b>Kazus yechilgan</div>
      <div><b>${summary.tests.unmastered}</b>Xatolar</div>
    </div>
    <button id="openStats" class="stStatsTrigger">${icon('chart')}Bilim statistikasi${icon('right')}</button>
    <button id="openWriting" class="stStatsTrigger">${icon('book')}Avvalgi yozma javoblar${icon('right')}</button>
    <button id="resumeWork" class="primary wide">${resume}${icon('right')}</button>
    <button id="viewResults" class="border wide">Natijalar tarixi</button>
    ${sync.conflict()?'<div class="choiceBox"><p>Qaysi nusxa bilan davom etasiz? Qurilmani tanlasangiz, bulutdagi oldingi natija almashtiriladi.</p><button class="border wide" id="cloudCopy">Bulutdan olish</button><button class="border wide" id="ownCopy">Shu qurilmadagini saqlash</button></div>':''}
    ${login?`<details class="extraProfile"><summary>Profilni tahrirlash</summary>
      <form id="profileForm">
      <p>Barcha maydonlar ixtiyoriy. O‘chirish uchun maydonni bo‘sh qoldirib, saqlang.</p>
      <label>Ism va familiya<input name="name" maxlength="80" autocomplete="name"></label>
      <label>Oliy ta’lim muassasasi<input name="university" maxlength="120"></label>
      <div class="pair"><label>Kurs<input name="course" maxlength="20"></label><label>Guruh<input name="group" maxlength="32"></label></div>
      <button class="primary wide">Saqlash</button><small role="status" id="profileNote"></small>
      </form></details>
      <small class="privacy">Telegram ID, ixtiyoriy profil va o‘quv natijalari fanlar bo‘yicha Cloudflare D1 bazasida saqlanadi. Kalkulyatorga kiritilgan summalar yuborilmaydi.</small>`:
      '<p class="privacy">Natijalarni boshqa qurilmada davom ettirish uchun ilovani Telegram botidagi menyudan oching.</p><a class="wide border botLink" href="https://t.me/nuu_legal_help_bot" target="_blank" rel="noopener noreferrer">Telegram botini ochish</a>'}`);
    function refresh(){
      const name=login?.profile?.name||login?.user.name||'Mehmon';
      el('displayName').textContent=name;el('monogram').textContent=Array.from(name)[0].toUpperCase();
      el('syncText').textContent=sync.status();
    }
    refresh();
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
  sync.activate(state);
  document.body.classList.remove('loading');
  el('loader').hidden=true;
  function attachTelegram(){
    const tg=window.Telegram?.WebApp;
    if(!tg)return;
    tg.ready();tg.expand();
    const back=tg.BackButton;
    if(back&&tg.isVersionAtLeast?.('6.1')){
      const adjust=()=>statsUI.isOpen()||dialog.open||el('quiz').hidden||practice?back.show():back.hide();
      adjustTgBack=adjust;
      back.onClick(()=>{if(dialog.open)dialog.close();else if(statsUI.isOpen())statsUI.close();else if(!sessionApp.back())page('tests');adjust()});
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
  el('loader').textContent='Ilova ochilmadi. Qayta urinish uchun shu yerga bosing.';
  el('loader').onclick=()=>location.reload();
});
