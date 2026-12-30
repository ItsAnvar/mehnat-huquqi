import cards from './durak-cards.mjs';
const number=n=>{let a=new Uint32Array(1);crypto.getRandomValues(a);return Math.floor(a[0]/4294967296*n)};
function shuffle(list){
 let a=list.slice();for(let i=a.length-1;i>0;i--){let j=number(i+1);[a[i],a[j]]=[a[j],a[i]]}return a;
}
const suits=[...new Set(cards.map(c=>c.suit))];
const byId=new Map(cards.map(c=>[c.id,c]));
const card=id=>byId.get(id);
const member=u=>({uid:u.id,name:u.name,photo:u.photo||null,hand:[],xp:0,help:true,bot:u.bot||false});
const levels={
 easy:{name:'Talaba',accuracy:50,min:4000,max:7000},
 normal:{name:'Advokat',accuracy:75,min:3000,max:5000},
 hard:{name:'Sudya',accuracy:90,min:2000,max:4000},
 expert:{name:'Professor',accuracy:98,min:1000,max:3000}
};
const valid=(v,msg='Yurish mumkin emas.')=>{if(!v)throw Error(msg)};
export function create(user,size=2){
 valid([2,3,4].includes(size));
 valid(cards.length>=19&&byId.size===cards.length&&new Set(cards.map(x=>x.answer.trim().toLowerCase())).size===cards.length,'Kartalar takrorlangan.');
 return {size,choices:[],players:[member(user)],phase:'wait',deck:[],out:[],table:[],log:[],order:[],round:0,turn:-1,until:0,rev:1};
}
// Virtual seats only live inside the game. No Telegram user or queue row is created.
export function deal(roster,size,level,now=Date.now()){
 valid(roster.length>0&&roster.length<=size&&new Set(roster.map(p=>p.id)).size===roster.length);
 const g=create(roster[0],size);
 for(const p of roster.slice(1))act(g,p,{op:'join'},now);
 if(roster.length<size){
   valid(Object.hasOwn(levels,level));
   for(let i=0;i<size-roster.length;i++){
     const name=levels[level].name+(size-roster.length>1?' '+(i+1):'');
     act(g,{id:'bot:'+i,name,bot:level},{op:'join'},now);
   }
 }
 return g;
}
function note(g,t){g.log.unshift(t);g.log.length=Math.min(5,g.log.length)}
function phase(g,kind,i,now){
 const level=levels[g.players[i].bot];
 g.turn=i;g.phase=kind;
 g.duration=level?level.min+number(level.max-level.min+1):(kind==='extra'?20000:45000);
 g.until=now+g.duration;
}
function next(g,i){
 for(let j=1;j<=g.size;j++){let k=(i+j)%g.size;if(g.players[k].hand.length)return k}
 return -1;
}
function begin(g,i,now){
 g.round++;g.attack=i;g.defend=next(g,i);g.offers=Array.from({length:g.size},(_,j)=>(i+j)%g.size).filter(k=>k!==g.defend);
 g.table=[];g.choices=[];g.disabled=[];g.empty=[];phase(g,'attack',i,now);
}
function join(g,user,now){
 valid(g.phase==='wait'&&g.players.length<g.size,'Xona band.');
 g.players.push(member(user));
 if(g.players.length<g.size)return;
 g.trump=suits[number(suits.length)];
 g.deck=shuffle(suits.flatMap(s=>shuffle(cards.filter(c=>c.suit===s)).slice(0,9).map(c=>c.id)));
 let bottom=g.deck.findIndex(id=>card(id).suit===g.trump);
 [g.deck[bottom],g.deck[0]]=[g.deck[0],g.deck[bottom]];
 for(let i=0;i<6;i++)for(const p of g.players)p.hand.push(g.deck.pop());
 begin(g,number(g.size),now);note(g,'O‘yin boshlandi. Har bir o‘yinchida 6 ta karta.');
}
function legal(g,id){
 return g.phase==='attack'||g.phase==='extra'&&(card(id).suit===g.trump||g.table.some(x=>card(x.id).suit===card(id).suit));
}
function ask(g,id,now){
 const p=g.players[g.turn],target=card(id);
 valid(p.hand.includes(id)&&legal(g,id)&&g.table.length<6);
 p.hand.splice(p.hand.indexOf(id),1);g.table.push({id,from:g.turn});
 const h=g.players[g.defend].hand;
 // Only the answer slots are capped. Other cards remain in the player's hand.
 const count=Math.min(6,h.length);
 g.choices=shuffle([id,...shuffle(target.distractors).slice(0,count-1)]);
 g.disabled=[];
 delete g.pair;
 phase(g,'defend',g.defend,now);
}
function settle(g,take,now){
 const d=g.defend;
 for(const part of g.table){
   if(take&&!part.closed)g.players[d].hand.push(part.id);else g.out.push(part.id);
 }
 note(g,take?(g.players[d].uid==='local'?'Siz ochiq savolni oldingiz.':g.players[d].name+' ochiq savolni oldi.'):'Bito · '+g.table.length+' ta savol yopildi.');
 const fill=[...g.offers,d];
 for(const k of fill){
   const h=g.players[k].hand;while(h.length<6&&g.deck.length)h.push(g.deck.pop());
 }
 g.table=[];g.choices=[];g.disabled=[];
 // When the stock is exhausted, rank players in the order they emptied their hands.
 if(!g.deck.length){
   for(const k of [...g.empty,...fill])if(!g.players[k].hand.length&&!g.order.includes(k))g.order.push(k);
   if(g.order.length>=g.size-1){
     g.loser=g.players.findIndex(p=>p.hand.length>0);
     g.phase='end';g.turn=-1;g.until=0;return;
   }
 }
 g.empty=[];
 begin(g,take&&g.players[g.attack].hand.length?g.attack:!g.players[d].hand.length?next(g,d):d,now);
}
function offer(g,start,now){
 if(g.table.length<6&&g.players[g.defend].hand.length){
   for(const i of start){
     g.phase='extra';
     if(g.players[i].hand.some(id=>legal(g,id))){phase(g,'extra',i,now);return}
   }
 }
 settle(g,false,now);
}
function pass(g,now){
 if(g.phase==='defend')return settle(g,true,now);
 if(g.phase==='extra')return offer(g,g.offers.slice(g.offers.indexOf(g.turn)+1),now);
 valid(g.phase==='attack');note(g,'Yurish vaqti tugadi.');begin(g,g.defend,now);
}
// Keep the displayed answers for a defence already underway during deployment.
// Older tables may still contain numeric card IDs for all choices.
function optionText(choice){return typeof choice==='string'?choice:card(choice).answer}
function options(g){return g.choices??g.players[g.defend].hand.map(id=>g.pair[id])}
// Decisions use the bot's cards and public table only. Its answer can be
// wrong only when a legal distractor is actually available.
function botCommand(g){
 const player=g.players[g.turn],level=levels[player.bot];
 const play=index=>({op:'play',index,rev:g.rev});
 if(g.phase==='defend'){
   const choices=options(g),right=choices.indexOf(g.table.at(-1).id);
   const wrong=choices.map((_,i)=>i).filter(i=>i!==right&&!g.disabled.includes(i));
   return play(!wrong.length||number(100)<level.accuracy?right:wrong[number(wrong.length)]);
 }
 const hand=player.hand;
 const eligible=hand.map((id,i)=>i).filter(i=>legal(g,hand[i]));
 const ordinary=eligible.filter(i=>card(hand[i]).suit!==g.trump);
 if(g.phase==='extra'&&g.deck.length&&!ordinary.length&&hand.length>1)return {op:'pass',rev:g.rev};
 const pool=ordinary.length?ordinary:eligible;
 if(player.bot==='easy')return play(pool[number(pool.length)]);
 // Prefer a suit we can follow up with in the same round.
 const count=i=>hand.filter(id=>card(id).suit===card(hand[i]).suit).length;
 const max=Math.max(...pool.map(count)),best=pool.filter(i=>count(i)===max);
 return play(best[number(best.length)]);
}
export function act(g,u,cmd,now=Date.now()){
 const i=g.players.findIndex(p=>p.uid===u.id);
 if(i<0){
   valid(cmd.op==='join','Xona topilmadi.');join(g,u,now);g.rev++;return true;
 }
 if(cmd.op!=="leave"&&g.until&&g.until<=now){
   if(!g.players[g.turn].bot){pass(g,now);g.rev++;return true}
   // One scheduled move per revision, even when several clients poll at once.
   cmd=botCommand(g);
   return applyMove(g,g.turn,cmd,now);
 }
 if(['poll','join'].includes(cmd.op))return false;
 return applyMove(g,i,cmd,now);
}
function applyMove(g,i,cmd,now){
 valid(cmd.rev===g.rev,'Stol yangilandi.');valid(g.phase!=='end','Partiya tugagan.');
 if(cmd.op==='leave'){
   if(g.phase==='wait')g.players.splice(i,1);
   else{g.phase='end';g.left=i;g.turn=-1;g.until=0}
   g.rev++;return true;
 }
 valid(i===g.turn);
 const p=g.players[i];g.empty??=[];
 if(cmd.op==='play'){
   valid(Number.isInteger(cmd.index)&&cmd.index>=0&&cmd.index<p.hand.length);
   if(g.phase==='defend'){
     valid(cmd.index<options(g).length&&!g.disabled.includes(cmd.index));
     const last=g.table.at(-1),ok=options(g)[cmd.index]===last.id;
     if(ok){
       last.closed=true;g.choices=[];g.out.push(p.hand.splice(cmd.index,1)[0]);if(!p.hand.length)g.empty.push(i);
       p.xp+=10;note(g,p.name+' · +10 XP · '+card(last.id).answer+' · '+card(last.id).source);g.disabled=[];
       offer(g,g.offers,now);
     }else{
       settle(g,true,now);
       note(g,'To‘g‘ri javob: '+card(last.id).answer+' · '+card(last.id).source);
     }
   }else{
     ask(g,p.hand[cmd.index],now);if(!p.hand.length&&g.phase==='defend')g.empty.push(i);
   }
 }else if(cmd.op==='help'){
   valid(g.phase==='defend'&&p.help&&p.hand.length>2);
   p.help=false;g.disabled=shuffle(options(g).map((_,j)=>j).filter(j=>options(g)[j]!==g.table.at(-1).id)).slice(1);
 }else if(cmd.op==='pass'){valid(g.phase==='defend'||g.phase==='extra');pass(g,now)}
 else valid(false);
 g.rev++;return true;
}
export function view(g,u,now=Date.now()){
 const me=g.players.findIndex(p=>p.uid===u.id);valid(me>=0);
 const self=g.players[me],moving=me===g.turn,answering=moving&&g.phase==='defend';
 return {me,turn:g.turn,phase:g.phase,rev:g.rev,round:g.round,stock:g.deck.length,trump:g.trump,
   left:g.left,loser:g.loser,order:g.order,log:g.log,ms:Math.max(0,g.until-now),attack:g.attack,defend:g.defend,
   duration:g.duration,players:g.players.map(p=>({name:p.name,photo:p.photo||null,count:p.hand.length,xp:p.xp,bot:p.bot||false})),
   table:g.table.map(({id,closed,from})=>({suit:card(id).suit,question:card(id).question,source:closed?card(id).source:null,answer:closed?card(id).answer:null,from})),
   help:answering&&self.help&&self.hand.length>2,
   hand:(answering?self.hand.slice(0,options(g).length):self.hand).map((id,j)=>({suit:answering?card(g.table.at(-1).id).suit:card(id).suit,
     text:answering?optionText(options(g)[j]):card(id).question,enabled:moving&&(answering?!g.disabled.includes(j):legal(g,id))}))};
}
