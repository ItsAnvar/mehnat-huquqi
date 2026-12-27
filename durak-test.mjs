import assert from 'node:assert/strict';
import {create,act,view,deal} from './durak-engine.mjs';
import cards from './durak-cards.mjs';
for(const c of cards){
 assert.equal(c.distractors.length,6);
 const unique=new Set([c.answer,...c.distractors].map(x=>x.trim().toLowerCase()));
 assert.equal(unique.size,7);assert(!unique.has(''));
}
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
     assert.equal(g.choices.length,Math.min(p.hand.length,6));
     assert.equal(new Set(v.hand.map(c=>c.text)).size,g.choices.length);
     const pool=cards.find(c=>c.id===target).distractors;
     assert(v.hand.every(c=>c.text===answer(target)||pool.includes(c.text)));
     assert.equal(v.players[v.me].count,p.hand.length);
     if(p.hand.length>6)assert.throws(()=>act(g,u,{op:'play',index:6,rev:g.rev},2));
     assert.deepEqual(view(g,u,3).hand,v.hand);
     assert(index>=0);assert.equal(v.hand[index].text,answer(target));
     assert.equal(v.hand.filter(c=>c.text===answer(target)).length,1);
     if(j===1&&n%2===0){
       act(g,u,{op:'play',index:(index+1)%v.hand.length,rev:g.rev},2);
       assert(p.hand.includes(target));taken++;continue
     }
     const used=p.hand[index];
     if(v.help){act(g,u,{op:'help',rev:g.rev},2);assert(!g.disabled.includes(index));assert.equal(view(g,u,3).hand.filter(c=>c.enabled).length,2)}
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

for(const target of cards){
 const g=create(users[0],2);
 act(g,users[1],{op:'join'},1);
 const a=g.players[g.turn],d=g.players[g.defend];
 const rest=cards.map(c=>c.id).filter(id=>id!==target.id).slice(0,35);
 a.hand=[target.id,...rest.splice(0,5)];d.hand=rest.splice(0,7);g.deck=rest;
 const reserve=d.hand[6],u=users[g.defend];
 act(g,users[g.turn],{op:'play',index:0,rev:g.rev},2);
 const v=view(g,u,3);
 assert.equal(v.hand.length,6);
 assert.equal(v.players[v.me].count,7);
 assert.equal(v.hand.filter(c=>c.text===target.answer).length,1);
 assert(v.hand.every(c=>c.text===target.answer||target.distractors.includes(c.text)));
 assert.throws(()=>act(g,u,{op:'play',index:6,rev:g.rev},4));
 act(g,u,{op:'help',rev:g.rev},5);
 const left=view(g,u,5).hand.filter(c=>c.enabled);
 assert.equal(left.length,2);assert(left.some(c=>c.text===target.answer));
 act(g,u,{op:'play',index:g.choices.indexOf(target.id),rev:g.rev},6);
 assert(d.hand.includes(reserve));assert.equal(d.hand.length,6);
}
console.log('Barcha kartalar · 7 karta, 6 variant, 50/50 va saqlangan karta OK');

// Play through complete bot games using the same poll path as the Worker.
const levels={easy:[4000,7000],normal:[3000,5000],hard:[2000,4000],expert:[1000,3000]};
assert.throws(()=>deal([users[0]],2,'unknown'));
for(const [level,[min,max]] of Object.entries(levels)){
 let moves=0;
 for(const size of [2,3,4])for(let run=0;run<50;run++){
   let time=2000;
   const roster=users.slice(0,1+run%(size-1));
   const g=deal(roster,size,level,time);
   const first=view(g,users[0],time);
   assert.equal(first.players.filter(p=>p.bot).length,size-roster.length);
   assert(first.players.every(p=>p.count===6&&!p.uid&&!p.hand));
   for(let step=0;g.phase!=='end'&&step<500;step++){
     const rev=g.rev,turn=g.turn;
     const player=g.players[turn];
     if(player.bot){
       assert(g.until-time>=min&&g.until-time<=max);
       assert.equal(act(g,users[0],{op:'poll'},g.until-1),false);
       assert.throws(()=>act(g,users[0],{op:'play',index:0,rev},g.until-1));
       time=g.until;
       assert(act(g,users[0],{op:'poll'},time));
       assert.equal(act(g,users[0],{op:'poll'},time),false);
       moves++;
     }else{
       const v=view(g,users[turn],time);
       const index=g.phase==='defend'?g.choices.indexOf(g.table.at(-1).id):v.hand.findIndex(c=>c.enabled);
       assert(index>=0);
       act(g,users[turn],{op:'play',index,rev},++time);
     }
     assert.equal(g.rev,rev+1);
     const all=[...g.deck,...g.out,...g.players.flatMap(p=>p.hand),...g.table.map(t=>t.id)];
     assert.equal(all.length,36);assert.equal(new Set(all).size,36);
   }
   assert.equal(g.phase,'end');assert(g.order.length>=size-1);
 }
 assert(moves>0);
 console.log(level,'· 150 partiya, bot yurishlari:',moves);
}
