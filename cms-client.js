async function loadPublished(state){
 const key='mh.cms.mehnat.1';
 let data=local.read(key);
 if(location.protocol!=='file:'){
   try{
     const res=await api('materials',{});
     if(Array.isArray(res.items)){data=res;local.put(key,data)}
   }catch{}
 }
 const sets={t:questions,c:caseBank,s:theoryBank,g:terms};
 for(const record of data?.items||[]){
   const {item,hidden,patch}=record;
   if(!/^[tcsg][1-9]\d{0,3}$/.test(item))continue;
   const list=sets[item[0]],i=Number(item.slice(1))-1;
   try{
     const updated=cmsApply(item,list[i],patch);
     if(item[0]==='t'){
       if(!Object.hasOwn(articles,updated.article))continue;
       updated.hidden=!!hidden;
     }
     list[i]=updated;
   }catch{}
 }
 const visible=id=>questions[id]&&!questions[id].hidden;
 const badge=el('cmsCount');if(badge)badge.textContent=questions.filter(x=>!x.hidden).length+' ta savol';
 for(const [key,old] of Object.entries(state.sessions||{})){
   if(!old?.ids?.length)continue;
   const keep=old.ids.map((_,i)=>i).filter(i=>visible(old.ids[i]));
   if(keep.length===old.ids.length)continue;
   if(!keep.length){delete state.sessions[key];continue}
   const picks={};keep.forEach((i,n)=>{if(old.picks[i]!==undefined)picks[n]=old.picks[i]});
   old.pos=Math.min(keep.filter(i=>i<old.pos).length,keep.length-1);
   old.ids=keep.map(i=>old.ids[i]);old.order=keep.map(i=>old.order[i]);old.picks=picks;
 }
}
