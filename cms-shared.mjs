// Only the following fields are editable. IDs, progress and answer indices stay stable.
export function cmsFields(key,item){
 const fields=[];
 const add=(path,label,group='Asosiy ma’lumotlar',type='text')=>{
   const value=path.split('.').reduce((x,k)=>x[k],item);
   fields.push({path,label,group,value,type});
 };
 function task(path,group,x){
   if(x.prompt)add(path+'.prompt','Savol',group);
   if(x.q)add(path+'.q','Savol',group);
   x.options.forEach((_,i)=>add(path+'.options.'+i,i?'Muqobil variant '+i:'To‘g‘ri tanlov',group));
   add(path+'.why','Izoh',group);
 }
 if(key[0]==='t'){
   add('q','Savol');
   item.answers.forEach((_,i)=>add('answers.'+i,i?'Muqobil variant '+i:'To‘g‘ri javob'));
   add('note','Izoh');add('article','Kodeks moddasi',undefined,'article');
   if(+key.slice(1)>200){add('topic','Mavzu',undefined,'topic');add('scenario','Savol turi',undefined,'scenario')}
 }else if(key[0]==='c'){
   add('title','Sarlavha');add('focus','Mavzu');add('q','Kazus savollari');
   item.parts.forEach((v,i)=>{if(typeof v==='string'&&v.trim())add('parts.'+i,'Parcha '+(i+1),'Kazus matni','part');else if(typeof v==='number')add('links.'+v+'.phrase','Ildiz '+(v+1),'Kazus matni')});
   item.links.forEach((l,i)=>{
     add('links.'+i+'.rule','Huquqiy qoida','Ildiz '+(i+1));
     l.tasks.forEach((t,j)=>task('links.'+i+'.tasks.'+j,'Ildiz '+(i+1)+' · '+(j?j+'-test':'Ta’rif'),t));
   });
   item.tables.forEach((t,i)=>t.forEach((r,j)=>r.forEach((v,k)=>{if(typeof v==='string'&&v.trim())add('tables.'+i+'.'+j+'.'+k,(j+1)+'-satr, '+(k+1)+'-ustun','Tahlil jadvali '+(i+1))})));
 }else if(key[0]==='s'){
   add('q','Nazariy savol');add('summary','Qisqa konspekt');
   item.plan.forEach((_,i)=>add('plan.'+i,'Reja '+(i+1),'Reja va kalit iboralar'));
   item.keywords.forEach((_,i)=>add('keywords.'+i,'Kalit ibora '+(i+1),'Reja va kalit iboralar'));
   add('answer','Asl javob · bo‘shliq markerlarini saqlang','Javob matni','marked');
   item.gaps.forEach((t,i)=>task('gaps.'+i,'Bo‘shliq '+(i+1),t));
   item.tests.forEach((t,i)=>task('tests.'+i,['1-test','2-test','3-test','Xatoni topish','Javoblarni solishtirish'][i],t));
 }else{add('term','Atama');add('definition','Ta’rif');add('example','Misol')}
 return fields;
}
export function cmsBase(key,source){
 if(!source)return {q:'',answers:['','','',''],note:'',article:'',topic:1,scenario:false};
 const item=structuredClone(source);
 if(key[0]==='s')for(let i=item.gaps.length-1;i>=0;i--){
   const g=item.gaps[i];item.answer=item.answer.slice(0,g.start)+'[['+(i+1)+']]'+item.answer.slice(g.end);
 }
 return item;
}
export function cmsApply(key,source,patch){
 const item=cmsBase(key,source),fields=cmsFields(key,item),allowed=new Map(fields.map(f=>[f.path,f]));
 const fail=message=>{throw new Error(message)};
 for(const [path,value] of Object.entries(patch)){
   const field=allowed.get(path);
   if(!field||typeof value!==typeof field.value)fail('Maydon turi mos emas.');
   if(typeof value==='string'&&(!value.trim()||value.length>50000||/[<>\x00-\x08\x0b-\x1f]/.test(value)))fail('Maydonni tekshiring — '+field.label);
   const parts=path.split('.'),k=parts.pop();parts.reduce((a,b)=>a[b],item)[k]=value;
 }
 const choices=a=>{
   if(a.some(v=>!v.trim())||new Set(a.map(x=>x.trim().toLowerCase())).size!==a.length)fail('Variantlar to‘liq va bir-biridan farqli bo‘lsin.');
 };
 if(key[0]==='t'){
   if(!item.q.trim()||!item.note.trim()||!/^\d{1,3}$/.test(item.article)||!Number.isInteger(item.topic)||item.topic<1||item.topic>16)fail('Savol, izoh, mavzu va moddani tekshiring.');
   choices(item.answers);
 }
 if(key[0]==='s'){
   let i=0,out='',pos=0;
   for(const m of item.answer.matchAll(/\[\[(\d+)\]\]/g)){
     if(+m[1]!==i+1||!item.gaps[i])fail('Bo‘shliqlar raqami va tartibini saqlang.');
     const g=item.gaps[i++];out+=item.answer.slice(pos,m.index);g.start=out.length;out+=g.options[0];g.end=out.length;pos=m.index+m[0].length;
   }
   if(i!==item.gaps.length)fail('Javobdagi barcha [[raqam]] belgilarini saqlang.');
   item.answer=out+item.answer.slice(pos);
   for(const x of [...item.gaps,...item.tests])choices(x.options);
 }
 if(key[0]==='c')for(const l of item.links)for(const x of l.tasks)choices(x.options);
 return item;
}
