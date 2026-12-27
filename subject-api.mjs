// Notariat mashqlarining lpNormalizeState qaytaradigan shakli.
// XP shaxsiy natija; server bu qiymat bilan ruxsat yoki reyting bermaydi.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const shape=(x,fields)=>object(x)&&Object.keys(x).length===fields.length&&fields.every(f=>Object.hasOwn(x,f));
const modules={tests:'test',audit:'audit',simulator:'sim',competency:'comp',deadlines:'dead',algorithm:'algo',blitz:'blitz'};
const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s);
const key=(module,s)=>typeof s==='string'&&s.startsWith(modules[module]+':')&&safeId(s.slice(modules[module].length+1));
const ids=(a,test=safeId)=>Array.isArray(a)&&a.length<=512&&a.every(test)&&new Set(a).size===a.length;
function validModules(p){
  // Avvalgi olti bo‘limli natijalar ham qabul qilinadi.
  if(!shape(p,Object.keys(modules).filter(k=>k!=='tests'||Object.hasOwn(p,'tests'))))return false;
  for(const [module,item] of Object.entries(p)){
    if(module==='tests'){
      if(!shape(item,['completed','answers'])||!ids(item.completed,n=>natural(n)&&n>=1&&n<=45)||
         !Array.isArray(item.answers)||item.answers.length>45||!item.answers.every(i=>natural(i)&&i<4))return false;
      continue;
    }
    if(module==='blitz'){
      if(!shape(item,['bestScore','bestAccuracy','plays'])||!natural(item.bestScore)||!natural(item.plays)||
         !Number.isFinite(item.bestAccuracy)||item.bestAccuracy<0||item.bestAccuracy>100)return false;
      continue;
    }
    const lists=module==='audit'?['foundErrors','checkedClean']:['completed'];
    if(!shape(item,[...lists,'rewardedKeys'])||!lists.every(field=>ids(item[field]))||
       !ids(item.rewardedKeys,s=>key(module,s)))return false;
  }
  return true;
}
const textFields=['moduleLabel','question','yourAnswer','correctAnswer','article','explanation'];
function validMistake(m){
  return shape(m,['id','subjectId','module','timestamp',...textFields])&&m.subjectId==='notariat'&&
    typeof m.module==='string'&&Object.hasOwn(modules,m.module)&&key(m.module,m.id)&&natural(m.timestamp)&&
    textFields.every(field=>typeof m[field]==='string'&&m[field].length<=4096&&!m[field].includes('\0'));
}
export function validNotariat(data){
  if(!shape(data,['activeSubject','subjects','xp','level','streak','lastActiveDate','theme','mistakes'])||
     data.activeSubject!=='notariat'||!object(data.subjects)||!['dark','light'].includes(data.theme)||
     !natural(data.xp)||data.level!==Math.floor(data.xp/150)+1||!natural(data.streak)||
     typeof data.lastActiveDate!=='string'||!/^([0-9]{4}-[0-9]{2}-[0-9]{2})?$/.test(data.lastActiveDate))return false;
  if(Object.keys(data.subjects).some(k=>k!=='notariat'||!validModules(data.subjects[k])))return false;
  return Array.isArray(data.mistakes)&&data.mistakes.length<=120&&data.mistakes.every(validMistake);
}
