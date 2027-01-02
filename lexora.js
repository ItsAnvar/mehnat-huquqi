// Lexora uses the existing login. The original mehnat snapshot stays in its own store.
function animateResults(root){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const counters=[];
  for(const node of root.querySelectorAll('.lxTotals b,.stStatTile b,.stRingVal')){
    if(node.childElementCount)continue;
    const text=node.textContent;
    const match=text.match(/^(\d+)(?![\d.,])(.*)$/);
    if(!match||!Number(match[1]))continue;
    counters.push({node,text,value:Number(match[1]),unit:match[2]});
    node.setAttribute('aria-label',text);
    node.textContent='0'+match[2];
  }
  if(!counters.length)return;
  const start=performance.now();
  function tick(now){
    const t=Math.min(1,Math.max(0,(now-start)/550));
    let visible=false;
    for(const {node,text,value,unit} of counters){
      if(!node.isConnected)continue;
      visible=true;
      node.textContent=t===1?text:Math.floor(value*(1-(1-t)**3))+unit;
    }
    if(visible&&t<1)requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Capture the card bounds before opening, and again after restoring the home scroll.
function createHomeMotion(home,theme){
  const root=document.documentElement;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const pointer=matchMedia('(hover: hover) and (pointer: fine)');
  const cards=[...home.querySelectorAll('.lxCourse')];
  let transition=null;
  let hovered=null;
  let sweep=null;
  const arrivals=[];
  const shineFrames=[{transform:'translateX(-110%)'},{transform:'translateX(110%)'}];
  let visibleCards;

  function resetTilt(){
    if(!hovered)return;
    hovered.style.removeProperty('--pitch');
    hovered.style.removeProperty('--yaw');
    hovered.classList.remove('lxTilt');
    hovered=null;
    sweep?.cancel();
  }
  function finishIntro(){
    for(const animation of arrivals)animation.cancel();
    arrivals.length=0;
  }
  for(const card of cards){
    const sheen=document.createElement('span');
    sheen.className='lxSheen';
    sheen.setAttribute('aria-hidden','true');
    card.append(sheen);
    card.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||!pointer.matches||reduce.matches||event.buttons||transition)return;
      if(hovered!==card){
        resetTilt();
        hovered=card;
        card.classList.add('lxTilt');
        sweep=sheen.animate(shineFrames,
          {duration:720,easing:'ease-out'});
      }
      const box=card.getBoundingClientRect();
      const x=(event.clientX-box.left)/box.width-.5;
      const y=(event.clientY-box.top)/box.height-.5;
      card.style.setProperty('--pitch',(-y*6).toFixed(2)+'deg');
      card.style.setProperty('--yaw',(x*7).toFixed(2)+'deg');
    });
    card.addEventListener('pointerleave',resetTilt);
    card.addEventListener('pointercancel',resetTilt);
  }
  window.addEventListener('blur',resetTilt);
  function settle(){
    resetTilt();
    finishIntro();
    transition?.skipTransition();
  }
  reduce.addEventListener?.('change',()=>{
    visibleCards?.disconnect();
    settle();
  });
  window.addEventListener('resize',settle);
  function intro(){
    if(reduce.matches||home.hidden)return;
    const items=[...cards,...home.querySelectorAll('.lxMore button')];
    if(!pointer.matches&&window.IntersectionObserver){
      visibleCards=new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(entry.intersectionRatio<.35||reduce.matches)continue;
          visibleCards.unobserve(entry.target);
          const sheen=entry.target.querySelector('.lxSheen');
          arrivals.push(sheen.animate(shineFrames,{duration:860,delay:240,easing:'ease-in-out'}));
        }
      },{threshold:.35});
      cards.forEach(card=>visibleCards.observe(card));
    }
    items.forEach((item,index)=>{
      arrivals.push(item.animate([
        {opacity:0,transform:'translateY(13px) scale(.986)'},
        {opacity:1,transform:'none'}
      ],{duration:290,delay:index*68,fill:'backwards',easing:'cubic-bezier(.2,.74,.25,1)'}));
    });
  }
  function run(kind,update){
    settle();
    root.dataset.homeMotion=kind;
    const current=document.startViewTransition(update);
    transition=current;
    current.ready.catch(()=>{}); // Interrupted by Back or an orientation change.
    current.finished.finally(()=>{
      if(transition!==current)return;
      transition=null;
      delete root.dataset.homeMotion;
      root.style.removeProperty('--lx-shape');
      root.style.removeProperty('--lx-theme-origin');
    });
  }
  const toggle=theme.onclick;
  theme.onclick=event=>{
    if(home.hidden||reduce.matches||!document.startViewTransition||document.hidden)return toggle.call(theme,event);
    const r=theme.getBoundingClientRect();
    const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
    root.style.setProperty('--lx-theme-origin',x+'px '+y+'px');
    root.style.setProperty('--lx-shape','circle(0px at '+x+'px '+y+'px)');
    run('theme',()=>toggle.call(theme,event));
  };
  return {intro,settle};
}

