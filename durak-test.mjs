import assert from 'node:assert/strict';
import cards from './durak-cards.mjs';
import {create,act,view} from './durak-engine.mjs';
const users=['A','B','C'].map(id=>({id,name:id}));
let g,now=1;
function init(){
 g=create(users[0]);
 for(let i=1;i<3;i++)act(g,users[i],{op:'join'},now);
 assert.equal(g.deck.length,18);assert.deepEqual(g.players.map(p=>p.hand.length),[6,6,6]);
 assert.throws(()=>act(g,{id:'4'},{op:'join'},now));
}
const turn=(op,index)=>act(g,users[g.turn],{op,index,rev:g.rev},now);
const correct=()=>g.choices.indexOf(g.table.at(-1).id);
function check(){
 const ids=[...g.table.map(x=>x.id),...g.out,...g.deck,...g.players.flatMap(p=>p.hand)];
 assert.equal(ids.length,36);assert.equal(new Set(ids).size,36);
 assert(g.table.length<=6);
 for(let i=0;i<3;i++)assert(view(g,users[i],now).players.every(p=>!p.hand&&!p.uid));
 if(g.phase==='defend'){
  assert.equal(g.choices.length,g.players[g.defend].hand.length);
  assert.equal(new Set(g.choices).size,g.choices.length);assert(correct()>=0);
 }
}
init();turn('play',0);const id=g.table[0].id,d=g.defend;
turn('help');assert.equal(g.disabled.length,4);assert(!g.disabled.includes(correct()));
turn('play',(correct()+1)%6===correct()?0:g.choices.findIndex((x,i)=>x!==id&&!g.disabled.includes(i)));
assert(g.players[d].hand.includes(id));check();
init();turn('play',0);const defender=g.defend;now=g.until+1;act(g,users[0],{op:'poll'},now);assert.equal(g.players[defender].hand.length,7);check();
for(let i=0;i<100;i++){
 init();let n=0;
 while(g.phase!=='end'&&n++<500){
   check();const player=g.players[g.turn];
   if(g.phase==='defend')turn('play',n%7===0&&player.hand.length>1?(correct()+1)%player.hand.length:correct());
   else if(g.phase==='extra'&&n%3===0)turn('pass');
   else turn('play',view(g,users[g.turn],now).hand.findIndex(x=>x.enabled));
 }
 check();assert.equal(g.phase,'end');assert.equal(g.deck.length,0);assert(g.order.length>=2);
 assert.equal(g.players.filter(p=>p.hand.length>0).length,g.loser<0?0:1);
}
console.log('100 ta partiya, kozir, vaqt, pas, 50/50, ko‘tarish va maxfiylik sinovlari o‘tdi.')
