function record(value){
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function safe(value,depth=0){
  if(depth>6)return false;
  if(value===null||typeof value==='boolean')return true;
  if(typeof value==='number')return Number.isSafeInteger(value)&&value>=0;
  if(typeof value==='string')return /^[a-zA-Z0-9:_.-]{0,100}$/.test(value);
  return Object.keys(value).length<=200 && Object.entries(value).every(([key,item])=>
    /^[a-zA-Z0-9:.-]{1,100}$/.test(key)&& !Object.hasOwn(Object.prototype,key)&&safe(item,depth+1));
}
export function validMamuriy(data){
  if(!record(data)||data.schemaVersion!==1||!safe(data))return false;
  if(!record(data.attempts)||!record(data.mistakes)||!record(data.decisionProgress))return false;
  const session=data.quizSession;
  if(session!==null&&!(record(session)&&Array.isArray(session.questionIds)&&record(session.shuffledOptionIds)&&record(session.answers)&&Number.isInteger(session.currentIndex)))return false;
  return [data.attempts,data.mistakes].every(map=>Object.entries(map).every(([key,item])=>
    record(item)&&key===item.kind+':'+item.itemId&&item.itemId!=='orig-064'));
}
