const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function bounded(v,n=0){
  if(n>10)return false;
  if(v===null||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isSafeInteger(v)&&v>=0;
  if(typeof v==='string')return /^[\p{L}\p{N} _.,:/‘’'–-]{0,120}$/u.test(v);
  return typeof v==='object'&&Object.keys(v).length<=700&&Object.entries(v).every(([k,x])=>
    /^[a-zA-Z0-9_:.-]{1,100}$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&bounded(x,n+1));
}
const list=v=>Array.isArray(v)&&v.every(x=>typeof x==='string')&&new Set(v).size===v.length;
const dict=(v,test)=>record(v)&&Object.values(v).every(test);
const attempt=v=>record(v)&&Number.isSafeInteger(v.attempts)&&typeof v.resolved==='boolean';
function sim(v){
  return record(v)&&Number.isSafeInteger(v.currentStageIndex)&&v.currentStageIndex<12&&
    typeof v.finished==='boolean'&&typeof v.virtualTime==='string'&&list(v.completedStageIds)&&v.completedStageIds.length<=12&&
    list(v.folderDocIds)&&list(v.evidenceIds)&&dict(v.stageAttempts,attempt)&&dict(v.optionOrders,list);
}
export function validJph(v){
  if(!record(v)||v.schemaVersion!==1||!['dark','light'].includes(v.theme)||![0.9,1,1.15,1.3].includes(v.docZoom))return false;
  const {docZoom,...rest}=v;
  return bounded(rest)&&sim(v.simFull)&&dict(v.simSingle,sim)&&
    record(v.tests)&&dict(v.tests.attempts,attempt)&&list(v.tests.wrongIds)&&dict(v.tests.optionOrders,list)&&
    record(v.cases)&&record(v.evidence)&&dict(v.evidence.cards,attempt)&&
    (!v.evidence.sufficiency||attempt(v.evidence.sufficiency))&&
    dict(v.errorSpot,e=>attempt(e)&&list(e.foundSegmentIds)&&list(e.wrongSegmentIds)&&list(e.foundMissingIds))&&
    [v.authority,v.deadlines,v.sequences,v.status,v.factChange].every(m=>dict(m,attempt));
}
