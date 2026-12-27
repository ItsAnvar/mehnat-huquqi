function createLibrary({ctx,local,api,adjust}){
  const host=document.createElement('div');
  host.id='libraryHost';document.body.append(host);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>/* LIBRARY_THEME */</style>
  <dialog aria-label="Huquqiy kutubxona">
    <div class="bar"><div class="width row">
      <button id="back" aria-label="Orqaga">‹</button><b>Huquqiy kutubxona</b>
      <button id="sm" aria-label="Shriftni kichraytirish">A−</button><button id="lg" aria-label="Shriftni kattalashtirish">A+</button>
      <button id="exit" aria-label="Yopish">×</button></div></div>
    <div id="scroll"><div class="width body"><div id="stage"></div><div id="status" role="status"></div></div></div>
  </dialog>`;
  const $=id=>root.getElementById(id),dlg=root.querySelector('dialog'),stage=$('stage'),sc=$('scroll');
  const user=ctx.login,key='lx.books.'+(user?'u'+user.user.id:'guest'),files=new Map();
  const icons={
    book:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',
    save:'M5 4Q5 2 7 2H17Q19 2 19 4V22L12 17L5 22Z',
    write:'M4 16L16 4Q18 2 20 4T20 8L8 20L3 21ZM14 6L18 10',
    mark:'M2 22H13M5 16L10 21M6 17L3 20M7 14L17 4L22 9L12 19Z',
    arrow:'M9 5L16 12L9 19',search:'M17 17L22 22M19 10.5A8.5 8.5 0 1 1 2 10.5A8.5 8.5 0 0 1 19 10.5',
    list:'M8 5H22M8 12H22M8 19H22M2 5H3M2 12H3M2 19H3'
  };
  const ico=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const byId=id=>catalog.find(x=>x.id===id);
  const aliases={mehnat:'mk',notariat:'notariat',fk1:'fk',fk2:'fk',jk:'jk',111460:'jpk',3517337:'fpk',3523891:'ipk',97664:'mjtK',4674902:'sk'};
  const tokens='абвгдежзи йклмнопрстуфхцчшъыьэюяқғҳўёщ'.replace(' ','');
  const az=['a','b','v','g','d','e','j','z','i','y','k','l','m','n','o','p','r','s','t','u','f','x','ts','ch','sh','','i','','e','yu','ya','q','g','h','o','yo','sh'];
  const fold=s=>s.toLowerCase().replace(/[а-яёқғҳў]/g,c=>az[tokens.indexOf(c)]??c).replace(/[ʻʼ’‘'\x60]/g,'').replace(/[^a-z0-9⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,' ').trim();
  const match=(s,q)=>!q||fold(s).includes(q);
  const numberId=n=>'a'+String(n).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,x=>'-'+x.normalize('NFKC')).replace(/[.⁻^]/g,'-');
  const exact=q=>q.trim().match(/^(\d+(?:[.^-]\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?)(?:[- ]?(?:modda|модда))?$/i)?.[1];
  const idOf=x=>x.doc+':'+x.anchor;
  const kept=x=>x&&(x.saved||x.marked||x.note);
  let catalog=[],marks=new Map(),remote=false,dirty=false,busy=false,seq=0,font=Number(local.read('lx.font'))||18;
  let view,trail=[],findSeq=0,prior;
  const notice=t=>$('status').textContent=t;
  function size(d){
    font=Math.max(15,Math.min(26,font+d));root.host.style.setProperty('--reading',font+'px');
    if(d)local.put('lx.font',font);
  }
  size(0);$('sm').onclick=()=>size(-1);$('lg').onclick=()=>size(1);
  function file(id){
    if(!files.has(id))files.set(id,fetch('/library/'+id+'.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{files.delete(id);throw e}));
    return files.get(id);
  }
  function mayLeave(){
    return !busy&&(!dirty||confirm('Yozilgan izoh saqlanmadi. Saqlamasdan chiqasizmi?'));
  }
  function close(){
    if(!mayLeave())return false;
    seq++;findSeq++;dirty=false;dlg.close();host.removeAttribute('data-open');stage.replaceChildren();
    prior?.focus?.({preventScroll:true});adjust();return true;
  }
  function back(){
    if(trail.length){if(mayLeave())render(trail.pop())}else close();
  }
  $('exit').onclick=close;$('back').onclick=back;dlg.oncancel=e=>{e.preventDefault();back()};
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  function go(next,replace=false){
    if(!mayLeave())return;
    if(!replace)trail.push({...view,top:sc.scrollTop});
    render(next);
  }
  async function sync(){
    if(!user){marks=new Map(Object.entries(local.read(key)||{}));remote=true;return}
    remote=false;
    try{
      const result=await api('library',{},user.token);
      marks=new Map(result.items.map(x=>[idOf(x),x]));remote=true;
    }catch{marks.clear()}
  }
  async function open(doc='',num=''){
    if(dlg.open)return;
    prior=document.activeElement;
    trail=[];view={};dlg.showModal();host.dataset.open='';adjust();notice('');
    const i=++seq;
    stage.innerHTML='<p class="empty">Kutubxona ochilmoqda…</p>';
    try{
      [catalog]=await Promise.all([file('catalog'),sync()]);
      if(i!==seq)return;
      if(doc&&!byId(doc))doc='';
      if(doc&&num){
        const rows=await file(doc);if(i!==seq)return;
        const id=/^[as]/.test(num)?num:numberId(num);
        if(rows.some(s=>s.id===id))return render({doc,id});
        return render({doc,q:String(num),missing:true});
      }
      render({doc});
    }catch{if(i===seq)fail(()=>{close();open(doc,num)})}
  }
  function fail(retry){
    stage.innerHTML='<p class="empty">Yuklab bo‘lmadi. Internetga ulanishni tekshiring.</p><button id="retry">Qayta urinish</button>';
    $('retry').onclick=retry;
  }
  function source(d,s){
    const label=d.revision?'Tahrir · '+d.revision:d.date?'Hujjat sanasi · '+d.date:'Mahalliy nusxa';
    return '<div class="sub">'+esc([d.number,label].filter(Boolean).join(' · '))+(d.url?' <a target="_blank" rel="noopener noreferrer" href="'+esc(d.url+(s&&/^-\d+$/.test(s.anchor)?'#'+s.anchor:''))+'">Lex.uz ↗</a>':' · Yuklangan nusxa')+'</div>';
  }
  function row(name,desc,fn,icon='book',more=''){
    const b=document.createElement('button');b.className='entry';b.type='button';
    b.innerHTML='<span class="sym">'+ico(icon)+'</span><span><small>'+esc(desc)+'</small><strong>'+esc(name)+'</strong>'+(more?'<small>'+esc(more)+'</small>':'')+'</span>'+ico('arrow');
    b.onclick=fn;return b;
  }
  async function render(next){
    const i=++seq;findSeq++;view=next;dirty=false;notice('');
    const {doc,id}=view,d=byId(doc);sc.scrollTop=0;
    $('sm').hidden=$('lg').hidden=!id;
    stage.innerHTML='<p class="empty">Yuklanmoqda…</p>';
    try{
      const rows=doc?await file(doc):null;if(i!==seq)return;
      if(id)return read(d,rows,rows.findIndex(s=>s.id===id));
      const saved=view.saved;
      const title=doc?d.title:saved?'Saqlanganlar':'Hujjatlar';
      const hint=doc?'Modda raqami yoki matn':saved?'Sarlavha yoki izoh':'Hujjat, modda raqami yoki kalit so‘z';
      stage.innerHTML=(!doc?'<div class="tabs"><button id="all">'+ico('book')+' Hujjatlar</button><button id="fav">'+ico('save')+' Saqlanganlar</button></div>':'')+
        (doc?'<div class="sub">'+esc(d.topic)+' · '+esc(d.kind)+'</div><h1>'+esc(title)+'</h1>'+source(d):'')+
        (view.missing?'<p>Ushbu modda topilmadi. Hujjat ichidan tekshiring.</p>':'')+
        '<div class="filters"><label>'+ico('search')+'<input type="search" id="q" aria-label="'+hint+'" placeholder="'+hint+'"></label>'+
        (!doc&&!saved?['kind','topic'].map(k=>'<select aria-label="'+(k==='kind'?'Hujjat turi':'Fan')+'" id="'+k+'"><option value="">'+(k==='kind'?'Barcha turlar':'Barcha fanlar')+'</option>'+[...new Set(catalog.map(x=>x[k]))].sort().map(t=>'<option>'+esc(t)+'</option>').join('')+'</select>').join(''):'')+'</div>'+
        '<div class="sub" id="help"></div><div id="resume"></div><div id="count" role="status"></div><div id="list"></div>';
      if(!doc){
        $(saved?'fav':'all').classList.add('active');
        $('all').onclick=()=>render({});$('fav').onclick=()=>render({saved:true});
        if(!saved)for(const k of ['kind','topic']){
          $(k).value=view[k]||'';$(k).onchange=()=>{view[k]=$(k).value;view.top=0;view.limit=40;list(rows)};
        }
      }
      if(!remote){
        $('help').innerHTML='Izohlar yuklanmadi. <button id="again">Qayta ulanish</button>';
        $('again').onclick=async()=>{await sync();if(i===seq)render(view)};
      }else if(saved)$('help').textContent=user?'Telegram hisobingizda saqlanadi.':'Mehmon rejimi · Faqat shu qurilmada saqlanadi.';
      $('q').value=view.q||'';let timer;
      $('q').oninput=()=>{view.q=$('q').value;view.top=0;view.limit=40;findSeq++;clearTimeout(timer);timer=setTimeout(()=>{if(i===seq)list(rows)},170)};
      list(rows,view.deep);
    }catch(e){if(i===seq)fail(()=>render(next))}
  }
  async function list(rows,deep=false){
    view.deep=deep;
    const ticket=++findSeq,box=$('list'),count=$('count'),q=fold(view.q||''),num=exact(view.q||''),res=[];
    const {doc,kind,saved}=view,limit=view.limit||40;
    box.replaceChildren();$('resume').replaceChildren();count.textContent='Qidirilmoqda…';
    const hit=(d,sid,title,extra='')=>{
      const x=marks.get(d.id+':'+sid);
      res.push(()=>row(title,d.title,()=>go({doc:d.id,id:sid,query:view.q}),kept(x)?'save':'list',extra));
    };
    try{
      if(!doc&&!saved&&!q&&!kind&&!view.topic){
        const last=local.read(key+'.last');
        if(last&&byId(last.doc))$('resume').append(row(last.title,'O‘qishni davom ettirish · '+byId(last.doc).title,()=>go({doc:last.doc,id:last.id}),'book'));
      }
      if(doc){
        const d=byId(doc);
        for(const x of rows){
          if(num?x.id===numberId(num):match(x.title+' '+x.text,q)){
            const mark=marks.get(doc+':'+x.id);
            res.push(()=>row(x.title,mark?.note?.slice(0,85)||'',()=>go({doc,id:x.id,query:view.q}),kept(mark)?'save':'list'));
          }
        }
      }else if(saved){
        const idx=new Map((await file('index')).map(([d,id,t])=>[d+':'+id,t]));
        for(const [k,x] of marks){
          if(!kept(x)||!byId(x.doc))continue;
          const title=idx.get(k)||x.anchor,d=byId(x.doc);
          if(match(d.title+' '+title+' '+x.note,q))hit(d,x.anchor,title,x.note|| (x.marked?'Belgilangan':'Saqlangan'));
        }
      }else{
        const docs=catalog.filter(d=>(!kind||d.kind===kind)&&(!view.topic||d.topic===view.topic));
        const named=q.match(/^(.+?) (\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*)(?: modda)?$/);
        const matchesName=d=>named&&(match(d.title,named[1])||fold(aliases[d.id]||'')===named[1]);
        for(const d of docs)if(match([d.title,d.topic,d.number,d.kind].join(' '),q)||fold(aliases[d.id]||'')===q||q&&d.number&&fold(d.number).endsWith(' '+q)){
          res.push(()=>row(d.title,[d.kind,d.number,d.date].filter(Boolean).join(' · '),()=>go({doc:d.id}),'book',d.topic));
        }
        if(q){
          const idx=await file('index');if(ticket!==findSeq)return;
          const map=new Map(docs.map(d=>[d.id,d])),known=new Set();
          for(const [key,id,title] of idx){
            const d=map.get(key);
            if(d&&(num?id===numberId(num):match(title,q)||named&&id===numberId(named[2])&&matchesName(d))){
              hit(d,id,title);known.add(key+':'+id);
            }
          }
          if(deep){
            let done=0;
            for(let n=0;n<docs.length;n+=3){
              if(ticket!==findSeq)return;
              const batch=docs.slice(n,n+3),pages=await Promise.all(batch.map(d=>file(d.id)));
              if(ticket!==findSeq)return;
              batch.forEach((d,i)=>{
                for(const x of pages[i])if(!known.has(d.id+':'+x.id)&&match(x.text,q))hit(d,x.id,x.title);
              });
              done+=batch.length;count.textContent='Matnlar tekshirilmoqda · '+done+' / '+docs.length;
            }
          }
        }
      }
      if(ticket!==findSeq)return;
      count.textContent=q?res.length+' ta natija':res.length+(doc?' ta bo‘lim':saved?' ta belgi va izoh':' ta hujjat');
      if(!doc&&!saved&&q&&!deep){
        const btn=document.createElement('button');btn.textContent='Matn ichidan ham izlash';btn.id='deep';
        btn.onclick=()=>list(rows,true);count.append(btn);
      }
      if(!res.length)box.innerHTML='<p class="empty">'+(saved&&!q?'Hozircha saqlangan joylar yo‘q. Moddani ochib, «Saqlash» tugmasini bosing.':'Hech narsa topilmadi. Boshqa so‘z yoki raqam kiriting.')+'</p>';
      function append(start,end){
        for(const fn of res.slice(start,end))box.append(fn());
        if(end<res.length){
          const next=document.createElement('button');next.textContent='Yana ko‘rsatish';next.className='more';
          next.onclick=()=>{next.remove();view.limit=end+40;append(end,end+40)};box.append(next);
        }
      }
      append(0,limit);sc.scrollTop=view.top||0;
    }catch{if(ticket===findSeq){count.textContent='Qidiruv uchun ma’lumot yuklanmadi.';const b=document.createElement('button');b.textContent='Qayta urinish';b.onclick=()=>list(rows,deep);box.append(b)}}
  }
  function read(d,rows,i){
    if(i<0)return render({doc:d.id});
    const s=rows[i],id=d.id+':'+s.id,epoch=seq;
    local.put(key+'.last',{doc:d.id,id:s.id,title:s.title});
    let item=marks.get(id)||{doc:d.id,anchor:s.id,saved:false,marked:false,note:'',rev:0};
    stage.innerHTML='<button id="toc">'+ico('list')+'<span>'+esc(d.title)+'</span></button>'+source(d,s)+
      '<div class="actions"><button id="save"></button><button id="mark"></button><button id="edit">'+ico('write')+' Izoh</button></div>'+
      '<div id="editor" hidden><label for="note">Shaxsiy izoh</label><textarea id="note" maxlength="1000" rows="4" placeholder="Fikringizni yozing…"></textarea><button id="store">Izohni saqlash</button> <button id="cancel">Bekor qilish</button></div>'+
      '<div id="conflict" role="alert"></div><div id="hint" role="status"></div><div id="memo"></div>'+
      '<article><h1></h1></article><div class="paging"><button id="prev">‹ Oldingi</button><small>'+(i+1)+' / '+rows.length+'</small><button id="next">Keyingi ›</button></div><div id="practice"></div>';
    const article=stage.querySelector('article');
    const paintText=(node,text)=>{
      const q=view.query?.trim();
      if(!q||q.length>100){node.textContent=text;return}
      const low=text.toLowerCase(),needle=q.toLowerCase();
      let a=0,n;
      while((n=low.indexOf(needle,a))!==-1){
        node.append(text.slice(a,n));const m=document.createElement('mark');m.textContent=text.slice(n,n+q.length);node.append(m);a=n+q.length;
      }
      node.append(text.slice(a));
    };
    paintText(article.firstChild,s.title);
    for(const t of s.text.split('\n').filter(Boolean)){
      const p=document.createElement('p');paintText(p,t);article.append(p);
    }
    if(!s.text&&!s.number&&rows[i+1]){
      for(let j=i+1;j<rows.length&&j<=i+12;j++){
        const part=rows[j];
        if(!part.number&&j>i+1)break;
        article.append(row(part.title,'',()=>go({doc:d.id,id:part.id},true),'list'));
        if(!part.number)break;
      }
    }
    $('toc').onclick=()=>trail.at(-1)?.doc===d.id&&!trail.at(-1)?.id?back():go({doc:d.id},true);
    for(const [button,n] of [['prev',i-1],['next',i+1]]){
      $(button).disabled=!rows[n];$(button).onclick=()=>go({doc:d.id,id:rows[n].id},true);
    }
    const note=$('note'),hint=$('hint'),conflict=$('conflict');
    function paint(){
      $('save').innerHTML=ico('save')+(item.saved?'Saqlandi':'Saqlash');
      $('mark').innerHTML=ico('mark')+(item.marked?'Belgilandi':'Belgilash');
      for(const [k,on] of [['save',item.saved],['mark',item.marked]]){
        $(k).setAttribute('aria-pressed',String(on));
      }
      $('memo').textContent=item.note;article.classList.toggle('marked',item.marked);
      if(!remote)hint.innerHTML='Izohlarni yuklab bo‘lmadi. <button id="again">Qayta urinish</button>';
      else hint.textContent=user?'Shaxsiy belgilar · Bulutga ulangan':'Mehmon · Faqat shu qurilmada';
      if($('again'))$('again').onclick=async()=>{await sync();if(seq===epoch)render(view)};
      lock(false);
    }
    function lock(flag){
      for(const k of ['save','mark','edit','note','store','cancel'])$(k).disabled=flag||!remote;
    }
    function reset(){
      dirty=false;note.value=item.note;$('editor').hidden=true;conflict.replaceChildren();paint();
    }
    async function change(patch){
      if(busy||!remote)return;
      const next={...item,...patch};busy=true;lock(true);hint.textContent='Saqlanmoqda…';conflict.replaceChildren();
      try{
        let value;
        if(user)value=(await api('library',{item:next},user.token)).item;
        else{
          const all=local.read(key)||{};
          if(kept(next))all[id]=next;else delete all[id];
          if(!local.put(key,all))throw Error();
          value=next;
        }
        item=value;marks.set(id,value);
        if('note' in patch)reset();else paint();
        hint.textContent=user?'Bulutda saqlandi':'Shu qurilmada saqlandi';
      }catch(e){
        if(e.status===409&&e.result?.item){
          const latest=e.result.item;
          hint.textContent='';
          conflict.innerHTML='<b>Boshqa qurilmada o‘zgargan.</b><p></p><button id="cloud">Bulutdagini olish</button> <button id="mine">Mening o‘zgarishimni saqlash</button>';
          conflict.querySelector('p').textContent=latest.note||'Bulutda izoh yo‘q.';
          $('cloud').onclick=()=>{marks.set(id,latest);item=latest;reset()};
          $('mine').onclick=()=>{item=latest;change(patch)};
        }else hint.textContent=e.status===401?'Telegram orqali qayta kiring.':'Saqlanmadi. Qayta urinib ko‘ring.';
      }finally{busy=false;lock(!!conflict.firstChild)}
    }
    $('save').onclick=()=>change({saved:!item.saved});
    $('mark').onclick=()=>change({marked:!item.marked});
    $('edit').onclick=()=>{$('editor').hidden=false;note.focus()};
    note.oninput=()=>dirty=note.value!==item.note;
    $('cancel').onclick=reset;
    $('store').onclick=()=>change({note:note.value.trim()});
    reset();
    const related=window.lexRelated?.(d.id,s.number||s.id)||[];
    if(related.length){
      $('practice').innerHTML='<h2>Shu mavzudagi mashqlar</h2>';
      for(const x of related){
        const b=document.createElement('button');b.textContent=x.label;b.onclick=()=>{if(close())x.run()};$('practice').append(b);
      }
    }
  }
  return {open,back,isOpen:()=>dlg.open};
}
