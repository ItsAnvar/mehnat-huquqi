const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const bool=x=>typeof x==='boolean';
const list=(x,n,test)=>Array.isArray(x)&&x.length<=n&&x.every(test);
const dict=(x,n,test)=>obj(x)&&Object.keys(x).length<=n&&Object.entries(x).every(([k,v])=>test(k,v));
const topic=k=>typeof k==='string'&&/^u(0[1-9]|[12]\d|3[01])$/.test(k);
const exercise=k=>typeof k==='string'&&topic(k.slice(0,3))&&/^u\d\d[eiqt]\d{2,3}$/.test(k);
const flags=x=>obj(x)&&num(x.attempts)&&bool(x.firstCorrect)&&bool(x.lastCorrect);
function record(k,v){
  return exercise(k)&&obj(v)&&v.id===k&&v.topicId===k.slice(0,3)&&
    ['single_choice','cloze','changed_fact','compare','investigator_error'].includes(v.type)&&
    list(v.skills,10,s=>typeof s==='string'&&/^[a-z_]{1,32}$/.test(s))&&
    [v.attempts,v.assistedCount,v.firstAttemptAt,v.lastAttemptAt,v.maxScore].every(n=>num(n))&&num(v.lastScore,v.maxScore)&&
    [v.firstAttemptCorrect,v.lastAttemptCorrect,v.mistakeActive].every(bool)&&
    (!Object.hasOwn(v,'stepHistory')||dict(v.stepHistory,32,(id,s)=>/^[\w:-]{1,64}$/.test(id)&&flags(s)));
}
function exam(v){
  return obj(v)&&typeof v.id==='string'&&v.id.length<=64&&[v.startedAt,v.finishedAt,v.endAt].every(n=>num(n))&&
    num(v.totalQuestions,620)&&num(v.correctCount,v.totalQuestions)&&num(v.percent,100)&&bool(v.passed)&&
    ['manual','timeout'].includes(v.reason)&&list(v.wrongIds,v.totalQuestions,exercise)&&
    dict(v.topicBreakdown,31,(k,t)=>topic(k)&&obj(t)&&num(t.total,620)&&num(t.correct,t.total));
}
function caseRecord(k,v){
  const roots=[0,3,3,3,2,3,3,2,3,2,2,3,3,2][k];
  const indices=(a,n)=>list(a,n,i=>num(i,n-1))&&new Set(a).size===a.length;
  return Number.isInteger(roots)&&roots>0&&obj(v)&&indices(v.found,roots)&&indices(v.hints,roots)&&
    indices(v.misses,2048)&&num(v.step,roots*4)&&list(v.answers,roots*4,i=>num(i,3))&&
    list(v.wrong,roots*4,a=>a===null||indices(a,4));
}
function safe(x,depth=0){
  if(depth>9)return false;
  if(x===null||bool(x)||num(x))return true;
  if(typeof x==='string')return x.length<=512;
  if(Array.isArray(x))return x.every(v=>safe(v,depth+1));
  return obj(x)&&Object.entries(x).every(([k,v])=>/^[\w:-]{1,64}$/.test(k)&&!['__proto__','prototype','constructor'].includes(k)&&safe(v,depth+1));
}
export function validJinoyat(p){
  if(!obj(p)||p.subject!=='jinoyat'||p.version!==1||!num(p.updatedAt)||!safe(p))return false;
  if(!Object.keys(p).every(k=>['subject','version','updatedAt','exercises','caseV1','specialModes','examHistory','lastLocation'].includes(k)))return false;
  const l=p.lastLocation;
  return dict(p.exercises,620,record)&&dict(p.specialModes,0,()=>false)&&list(p.examHistory,50,exam)&&
    (p.caseV1===undefined||dict(p.caseV1,13,caseRecord))&&
    (l===undefined||(obj(l)&&['umumiy','maxsus'].includes(l.partId)&&typeof l.label==='string'&&
      typeof l.topicId==='string'&&/^[um]\d{2}$/.test(l.topicId)&&(!l.exerciseId||exercise(l.exerciseId))));
}
