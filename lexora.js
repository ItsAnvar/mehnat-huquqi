// Lexora uses the existing login. The original mehnat snapshot stays in its own store.
function createLexora({ctx,api,local,el,popup,summary,icon,openStats,adjust}){
  const user=ctx.login,subject='notariat';
  const key=user?'lexora.notariat.'+user.user.id:'yuridik_platforma_v1';
  const cache=local.read(key+'.pending');
  let frame=null,loading=null,ready=!user,busy=false,conflict=null,timer,error='',dirty=false;
  let revision=0,data=user?null:local.read(key);
  function post(type,extra={}){
    frame?.contentWindow?.postMessage({type,...extra},location.origin);
  }
  function status(text){
    el('lexStatus').textContent=text;
    post('notary-status',{text});
  }
  function totals(){
    const p=data?.subjects?.notariat;
    return (p?.audit?.foundErrors?.length||0)+['tests','simulator','competency','deadlines','algorithm'].reduce((n,k)=>n+(p?.[k]?.completed?.length||0),0)+(p?.blitz?.plays>0?1:0);
  }
  function bar(id,n,total,label){
    const percent=total?Math.round(n/total*100):0;
    el(id).textContent=n===null?(error||'Natijalar yuklanmoqda…'):n+' / '+total+' '+label;
    el(id+'Pct').textContent=n===null?'':percent+'%';
    el(id+'Bar').style.width=percent+'%';
  }
  function paint(){
    const m=summary();
    bar('lexWork',m.tests.answered,m.tests.total,'ta test ishlandi');
    bar('lexNote',ready?totals():null,85,'ta mashq bajarildi');
  }
  function close(){
    frame?.remove();frame=null;paint();adjust();
    document.querySelector('[data-subject=notariat]').focus({preventScroll:true});
  }
  function promptConflict(){
    if(!conflict||document.querySelector('dialog[open]'))return;
    popup('Notariat natijalari','<p>Boshqa qurilmada ham mashq bajarilgan. Qaysi natija saqlansin? Ikkinchi nusxa shu qurilmada zaxiralanadi.</p><button class="border wide" id="lxCloud">Bulutdagi natija</button><button class="primary wide" id="lxMine">Shu qurilmadagi natija</button>');
    function resolve(mine){
      if(!local.put(key+'.backup',mine?conflict.data:data))return status('Zaxira uchun joy yetmadi.');
      revision=conflict.revision;
      if(!mine){data=conflict.data;dirty=false;local.remove(key+'.pending');close()}
      conflict=null;el('closeBtn').click();
      if(mine){local.put(key+'.pending',{revision,data});flush()}else status('');
    }
    el('lxCloud').onclick=()=>resolve(false);el('lxMine').onclick=()=>resolve(true);
  }
  async function flush(){
    if(!user||!ready||!dirty||busy||conflict)return;
    const sent=data;busy=true;clearTimeout(timer);
    status('Notariat · Saqlanmoqda…');
    try{
      const result=await api('progress',{subject,revision,data:sent},user.token);
      if(!Number.isSafeInteger(result.revision))throw Error();
      revision=result.revision;
      if(sent===data){
        dirty=false;local.remove(key+'.pending');status('Notariat · Bulutda saqlandi');
      }else{
        local.put(key+'.pending',{revision,data});timer=setTimeout(flush,100);
      }
    }catch(e){
      if(e.status===409){
        conflict=e.result;status('Notariat · Natijalarni solishtirish kerak.');promptConflict();
      }else if(e.status===401)status('Saqlash uchun Telegram ilovasini qayta oching.');
      else if(e.status===400||e.status===413)status('Notariat natijasi serverga saqlanmadi.');
      else{status('Notariat · Ulanish tiklangach qayta urinib ko‘ramiz.');timer=setTimeout(flush,8000)}
    }finally{busy=false}
  }
  function load(){
    if(ready)return Promise.resolve();
    if(loading)return loading;
    loading=api('subject',{subject},user.token).then(row=>{
      if(!Number.isSafeInteger(row.revision)||!('data' in row))throw Error();
      data=row.data;revision=row.revision;ready=true;error='';
      if(cache?.data){
        data=cache.data;dirty=true;
        if(cache.revision===revision)flush();
        else if(JSON.stringify(data)===JSON.stringify(row.data)){dirty=false;local.remove(key+'.pending')}
        else {conflict=row;status('Notariat · Natijalarni solishtirish uchun fanni oching.')}
      }
    }).catch(()=>{error='Natija yuklanmadi'}).finally(()=>{loading=null;paint()});
    return loading;
  }
  async function open(){
    if(frame)return;
    await load();
    if(frame||el('lexHome').hidden)return;
    if(!ready){status('Notariat natijalari ochilmadi. Ulanishni tekshirib, fanni qayta tanlang.');return}
    if(conflict)return promptConflict();
    frame=document.createElement('iframe');
    frame.id='lexFrame';frame.title='Lexora · Notariat';frame.src='/notariat.html';
    document.body.appendChild(frame);adjust();
  }
  function results(){
    const m=summary();
    const line=(label,n)=>'<p>'+label+'<b>'+n+'</b></p>';
    popup('Umumiy natijalar','<div class="lxTotals"><strong>Mehnat huquqi</strong>'+
      line('Ishlangan testlar',m.tests.answered+' / '+m.tests.total)+line('Yechilgan kazuslar',m.solved+' / '+m.cases)+line('Takrorlash uchun',m.tests.unmastered)+line('Atamalar rekordi',m.termBest+' / 100')+
      '</div><div class="lxTotals"><strong>Notariat</strong>'+
      (ready?line('Bajarilgan mashqlar',totals()+' / 85')+line('O‘zlashtirilgan testlar',(data?.subjects?.notariat?.tests?.completed?.length||0)+' / 45')+line('Tajriba ballari',Number(data?.xp)||0)+line('Xatolar',data?.mistakes?.length||0)+line('Eng yaxshi blits',Number(data?.subjects?.notariat?.blitz?.bestScore)||0)+'<small>Blitsdagi 18 savol bitta mashq hisoblanadi.</small>':'<p>'+(error||'Natijalar yuklanmoqda…')+'</p>')+
      '</div><button class="border wide" id="lxDetailed">Mehnat huquqi statistikasi</button>');
    el('lxDetailed').onclick=()=>{el('closeBtn').click();if(frame)close();openStats()};
    if(!ready&&!error)load().then(()=>{if(el('lxDetailed')&&el('dt').closest('dialog').open){el('closeBtn').click();results()}});
  }
  window.addEventListener('message',e=>{
    if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return;
    const msg=e.data||{};
    if(msg.type==='notary-ready'){
      post('notary-init',{data,dark:document.documentElement.classList.contains('night')});
      post('notary-status',{text:user?'Bulutga ulangan':'Faqat shu qurilmada'});
    }
    if(msg.type==='notary-close')close();
    if(msg.type==='notary-results')results();
    if(msg.type==='notary-save'&&msg.data?.activeSubject==='notariat'){
      data=msg.data;
      if(!user){status(local.put(key,data)?'Faqat shu qurilmada':'Qurilmaga saqlab bo‘lmadi.');return}
      dirty=true;
      if(!local.put(key+'.pending',{data,revision}))status('Qurilmaga zaxiralab bo‘lmadi.');
      if(conflict)promptConflict();else flush();
    }
  });
  el('lexResults').onclick=results;
  document.querySelector('[data-subject=notariat]').onclick=open;
  window.addEventListener('online',()=>{if(ready)flush();else load()});
  paint();load();
  return {paint,back(){if(!frame)return false;post('notary-back');return true}};
}
