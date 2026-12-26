import assert from 'node:assert/strict';
import {create,act,view} from './durak-engine.mjs';
import cards from './durak-cards.mjs';
const users=Array.from({length:4},(_,i)=>({id:String(i),name:'Sinov '+i}));
const answer=id=>cards.find(c=>c.id===id).answer;
for(const size of [2,3,4]){
 let taken=0,closed=0;
 for(let n=0;n<100;n++){
  const g=create(users[0],size);
  for(let i=1;i<size;i++)act(g,users[i],{op:'join'},1);
  assert.equal(g.deck.length,36-size*6);

  const check=()=>{
    const ids=[...g.deck,...g.out,...g.players.flatMap(p=>p.hand),...g.table.map(t=>t.id)];
    assert.equal(ids.length,36);assert.equal(new Set(ids).size,36);
  };
  for(let j=0;g.phase!=='end'&&j<500;j++){
   check();
   const u=users[g.turn],v=view(g,u,2),p=g.players[g.turn],d=g.players[g.defend];
   assert(v.players.every(x=>!x.hand&&!x.uid));
   if(g.phase==='defend'){
     const target=g.table.at(-1).id,index=g.choices.indexOf(target);
     assert.equal(g.choices.length,p.hand.length);
     assert.equal(new Set(v.hand.map(c=>c.text)).size,p.hand.length);
     assert.deepEqual(view(g,u,3).hand,v.hand);
     assert(index>=0);assert.equal(v.hand[index].text,answer(target));
     assert.equal(v.hand.filter(c=>c.text===answer(target)).length,1);
     if(j===1&&n%2===0){
       act(g,u,{op:'play',index:(index+1)%p.hand.length,rev:g.rev},2);
       assert(p.hand.includes(target));taken++;continue
     }
     const used=p.hand[index];
     if(v.help){act(g,u,{op:'help',rev:g.rev},2);assert(!g.disabled.includes(index))}
     act(g,u,{op:'play',index,rev:g.rev},2);closed++;
     assert(g.out.includes(used));
   }else{
     const index=v.hand.findIndex(x=>x.enabled),id=p.hand[index];
     assert(index>=0);assert(!('back' in v.hand[index]));
     act(g,u,{op:'play',index,rev:g.rev},2);
     assert.equal(g.phase,'defend');
   }
  }
  check();assert.equal(g.phase,'end');assert(g.order.length>=size-1);assert.equal(g.deck.length,0);
 }
 assert(taken&&closed);console.log(size,'o‘yinchi · 100 partiya',taken,closed);
}