function createLexora({ctx,api,local,el,popup,summary,icon,openStats,adjust,motion}){
  const user=ctx.login;
  let active=null;
  function bar(id,n,total,label,error){
    const percent=total?Math.round(n/total*100):0;
    el(id).textContent=n===null?(error||'Natijalar yuklanmoqda…'):n+' / '+total+' '+label;
    el(id+'Pct').textContent=n===null?'':percent+'%';
    el(id+'Bar').style.width=percent+'%';
  }
  const note=course('notariat','Notariat'),crime=course('jinoyat','Jinoyat huquqi'),court=course('sud','Sud hokimiyati');
  const jphIds={"stages": ["sim-stage-01", "sim-stage-02", "sim-stage-03", "sim-stage-04", "sim-stage-05", "sim-stage-06", "sim-stage-07", "sim-stage-08", "sim-stage-09", "sim-stage-10", "sim-stage-11", "sim-stage-12"], "factChange": ["fc-01:base", "fc-01:fc1-v1", "fc-01:fc1-v2", "fc-01:fc1-v3", "fc-02:base", "fc-02:fc2-v1", "fc-02:fc2-v2", "fc-02:fc2-v3", "fc-03:base", "fc-03:fc3-v1", "fc-03:fc3-v2", "fc-03:fc3-v3", "fc-04:base", "fc-04:fc4-v1", "fc-04:fc4-v2", "fc-04:fc4-v3", "fc-05:base", "fc-05:fc5-v1", "fc-05:fc5-v2", "fc-05:fc5-v3", "fc-06:base", "fc-06:fc6-v1", "fc-06:fc6-v2", "fc-06:fc6-v3", "fc-07:base", "fc-07:fc7-v1", "fc-07:fc7-v2", "fc-07:fc7-v3", "fc-08:base", "fc-08:fc8-v1", "fc-08:fc8-v2", "fc-08:fc8-v3", "fc-09:base", "fc-09:fc9-v1", "fc-09:fc9-v2", "fc-09:fc9-v3", "fc-10:base", "fc-10:fc10-v1", "fc-10:fc10-v2", "fc-10:fc10-v3"], "errorSpot": ["err-h15-01", "err-h01-02", "err-h16-03", "err-x04", "err-x05", "err-x06", "err-x07", "err-x08", "err-x09", "err-x10", "err-x11", "err-x12", "err-x13", "err-x14", "err-x15", "err-x16"], "deadlines": ["dl-01", "dl-02", "dl-03", "dl-04", "dl-05", "dl-06", "dl-07", "dl-08", "dl-09", "dl-10", "dl-11", "dl-12"], "sequences": ["seq-01", "seq-02", "seq-03", "seq-04", "seq-05", "seq-06", "seq-07", "seq-08", "seq-09", "seq-10", "seq-11", "seq-12"], "authority": ["auth-single-01", "auth-single-02", "auth-single-03", "auth-single-04", "auth-single-05", "auth-single-06", "auth-single-07", "auth-single-08", "auth-single-09", "auth-single-10", "auth-single-11", "auth-chain-01", "auth-chain-02", "auth-chain-03", "auth-chain-04", "auth-chain-05"], "status": ["st-prof-01", "st-prof-02", "st-prof-03", "st-prof-04", "st-prof-05", "st-prof-06", "cmp-01", "cmp-02", "cmp-03", "cmp-04", "cmp-05", "cmp-06"], "evidence": ["ev-01", "ev-02", "ev-03", "ev-04", "ev-05", "ev-06", "ev-07", "ev-08", "ev-09", "ev-10", "ev-11", "ev-12", "ev-13", "ev-14"], "tests": ["jt001", "jt002", "jt003", "jt004", "jt005", "jt006", "jt007", "jt008", "jt009", "jt010", "jt011", "jt012", "jt013", "jt014", "jt015", "jt016", "jt017", "jt018", "jt019", "jt020", "jt021", "jt022", "jt023", "jt024", "jt025", "jt026", "jt027", "jt028", "jt029", "jt030", "jt031", "jt032", "jt033", "jt034", "jt035", "jt036", "jt037", "jt038", "jt039", "jt040", "jt041", "jt042", "jt043", "jt044", "jt045", "jt046", "jt047", "jt048", "jt049", "jt050", "jt051", "jt052", "jt053", "jt054", "jt055", "jt056", "jt057", "jt058", "jt059", "jt060", "jt061", "jt062", "jt063", "jt064", "jt065", "jt066", "jt067", "jt068", "jt069", "jt070", "jt071", "jt072", "jt073", "jt074", "jt075", "jt076", "jt077", "jt078", "jt079", "jt080", "jt081", "jt082", "jt083", "jt084", "jt085", "jt086", "jt087", "jt088", "jt089", "jt090", "jt091", "jt092", "jt093", "jt094", "jt095", "jt096", "jt097", "jt098", "jt099", "jt100", "jt101", "jt102", "jt103", "jt104", "jt105", "jt106", "jt107", "jt108", "jt109", "jt110", "jt111", "jt112", "jt113", "jt114", "jt115", "jt116", "jt117", "jt118", "jt119", "jt120", "jt121", "jt122", "jt123", "jt124", "jt125", "jt126", "jt127", "jt128", "jt129", "jt130", "jt131", "jt132", "jt133", "jt134", "jt135", "jt136", "jt137", "jt138", "jt139", "jt140", "jt141", "jt142", "jt143", "jt144", "jt145", "jt146", "jt147", "jt148", "jt149", "jt150", "jt151", "jt152", "jt153", "jt154", "jt155", "jt156", "jt157", "jt158", "jt159", "jt160", "jt161", "jt162", "jt163", "jt164", "jt165", "jt166", "jt167", "jt168", "jt169", "jt170", "jt171", "jt172", "jt173", "jt174", "jt175", "jt176", "jt177", "jt178", "jt179", "jt180", "jt181", "jt182", "jt183", "jt184", "jt185", "jt186", "jt187", "jt188", "jt189", "jt190", "jt191", "jt192", "jt193", "jt194", "jt195", "jt196", "jt197", "jt198", "jt199", "jt200"], "cases": ["jk01", "jk02", "jk03", "jk04", "jk05", "jk06", "jk07", "jk08", "jk09", "jk10", "jk11", "jk12", "jk13", "jk14", "jk15", "jk16", "jk17", "jk18", "jk19", "jk20", "jk21", "jk22", "jk23", "jk24", "jk25", "jk26", "jk27", "jk28", "jk29", "jk30", "jk31", "jk32", "jk33", "jk34", "jk35", "jk36", "jk37", "jk38", "jk39", "jk40", "jk41", "jk42", "jk43", "jk44", "jk45", "jk46", "jk47", "jk48", "jk49", "jk50"]};
  const jphTotal=385;
  const procedure=course('jph','Jinoyat protsessual huquqi');
  const administrative=course('mamuriy','Ma’muriy huquq');
  function paint(){
    bar('lexJph',procedure.count(),jphTotal,'ta topshiriq bajarildi',procedure.error);
    bar('lexAdminLaw',administrative.count(),199,'ta mashq bajarildi',administrative.error);
    const m=summary();
    bar('lexWork',m.tests.answered,m.tests.total,'ta test ishlandi');
    bar('lexNote',note.count(),85,'ta mashq bajarildi',note.error);
    bar('lexCrime',crime.count(),620,'ta mashq bajarildi',crime.error);
    bar('lexSud',court.count(),177,'ta mashq bajarildi',court.error);
  }
  function course(subject,title){
    const jph=subject==="jph",adminLaw=subject==="mamuriy",jk=subject==='jinoyat',sud=subject==='sud',prefix=jph?subject:adminLaw?subject:jk?'jinoyat':sud?'sud':'notary';
    const trigger=document.querySelector('[data-subject='+subject+']');
    const key=user?'lexora.'+subject+'.'+user.user.id:jph?'jph.guest.v1':adminLaw?'mamuriy.guest.v1':jk?'lexora:jinoyat:guest:progress':sud?'lexora_sud_v1':'yuridik_platforma_v1';
    const themeKey=key+'.dark';
    let serial=0;
    const cache=local.read(key+'.pending');
    let frame=null,loading=null,ready=!user,busy=false,conflict=null,timer,error='',dirty=false;
    let revision=0,data=user?null:local.read(key);
    function post(type,extra={}){
      frame?.contentWindow?.postMessage({type,...extra},location.origin);
    }
    function status(text){
      el('lexStatus').textContent=text;
      if(jph)post('jph-status',{text});
      else if(adminLaw)post('mamuriy-status',{text});
      else if(!jk&&!sud)post('notary-status',{text});
    }
    function totals(){
      if(jph){
        let count=Number(!!data?.evidence?.sufficiency?.resolved);
        for(const [name,ids] of Object.entries(jphIds)){
          if(name==='stages')count+=ids.filter(id=>data?.simFull?.completedStageIds?.includes(id)).length;
          else if(name==='tests')count+=ids.filter(id=>data?.tests?.attempts?.[id]?.resolved).length;
          else if(name==='cases')count+=ids.filter(id=>data?.cases?.[id]?.completed).length;
          else count+=ids.filter(id=>(name==='evidence'?data?.evidence?.cards:data?.[name])?.[id]?.resolved).length;
        }
        return count;
      }
      if(adminLaw)return [350,375,377,411,347,366,619,635,36,56,57,58,868,8612,8613,632].filter(id=>data?.decisionProgress?.['q'+id]?.currentStage==='done').length + Object.values(data?.attempts||{}).filter(a=>a.kind!=='decision'&&a.itemId!=='orig-064'&&(a.firstAttemptCorrect||a.correctedLater)).length;
      if(sud)return Object.keys(data?.answers||{}).length;
      if(jk)return Object.keys(data?.exercises||{}).length;
      const p=data?.subjects?.notariat;
      return (p?.audit?.foundErrors?.length||0)+['tests','simulator','competency','deadlines','algorithm'].reduce((n,k)=>n+(p?.[k]?.completed?.length||0),0)+(p?.blitz?.plays>0?1:0);
    }
    let notice,deadline;
    function endOpening(){
      clearTimeout(deadline);
      notice?.remove();
      notice=null;
    }
    function reveal(view){
      // Allow the child to apply its saved theme and render after init.
      if(view!==frame||!notice)return;
      if(!view.contentDocument?.body?.innerText.trim()){
        setTimeout(()=>reveal(view),60);
        return;
      }
      requestAnimationFrame(()=>{
        if(view!==frame||!notice)return;
        motion.settle();
        endOpening();
        view.style.opacity='';
        view.inert=false;
      });
    }
    function close(){
      endOpening();
      if(frame){frame.remove();frame=null;active=null;adjust();trigger.focus({preventScroll:true})}
      paint();
    }
    function promptConflict(){
      if((active&&active!==controls)||!conflict||document.querySelector('dialog[open]'))return;
      popup(title+' natijalari','<p>Boshqa qurilmada ham mashq bajarilgan. Qaysi natija saqlansin? Ikkinchi nusxa shu qurilmada zaxiralanadi.</p><button class="border wide" id="lxCloud">Bulutdagi natija</button><button class="primary wide" id="lxMine">Shu qurilmadagi natija</button>');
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
      const sent=data,source=frame,ack=serial;busy=true;clearTimeout(timer);
      status(title+' · Saqlanmoqda…');
      try{
        const result=await api('progress',{subject,revision,data:sent},user.token);
        if(!Number.isSafeInteger(result.revision))throw Error();
        revision=result.revision;
        if(sent===data){
          if(jk&&frame===source&&ack===serial)post('jinoyat-saved',{revision:ack});
          if(sud&&frame===source)post('sud-saved');
          dirty=false;local.remove(key+'.pending');status(title+' · Bulutda saqlandi');
        }else{
          local.put(key+'.pending',{revision,data});timer=setTimeout(flush,100);
        }
      }catch(e){
        if(e.status===409){
          conflict=e.result;status(title+' · Natijalarni solishtirish kerak.');promptConflict();
        }else if(e.status===401)status('Saqlash uchun Telegram ilovasini qayta oching.');
        else if(e.status===400||e.status===413)status(title+' natijasi serverga saqlanmadi.');
        else{status(title+' · Ulanish tiklangach qayta urinib ko‘ramiz.');timer=setTimeout(flush,8000)}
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
          else {conflict=row;status(title+' · Natijalarni solishtirish uchun fanni oching.')}
        }
      }).catch(()=>{error='Natija yuklanmadi'}).finally(()=>{loading=null;paint()});
      return loading;
    }
    async function open(){
      if(active)return;
      await load();
      if(active||el('lexHome').hidden)return;
      if(!ready){status(title+' natijalari ochilmadi. Ulanishni tekshirib, fanni qayta tanlang.');return}
      if(conflict)return promptConflict();
      active=controls;serial=0;
      frame=document.createElement('iframe');
      frame.id='lexFrame';frame.title=title;frame.src=jph?'/jph/?platform=1':adminLaw?'/mamuriy/':sud?'/sud/':'/'+subject+'.html';
      frame.style.opacity='0';
      frame.inert=true;
      notice=document.createElement('button');
      notice.type='button';
      const label=document.createElement('span');
      notice.appendChild(label);
      label.textContent=title+' ochilmoqda… Bekor qilish';
      notice.style.cssText='position:fixed;inset:0;z-index:9999;border:0;background:transparent;color:transparent;cursor:progress';
      notice.onclick=close;
      const pending=notice;
      setTimeout(()=>{
        if(notice===pending)label.style.cssText='position:absolute;inset:auto 5% 12%;width:90%;padding:14px;border-radius:16px;background:#075f54;color:white;font:inherit;cursor:pointer';
      },450);
      deadline=setTimeout(()=>{
        close();
        status(title+' ochilmadi. Ulanishni tekshirib, qayta urinib ko‘ring.');
      },25000);
      document.body.append(frame,notice);adjust();
    }

    window.addEventListener('message',e=>{
      if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return;
      const msg=e.data||{},dark=document.documentElement.classList.contains('night');
      if(msg.type===prefix+'-ready'){
        const view=frame;
        requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(view)));
      }
      if(msg.type===prefix+'-close')return close();
      if(msg.type===prefix+'-results')return results();
      if(jph){
        if(msg.type==='jph-request')return post('jph-init',{data,dark});
        if(msg.type!=='jph-save'||msg.data?.schemaVersion!==1)return;
        data=msg.data;
      }else if(adminLaw){
        if(msg.type==='mamuriy-ready')return post('mamuriy-init',{data,cloud:!!user,dark:local.read(themeKey)??dark});
        if(msg.type==='mamuriy-theme')return local.put(themeKey,msg.data==='dark');
        if(msg.type!=='mamuriy-save'||msg.data?.schemaVersion!==1)return;
        data=msg.data;
      }else if(sud){
        if(msg.source!=='lexora-sud')return;
        if(msg.type==='sud-ready')return post('sud-init',{payload:{progress:data,cloud:!!user,theme:data?.theme||(dark?'dark':'light')}});
        if(msg.type==='sud-library'){
          const docs={'sudlar':'5534923','msiyuk':'3527353'};
          const doc=docs[msg.payload?.lawId];
          return window.LexoraLibrary.open(doc||'',doc?String(msg.payload?.articleId||''):'');
        }
        if(msg.type!=='sud-save'||msg.payload?.moduleId!==subject)return;
        data=msg.payload;
      }else if(jk){
        if(msg.type==='jinoyat-ready'){
          serial=0;
          post('jinoyat-init',{progress:data,account:user?String(user.user.id):'',revision:0,dark:local.read(themeKey)??dark});
          return;
        }
        if(msg.type==='jinoyat-theme-choice'&&typeof msg.dark==='boolean')return local.put(themeKey,msg.dark);
        if(msg.type==='jinoyat-library'&&msg.docId==='jk')return window.LexoraLibrary.open('jk',String(msg.article||''));
        // The frame numbers each save, while D1 versions only successful writes.
        if(msg.type!=='jinoyat-save'||msg.progress?.subject!==subject||msg.revision!==serial+1)return;
        serial=msg.revision;
        data=msg.progress;
      }else{
        if(msg.type==='notary-ready'){
          post('notary-init',{data,dark});
          post('notary-status',{text:user?'Bulutga ulangan':'Faqat shu qurilmada'});
        }
        if(msg.type!=='notary-save'||msg.data?.activeSubject!==subject)return;
        data=msg.data;
      }
      if(!user){
        const ok=local.put(key,data);
        if(sud&&ok){post('sud-saved',{payload:{local:true}});paint()}
        if(jk&&ok)post('jinoyat-saved',{revision:serial});
        return status(ok?'Faqat shu qurilmada':'Qurilmaga saqlab bo‘lmadi.');
      }
      dirty=true;
      if(!local.put(key+'.pending',{data,revision}))status('Qurilmaga zaxiralab bo‘lmadi.');
      if(conflict)promptConflict();else flush();
    });
    trigger.onclick=open;
    window.addEventListener('online',()=>{if(ready)flush();else load()});
    const controls={load,close,back:()=>notice?close():post(prefix+'-back'),count:()=>ready?totals():null,
      get data(){return data},get error(){return error},get ready(){return ready}};
    return controls;
  }
  function results(){
    const {ready,data,error}=note;
    const solved=[3,3,3,2,3,3,2,3,2,2,3,3,2].filter((n,i)=>crime.data?.caseV1?.[i+1]?.step===n*4).length;
    const exercises=Object.values(crime.data?.exercises||{});
    const m=summary();
    const line=(label,n)=>'<p>'+label+'<b>'+n+'</b></p>';
    popup('Umumiy natijalar','<div class="lxTotals"><strong>Mehnat huquqi</strong>'+
      line('Ishlangan testlar',m.tests.answered+' / '+m.tests.total)+line('Yechilgan kazuslar',m.solved+' / '+m.cases)+line('Takrorlash uchun',m.tests.unmastered)+line('Atamalar rekordi',m.termBest+' / 100')+
      '</div><div class="lxTotals"><strong>Notariat</strong>'+
      (ready?line('Bajarilgan mashqlar',note.count()+' / 85')+line('O‘zlashtirilgan testlar',(data?.subjects?.notariat?.tests?.completed?.length||0)+' / 45')+line('Tajriba ballari',Number(data?.xp)||0)+line('Xatolar',data?.mistakes?.length||0)+line('Eng yaxshi blits',Number(data?.subjects?.notariat?.blitz?.bestScore)||0)+'<small>Blitsdagi 18 savol bitta mashq hisoblanadi.</small>':'<p>'+(error||'Natijalar yuklanmoqda…')+'</p>')+
      '</div><div class="lxTotals"><strong>Jinoyat huquqi</strong>'+
      (crime.ready?line('Bajarilgan mashqlar',crime.count()+' / 620')+line('Yechilgan kazuslar',solved+' / 13')+line('Takrorlash uchun',exercises.filter(r=>r.mistakeActive).length):'<p>'+(crime.error||'Natijalar yuklanmoqda…')+'</p>')+
      '</div><div class="lxTotals"><strong>Sud hokimiyati</strong>'+
      (court.ready?line('Bajarilgan mashqlar',court.count()+' / 177')+line('Imtihon urinishlari',court.data?.examHistory?.length||0):'<p>'+(court.error||'Natijalar yuklanmoqda…')+'</p>')+
      '</div><div class="lxTotals"><strong>Ma’muriy huquq</strong>'+
      (administrative.ready?line('Bajarilgan mashqlar',administrative.count()+' / 199'):'<p>Natijalar yuklanmoqda…</p>')+
      '</div><div class="lxTotals"><strong>Jinoyat protsessual huquqi</strong>'+
      (procedure.ready?line('Bajarilgan topshiriqlar',procedure.count()+' / '+jphTotal):'<p>Natijalar yuklanmoqda…</p>')+
      '</div><button class="border wide" id="lxDetailed">Mehnat huquqi statistikasi</button>');
    const dialog=el('dt').closest('dialog');
    for(const group of dialog.querySelectorAll('.lxTotals')){
      const score=group.querySelector('b')?.textContent.match(/^(\d+) \/ (\d+)$/);
      if(!score||!Number(score[2]))continue;
      const pct=Math.min(100,100*Number(score[1])/Number(score[2]));
      group.querySelector('p').insertAdjacentHTML('afterend','<span class="lxProgress" aria-hidden="true"><i style="width:'+pct+'%"></i></span>');
    }
    animateResults(dialog);
    el('lxDetailed').onclick=()=>{el('closeBtn').click();active?.close();openStats()};
    const pending=[note,crime,court,administrative,procedure].filter(c=>!c.ready&&!c.error);
    if(pending.length)Promise.all(pending.map(c=>c.load())).then(()=>{
      if(el('lxDetailed')&&el('dt').closest('dialog').open){el('closeBtn').click();results()}
    });
  }
  el('lexResults').onclick=results;
  paint();note.load();crime.load();court.load();administrative.load();procedure.load();
  return {paint,back(){if(!active)return false;active.back();return true}};
}

