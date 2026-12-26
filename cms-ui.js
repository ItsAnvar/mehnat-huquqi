function cmsReportKey(r){
 const m=/^(Test|Savol|Kazus) №(\d+)/.exec(r.ref||'');
 return m?({Test:'t',Savol:'s',Kazus:'c'}[m[1]]+m[2]):'';
}
async function cmsEditor(root,call,target){
 const api=data=>call('cms',data),get=q=>root.querySelector(q),all=q=>Array.from(root.querySelectorAll(q));
 const load=async file=>{const r=await fetch('/cms/'+file+'.json',{cache:'no-cache'});if(!r.ok)throw Error();return r.json()};
 const [index,meta]=await Promise.all([load('index'),api({op:'index'})]);
 const names={t:'Testlar',c:'Kazuslar',s:'Sessiya',g:'Atamalar'},states={draft:'Qoralama',live:'Nashrda',hidden:'Yashirilgan'};
 const book=new Map(index.items.map(x=>[x.item,x]));
 const merge=x=>book.set(x.item,{...book.get(x.item),...x});
 meta.items.forEach(merge);
 const esc=safeText;
 let kind=target?.[0]||'t',filter='',search='',current,original,history=[],fields,base,dirty=false,working=false,tick=0;
 const opts=(o,k)=>Object.entries(o).map(([v,t])=>'<option value="'+esc(v)+'" '+(String(k)===v?'selected':'')+'>'+esc(t)+'</option>').join('');
 const button=(a,t,strong=false)=>`<button type="button" data-cms="${a}" class="${strong?'mgAction':''}">${esc(t)}</button>`;
 const safeLeave=()=>!working&&(!dirty||confirm('Saqlanmagan tahrirni bekor qilasizmi?'));
 root.className='cms';
 root.innerHTML='<div class="cmsNotice" role="status"></div><div class="cmsView"></div>';
 const note=get('.cmsNotice'),panel=get('.cmsView');
 const status=t=>{note.textContent=t;if(t)note.scrollIntoView({block:'nearest'})};
 function list(){
   dirty=false;current=null;
   panel.innerHTML=`<div class="mgFlex"><h2>Materiallar</h2>${button('new','+ Yangi test',true)}</div>
    <div class="cmsTools"><select aria-label="Bo‘lim" id="cmKind">${opts(names,kind)}</select><select aria-label="Holat" id="cmFilter">${opts({'':'Barcha holatlar',...states},filter)}</select></div>
    <input type="search" aria-label="Material qidirish" placeholder="Raqam yoki matn bo‘yicha qidirish" value="${esc(search)}"><small id="cmCount"></small><div class="cmsRows"></div>`;
   const draw=()=>{
     const norm=v=>v.toLowerCase().replace(/[‘’ʼʻ']/g,'');
     const a=Array.from(book.values()).filter(x=>x.item[0]===kind&&(!filter||(x.stage||'live')===filter)&&norm(x.item.slice(1)+' '+x.title).includes(norm(search.trim()))).sort((x,y)=>+x.item.slice(1)-y.item.slice(1));
     get('#cmCount').textContent=a.length+' ta material';
     get('.cmsRows').innerHTML=a.map(x=>`<button data-cms="edit:${x.item}"><strong>№${x.item.slice(1)}</strong><span>${esc(x.title)}</span><small class="cms-${x.stage||'live'}">${states[x.stage||'live']}</small></button>`).join('')||'<p>Material topilmadi.</p>';
   };
   get('#cmKind').onchange=e=>{kind=e.target.value;search='';get('input').value='';draw()};
   get('#cmFilter').onchange=e=>{filter=e.target.value;draw()};
   get('input').oninput=e=>{search=e.target.value;draw()};draw();
 }
 function editorField(f,value){
   const id=esc(f.path),tag='data-field="'+id+'"';
   let input;
   if(f.type==='scenario')input='<select '+tag+'>'+opts({false:'Oddiy',true:'Vaziyatli'},value)+'</select>';
   else if(f.type==='topic')input='<select '+tag+'>'+opts(Object.fromEntries(index.topics.map((x,i)=>[i+1,x])),value)+'</select>';
   else if(f.type==='article')input='<select '+tag+'>'+opts({'':'Moddani tanlang',...Object.fromEntries(index.articles.map(a=>[a,a+'-modda']))},value)+'</select>';
   else input=`<textarea rows="${Math.min(12,Math.max(2,Math.ceil(value.length/75)))}" ${tag}>${esc(value)}</textarea>`;
   return '<label>'+esc(f.label)+input+'</label>';
 }
 async function edit(item,revision){
   const v=++tick;status('Yuklanmoqda…');
   const n=+item.slice(1),type=item[0],custom=type==='t'&&n>200;
   const [source,doc]=await Promise.all([custom?null:load(type+Math.floor((n-1)/20)),api({op:'read',item,revision})]);
   if(v!==tick)return;
   current=item;kind=type;original=source?.items[(n-1)%20];base=cmsBase(item,original);history=doc.history;
   fields=cmsFields(item,base);
   const groups=new Map();
   for(const f of fields){
     if(!groups.has(f.group))groups.set(f.group,[]);
     groups.get(f.group).push(editorField(f,doc.patch[f.path]??f.value));
   }
   const last=history[0],old=doc.version!==(last?.rev||0);
   panel.innerHTML=`<div class="mgFlex">${button('list','← Ro‘yxat')}<b>${names[type]} · №${n}</b></div>
    <small>${last?'Oxirgi nusxa · '+last.rev+' · '+states[last.stage]:'Asl nusxa'} · ${last?.stage==='draft'?'Qoralama o‘quvchilarga ko‘rinmaydi.':'O‘zgarishlar ilova qayta ochilganda ko‘rinadi.'}</small>
    ${history.length?`<details class="mgCard"><summary>Versiyalar tarixi · ${history.length}</summary>
     ${history.map(x=>'<div class="mgLine"><span>v'+x.rev+' · '+states[x.stage]+' · '+dateUZ(x.updated)+'</span>'+button('version:'+x.rev,'Ochish')+'</div>').join('')}
     ${custom?'':button('version:0','Asl nusxani ochish')}</details>`:''}
    ${type==='s'?'<p>[[1]], [[2]] kabi belgilarni saqlang. Bo‘shliqdagi iborani tegishli «To‘g‘ri tanlov» maydonida o‘zgartiring.</p>':''}
    <div class="cmFields">${Array.from(groups,([g,inputs],i)=>'<details class="mgCard" '+(i?'':'open')+'><summary>'+esc(g)+'</summary>'+inputs.join('')+'</details>').join('')}</div>
    <div class="cmsPreview" hidden></div>
    <div class="cmsActions">${button('preview','Ko‘rib chiqish')+button('draft','Qoralama saqlash')+button('live',old?'Tiklash va nashr qilish':'Nashr qilish',true)}
    ${type==='t'&&!old&&last?.stage!=='hidden'&&(original||history.some(x=>x.stage==='live'))?button('hidden','Testni yashirish'):''}</div>`;
   dirty=false;status(old?'Eski nusxa ochildi. Tiklash uchun uni qayta nashr qiling.':'');
   get('.cmFields').oninput=()=>{dirty=true;get('.cmsPreview').hidden=true};
   panel.scrollIntoView({block:'nearest'});
 }
 function read(){
   const patch={};
   for(const [i,input] of all('[data-field]').entries()){
     const f=fields[i],v=f.type==='topic'?Number(input.value):f.type==='scenario'?input.value==='true':f.type==='part'?input.value:input.value.trim();
     if(v!==f.value)patch[f.path]=v;
   }
   const data=cmsApply(current,original,patch);
   return {data,patch};
 }
 root.onclick=async e=>{
   const b=e.target.closest('button[data-cms]');if(!b||working)return;
   e.stopPropagation();const [action,id]=b.dataset.cms.split(':');
   if(['list','version','edit','new'].includes(action)&&!safeLeave())return;
   working=true;b.disabled=true;
   try{
     status('');
     if(action==='list')return list();
     if(action==='new'){
       const next=1+Math.max(...[...book.keys()].filter(x=>x[0]==='t').map(x=>+x.slice(1)));
       if(next>1000)return status('Testlar soni chegaraga yetdi.');
       return await edit('t'+next);
     }
     if(action==='edit')return await edit(id);
     if(action==='version')return await edit(current,Number(id));
     const {data,patch}=read();
     if(action==='preview'){
       const p=get('.cmsPreview');p.hidden=false;
       const changes=fields.filter(f=>Object.hasOwn(patch,f.path));
       const text=data.title?data.parts.map(v=>typeof v==='number'?data.links[v].phrase:v).join(''):data.answer||data.definition||data.note;
       p.innerHTML='<article class="mgCard"><h3>'+esc(data.title||data.q||data.term)+'</h3>'+(data.answers||[]).map((x,i)=>'<p>'+(i?'• ':'✓ ')+esc(x)+'</p>').join('')+'<p class="mgText">'+esc(text)+'</p><h3>Asl nusxadan farqlar</h3>'+changes.map(f=>'<p>'+esc(f.group)+' · '+esc(f.label)+'</p><del>'+esc(f.value)+'</del><p><strong>'+esc(patch[f.path])+'</strong></p>').join('')+'</article>';
       p.scrollIntoView({block:'start'});return;
     }
     if(action!=='draft'&&!confirm(action==='hidden'?'Test barcha o‘quvchilar uchun yashirilsinmi?':'Ushbu nusxa barcha o‘quvchilarga chiqarilsinmi?'))return;
     const saved=await api({op:'write',item:current,revision:history[0]?.rev||0,stage:action,patch});
     merge({item:current,title:data.title||data.term||data.q,stage:action,rev:saved.revision});
     dirty=false;await edit(current);status(action==='draft'?'Qoralama saqlandi.':action==='hidden'?'Test yashirildi.':'Nashr qilindi. Ilovani qayta oching.');
   }catch(err){status(err.status===409?'Boshqa nusxa saqlandi. Panelni yangilang.':err.status===401?'Seans tugadi. Qayta kiring.':err.status?'Saqlanmadi. Maydonlar va ulanishni tekshiring.':err.message||'Yuklashda xato.')}
   finally{working=false;b.disabled=false}
 };
 if(target)await edit(target);else list();
 return safeLeave;
}
