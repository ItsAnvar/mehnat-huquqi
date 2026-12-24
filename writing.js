function createWriting({ctx,api,local}){
  const token=ctx.login?.token;
  const prefix=(token?ctx.key:'mh.uz.v1')+'.writing.';
  const sending=new Map();
  function saved(){
    try{
      return Object.keys(localStorage).filter(k=>k.startsWith(prefix))
        .map(k=>local.read(k)).filter(e=>e&&typeof e.uid==='string'&&typeof e.text==='string');
    }catch{return []}
  }
  function send(entry){
    if(sending.has(entry.uid))return sending.get(entry.uid);
    const task=api('writing',{entry},token).then(r=>{
      if(r.uid!==entry.uid)return false;
      local.remove(prefix+entry.uid);
      return true;
    }).catch(()=>false).finally(()=>sending.delete(entry.uid));
    sending.set(entry.uid,task);
    return task;
  }
  async function retry(){
    for(const entry of saved())if(!await send(entry))break;
  }
  if(token){
    window.addEventListener('online',retry);
    retry();
  }
  async function put(id,text){
    if(!/^(q(?:[1-9]\d?|1\d\d|200)|c(?:[1-9]\d?|100))$/.test(id)||
      typeof text!=='string'||!text.trim()||text.length>12000||text.includes('\0'))
      throw new Error('Savol va javobni tekshiring. Javob uzunligi 12 000 belgigacha bo‘lishi mumkin.');
    const uid=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    const entry={id,text,time:Date.now(),uid};
    const stored=local.put(prefix+uid,entry);
    const pending=!!token&&!await send(entry);
    if(!stored&&(!token||pending))throw new Error('Javob saqlanmadi. Qurilma xotirasini va internetni tekshiring.');
    return {...entry,pending};
  }
  let offline=false;
  async function list(){
    const entries=new Map(saved().map(e=>[e.uid,{...e,pending:!!token}]));
    offline=false;
    if(token)try{
      if(entries.size)await retry();
      let before;
      do{
        const page=await api('writing',{before},token);
        for(const e of page.entries)entries.set(e.uid,{...e,pending:false});
        before=page.before;
      }while(before);
    }catch{offline=true}
    return [...entries.values()].sort((a,b)=>b.time-a.time);
  }
  return {put,list,get offline(){return offline}};
}
