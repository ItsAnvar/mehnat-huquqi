// Bridge from revealed explanations to the reader. Never expose a hint on a live exam.
;(()=>{
  const notaryTests = /* LX_NOTARY_SOURCES */ [];
  const articleList = /(?:\d{1,3}[⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:,\s*|\s+va\s+))*\d{1,3}[⁰¹²³⁴⁵⁶⁷⁸⁹]*/;
  const labour = new RegExp('(?:\\bMK|Mehnat kodeksi)(?:ning)?\\s*(?:\\(MK\\)\\s*)?[,.:]?\\s*('+articleList.source+')[-– ]modda','gi');
  const notary = new RegExp('('+articleList.source+')[-– ]modda','gi');
  function cited(text,pattern){
    const nums=new Set();
    for(const m of text.matchAll(pattern)){
      for(const n of m[1].match(/\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]*/g)){
        if(pattern===labour && n!=='8¹' && !(Number(n)>=1 && Number(n)<=593))continue;
        if(pattern===notary && ['4','9','13','20','24','25'].includes(n))continue;
        nums.add(n);
      }
    }
    return [...nums];
  }
  function notaryArticles(text){
    // A single explanation can cite both the convention and the national law.
    return cited(text.split(';').filter(s=>!s.includes('Kishinyov')).join(';'),notary);
  }
  function pqSection(text){
    // Stable Lex.uz anchors. In an annex citation the following band
    // belongs to the annex table, not the main body of PQ-280.
    const m=text.match(/PQ-280(?:\s*\([\d.]+\))?,\s*(\d+)-(band|ilova)/);
    if(!m)return '';
    const ids=m[2]==='ilova'
      ?['','s7723216','s7723222','s7723228','s7723234']
      :['','s7723150','s7723154','s7723177'];
    return ids[Number(m[1])]||'';
  }
  function add(target,doc,article,label){
    const button=target.ownerDocument.createElement('button');
    button.type='button';
    button.className='lxStudyLink';
    button.dataset.law=doc;
    button.dataset.article=article;
    button.textContent=label||article+'-moddani o‘qish';
    button.style.cssText='display:inline-flex;align-items:center;min-height:36px;max-width:100%;padding:6px 10px;margin:6px 6px 2px 0;border-radius:10px;background:transparent;border:1px solid currentColor;color:var(--lp-primary,var(--accent));font:600 13px/1.35 system-ui;cursor:pointer';
    button.onclick=()=>window.LexoraLibrary.open(doc,article);
    if(target.classList.contains('lp-citation'))target.after(button);
    else target.append(button);
  }
  // Observe only exercise panels, including their initial render and replacements.
  function watch(root,selector,decorate){
    const seen=new WeakSet();
    function visit(node){
      if(seen.has(node))return;
      seen.add(node);decorate(node);
    }
    root.querySelectorAll(selector).forEach(visit);
    new MutationObserver(changes=>{
      for(const change of changes)for(const node of change.addedNodes){
        if(node.nodeType!==1||!node.isConnected||node.classList.contains('lxStudyLink'))continue;
        if(node.matches(selector))visit(node);
        node.querySelectorAll(selector).forEach(visit);
      }
    }).observe(root,{childList:true,subtree:true});
  }
  const sources={
    '263':'vm263','314':'vm314','297':'vm297','62':'vm62','758':'vm758',
    '965':'vm965','424':'vm424','505':'vm505','2667':'ssv2667','26':'plenum26'
  };
  function labourLinks(node){
    const text=node.textContent;
    if(node.classList.contains('kRef')){
      const n=text.match(/O[‘ʻ’']RQ-410, (\d+)-modda/)?.[1];
      if(n)return add(node,'orq410',n);
      const code=text.match(/(?:^|Plenumining )(\d+)-son/)?.[1];
      if(sources[code])add(node,sources[code],'','Hujjatni o‘qish');
      return;
    }
    const place=node.tagName==='DETAILS'?node.parentElement:node;
    const numbers=cited(node.querySelector('summary')?.textContent||text,labour);
    for(const n of numbers)add(place,'mehnat',n);
  }
  watch(paper,'.feedback details',labourLinks);
  watch(el('caseLab'),'.kSource,.kRef',labourLinks);
  watch(el('sessionView'),'.syExplain,article details .syText',labourLinks);
  document.addEventListener('load',event=>{
    const frame=event.target;
    if(frame.id!=='lexFrame'||frame!==el('lexFrame'))return;
    const body=frame.contentDocument?.body;
    if(body)watch(body,'.lp-citation,.lp-match-note,.lp-deadline-note,.lp-algo-cite',node=>{
      const text=node.querySelector('strong')?.textContent||node.textContent;
      for(const n of notaryArticles(text))add(node,'notariat',n);
      if(text.includes('PQ-280'))add(node,'pq280',pqSection(text),'PQ-280 qarorini o‘qish');
    });
  },true);

  // Short, unscored practice. Both ordinary test attempts and the Notariat
  // sequential answer log remain intact when an arbitrary question is opened.
  function practice(label,q,options,correct,why){
    popup(label,'<small>Mustaqil mashq · Natijaga qo‘shilmaydi</small><p></p><div class="options"></div><div role="status" hidden></div>');
    const box=el('body'),group=box.querySelector('.options'),feedback=box.lastElementChild;
    box.querySelector('p').textContent=q;
    const order=shuffle(options.map((_,i)=>i));
    for(const id of order){
      const b=document.createElement('button');
      b.type='button';b.className='option';b.textContent=options[id];
      b.onclick=()=>{
        const ok=id===correct;
        for(const item of group.children)item.disabled=true;
        group.children[order.indexOf(correct)].classList.add('good');
        if(!ok)b.classList.add('wrong');
        feedback.hidden=false;
        feedback.className='feedback '+(ok?'good':'wrong');
        feedback.textContent=(ok?'To‘g‘ri! ':'To‘g‘ri javob — '+options[correct]+'. ')+why;
        feedback.scrollIntoView({block:'nearest'});
      };
      group.append(b);
    }
  }
  let lessons;
  window.lexRelated=(doc,number)=>{
    const out=[],n=String(number||'');
    if(!n)return out;
    if(doc==='notariat'||doc==='pq280'){
      for(const q of notaryTests){
        if(doc==='pq280'?pqSection(q.source)!==n:!notaryArticles(q.source).includes(n))continue;
        const label='Notariat · Test №'+q.id;
        out.push({label,run:()=>practice(label,q.question,q.options,q.answer,q.explanation)});
      }
    }
    if(doc==='mehnat'){
      questions.forEach((q,i)=>{
        if(q.hidden||String(q.article)!==n)return;
        const label='Test №'+(i+1);
        out.push({label,run:()=>practice(label,q.q,q.answers,0,q.note)});
      });
      for(const c of caseBank){
        if(!c.links.some(l=>String(l.ref)===n||l.tasks.some(t=>t.src?.some(v=>String(v)===n))))continue;
        out.push({label:'Kazus №'+c.id,run:()=>{
          page('kazus');caseLab.open(c.id);
          el('kSheet').scrollIntoView({block:'start'});
        }});
      }
      lessons??=theoryBank.map(q=>cited(q.answer,labour));
      theoryBank.forEach((q,i)=>{
        if(!lessons[i].includes(n))return;
        out.push({label:'Sessiya №'+q.id,run:()=>{
          page('sessionTab');
          el('sessionView').querySelector('[data-do="all"]').click();
          el('sessionView').querySelector('[data-do="learn:'+i+'"]').click();
        }});
      });
    }
    return out;
  };
})();
