import {create,act,view} from './durak-engine.mjs';
const ready=new WeakSet();
const queueLife=30000,gameLife=2*3600000;
export async function matchmaking({db,sql,id,body,reply,err,time=Date.now()}){
 const op=body.op;
 if(!['start','poll','cancel','leave','play','pass','help','finish'].includes(op))return err(400);
 if(!ready.has(db)){
   await db.batch([
    sql('CREATE TABLE IF NOT EXISTS hd_queue(uid TEXT PRIMARY KEY,joined INTEGER,seen INTEGER,room TEXT)'),
    sql('CREATE TABLE IF NOT EXISTS hd_rooms(room TEXT PRIMARY KEY,rev INTEGER,updated INTEGER,state TEXT)')]);
   ready.add(db);
 }
 const getSeat=()=>sql('SELECT q.room,q.seen,r.rev,r.state,r.updated FROM hd_queue q LEFT JOIN hd_rooms r ON r.room=q.room WHERE q.uid=?',id).first();
 const user={id};
 const idle=()=>reply({phase:'idle'});
 if(op==='start'){
   await db.batch([
    sql('DELETE FROM hd_rooms WHERE updated<?',time-gameLife),
    sql('DELETE FROM hd_queue WHERE (room IS NULL AND seen<?) OR (room IS NOT NULL AND NOT EXISTS (SELECT 1 FROM hd_rooms r WHERE r.room=hd_queue.room))',time-queueLife),
    sql('INSERT INTO hd_queue(uid,joined,seen) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET seen=excluded.seen',id,time,time)]);
 }
 if(op==='cancel')await sql('DELETE FROM hd_queue WHERE uid=? AND room IS NULL',id).run();
 let seat=await getSeat();
 if(!seat)return idle();
 if(!seat.room){
   if(!['start','poll'].includes(op)||seat.seen<time-queueLife)return idle();
   if(time-seat.seen>6000)await sql('UPDATE hd_queue SET seen=? WHERE uid=? AND room IS NULL',time,id).run();
   const roster=(await sql(`SELECT q.uid AS id,coalesce(nullif(json_extract(u.profile,'$.telegramName'),''),'Talaba') AS name
     FROM hd_queue q JOIN users u ON u.id=q.uid WHERE q.room IS NULL AND q.seen>=? ORDER BY q.joined,q.rowid LIMIT 3`,time-queueLife).all()).results;
   if(roster.length===3){
     const room=crypto.randomUUID(),ids=roster.map(x=>x.id);
     const state=create(roster[0]);
     for(const p of roster.slice(1))act(state,p,{op:'join'},time);
     // Both statements commit together. A competing request cannot seat a player twice.
     await db.batch([
       sql(`INSERT INTO hd_rooms(room,rev,updated,state) SELECT ?,?,?,? WHERE
        (SELECT count(*) FROM hd_queue WHERE uid IN (?,?,?) AND room IS NULL AND seen>=?)=3`,room,state.rev,time,JSON.stringify(state),...ids,time-queueLife),
       sql('UPDATE hd_queue SET room=? WHERE uid IN (?,?,?) AND room IS NULL AND EXISTS(SELECT 1 FROM hd_rooms WHERE room=?)',room,...ids,room)]);
   }
   seat=await getSeat();
   if(!seat)return idle();
   if(!seat.room)return reply({phase:'wait',count:Math.max(1,Math.min(2,roster.length))});
 }
 if(!seat.state||seat.updated<time-gameLife)return idle();
 if(!['poll','start','cancel'].includes(op)&&body.match!==seat.room)return err(409);
 const g=JSON.parse(seat.state);
 if(!g.players.some(p=>p.uid===id))return err(403);
 if(op==='finish'&&g.phase==='end'){
   await sql('DELETE FROM hd_queue WHERE uid=? AND room=?',id,seat.room).run();return idle();
 }
 if(g.phase!=='end'){
   const cmd=['start','cancel','poll'].includes(op)?{op:'poll'}:{op,rev:body.rev,index:body.index};
   let changed;
   try{changed=act(g,user,cmd,time)}catch{return err(409)}
   if(changed){
     const r=await sql('UPDATE hd_rooms SET rev=?,state=?,updated=? WHERE room=? AND rev=?',g.rev,JSON.stringify(g),time,seat.room,seat.rev).run();
     if(!r.meta.changes)return err(409);
   }
 }
 if(op==='leave'&&g.phase==='end'){
   await sql('DELETE FROM hd_queue WHERE uid=? AND room=?',id,seat.room).run();return idle();
 }
 return reply({match:seat.room,...view(g,user,time)});
}
