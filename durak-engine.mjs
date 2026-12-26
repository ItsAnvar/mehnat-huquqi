import cards from './durak-cards.mjs';
const number=n=>{let a=new Uint32Array(1);crypto.getRandomValues(a);return Math.floor(a[0]/4294967296*n)};
function shuffle(list){
 let a=list.slice();for(let i=a.length-1;i>0;i--){let j=number(i+1);[a[i],a[j]]=[a[j],a[i]]}return a;
}
const suits=[...new Set(cards.map(c=>c.suit))];
const byId=new Map(cards.map(c=>[c.id,c]));
const card=id=>byId.get(id);
const member=u=>({uid:u.id,name:u.name,hand:[],xp:0,help:true});
const valid=(v,msg='Yurish mumkin emas.')=>{if(!v)throw Error(msg)};
export function create(user,size=2){
 valid([2,3,4].includes(size));
 valid(cards.length>=19&&byId.size===cards.length&&new Set(cards.map(x=>x.answer.trim().toLowerCase())).size===cards.length,'Kartalar takrorlangan.');
 return {size,pair:{},players:[member(user)],phase:'wait',deck:[],out:[],table:[],log:[],order:[],round:0,turn:-1,until:0,rev:1};
}
function note(g,t){g.log.unshift(t);g.log.length=Math.min(5,g.log.length)}
function phase(g,kind,i,now){
 g.turn=i;g.phase=kind;g.until=now+(kind==='extra'?20000:45000);
}
function next(g,i){
 for(let j=1;j<=g.size;j++){let k=(i+j)%g.size;if(g.players[k].hand.length)return k}
 return -1;
}
function begin(g,i,now){
 g.round++;g.attack=i;g.defend=next(g,i);g.offers=Array.from({length:g.size},(_,j)=>(i+j)%g.size).filter(k=>k!==g.defend);
 g.table=[];g.disabled=[];g.empty=[];phase(g,'attack',i,now);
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
 // Pair the initial hands independently of the stock. Stock pairs stay fixed too.
 const pair=(a,b)=>{g.pair[a]=b;g.pair[b]=a};
 for(let i=0;i<g.size;i++){
   const nextHand=g.players[(i+1)%g.size].hand;
   for(let j=0;j<3;j++)pair(g.players[i].hand[j],nextHand[3+j]);
 }
 for(const p of g.players)p.hand=shuffle(p.hand);
 for(let j=0;j<g.deck.length;j+=2)pair(g.deck[j],g.deck[j+1]);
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
 const other=g.pair[id];
 if(!h.includes(other)){
   const defender=g.players[g.defend].name;
   settle(g,true,now);
   note(g,defender+'da javob kartasi yo‘q. Savol qo‘lga o‘tdi. '+target.question+' — '+target.answer+' · '+target.source);
   return;
 }
 phase(g,'defend',g.defend,now);
}
function settle(g,take,now){
 const d=g.defend;
 for(const part of g.table){
   if(take&&!part.closed)g.players[d].hand.push(part.id);else g.out.push(part.id);
 }
 note(g,take?g.players[d].name+' ochiq savolni oldi.':'Bito · '+g.table.length+' ta savol yopildi.');
 const fill=[...g.offers,d];
 for(const k of fill){
   const h=g.players[k].hand;while(h.length<6&&g.deck.length)h.push(g.deck.pop());
 }
 g.table=[];g.disabled=[];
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
export function act(g,u,cmd,now=Date.now()){
 const i=g.players.findIndex(p=>p.uid===u.id);
 if(i<0){
   valid(cmd.op==='join','Xona topilmadi.');join(g,u,now);g.rev++;return true;
 }
 if(cmd.op!=="leave"&&g.until&&g.until<=now){pass(g,now);g.rev++;return true}
 if(['poll','join'].includes(cmd.op))return false;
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
     valid(!g.disabled.includes(cmd.index));
     const last=g.table.at(-1),ok=p.hand[cmd.index]===g.pair[last.id];
     if(ok){
       last.closed=true;g.out.push(p.hand.splice(cmd.index,1)[0]);if(!p.hand.length)g.empty.push(i);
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
   p.help=false;g.disabled=shuffle(p.hand.map((_,j)=>j).filter(j=>p.hand[j]!==g.pair[g.table.at(-1).id])).slice(1);
 }else if(cmd.op==='pass'){valid(g.phase==='defend'||g.phase==='extra');pass(g,now)}
 else valid(false);
 g.rev++;return true;
}
export function view(g,u,now=Date.now()){
 const me=g.players.findIndex(p=>p.uid===u.id);valid(me>=0);
 const self=g.players[me],moving=me===g.turn,answering=moving&&g.phase==='defend';
 return {me,turn:g.turn,phase:g.phase,rev:g.rev,round:g.round,stock:g.deck.length,trump:g.trump,
   left:g.left,loser:g.loser,order:g.order,log:g.log,ms:Math.max(0,g.until-now),attack:g.attack,defend:g.defend,
   players:g.players.map(p=>({name:p.name,count:p.hand.length,xp:p.xp})),
   table:g.table.map(({id,closed,from})=>({suit:card(id).suit,question:card(id).question,source:closed?card(id).source:null,answer:closed?card(id).answer:null,from})),
   help:answering&&self.help&&self.hand.length>2,
   hand:self.hand.map((id,j)=>({suit:answering?card(g.pair[id]).suit:card(id).suit,
     text:answering?card(g.pair[id]).answer:card(id).question,back:answering?card(id).question:card(g.pair[id]).answer,enabled:moving&&(answering?!g.disabled.includes(j):legal(g,id))}))};
}
