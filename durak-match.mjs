import {create,act,view} from './durak-engine.mjs';
const ready=new WeakSet();
const queueLife=120000,gameLife=2*3600000;
export async function matchmaking({db,sql,id,body,reply,err,time=Date.now()}){
 const op=body.op;
 if(!['start','poll','cancel','leave','play','pass','help','finish'].includes(op))return err(400);
 if(!ready.has(db)){
   await db.batch([
    sql('CREATE TABLE IF NOT EXISTS hd_seats(uid TEXT PRIMARY KEY,joined INTEGER,seen INTEGER,room TEXT,lane TEXT,size INTEGER,host INTEGER)'),
    sql('CREATE TABLE IF NOT EXISTS hd_rooms(room TEXT PRIMARY KEY,rev INTEGER,updated INTEGER,state TEXT)')]);
   ready.add(db);
 }
 const getSeat=()=>sql('SELECT q.room,q.seen,q.lane,q.size,q.host,r.rev,r.state,r.updated FROM hd_seats q LEFT JOIN hd_rooms r ON r.room=q.room WHERE q.uid=?',id).first();
 const user={id};
 const idle=()=>reply({phase:'idle'});
 if(op==='start'){
   const code=body.code||'',size=body.size??2;
   if(![2,3,4].includes(size)||typeof code!=='string'||(code&&!/^[A-F0-9]{12}$/.test(code)))return err(400);
   const lane=code||(body.private===true?crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase():'');
   const add=code?sql(`INSERT OR IGNORE INTO hd_seats(uid,joined,seen,lane,size,host)
    SELECT ?,?,?,lane,size,0 FROM hd_seats h WHERE h.lane=? AND h.host=1 AND h.seen>=? AND h.room IS NULL
    AND (SELECT count(*) FROM hd_seats WHERE lane=h.lane AND room IS NULL AND seen>=?)<h.size`,id,time,time,code,time-queueLife,time-queueLife)
   :sql('INSERT OR IGNORE INTO hd_seats(uid,joined,seen,lane,size,host) VALUES(?,?,?,?,?,?)',id,time,time,lane,size,lane?1:0);
   await db.batch([
    sql('DELETE FROM hd_rooms WHERE updated<?',time-gameLife),
    sql('DELETE FROM hd_seats WHERE (room IS NULL AND seen<?) OR (room IS NOT NULL AND NOT EXISTS (SELECT 1 FROM hd_rooms r WHERE r.room=hd_seats.room))',time-queueLife),
    sql("DELETE FROM hd_seats WHERE room IS NULL AND lane<>'' AND NOT EXISTS (SELECT 1 FROM hd_seats h WHERE h.host=1 AND h.lane=hd_seats.lane AND h.room IS NULL)"),
    add]);
 }
 if(op==='cancel')await sql('DELETE FROM hd_seats WHERE room IS NULL AND (uid=? OR lane IN (SELECT lane FROM hd_seats WHERE uid=? AND host=1 AND room IS NULL))',id,id).run();
 let seat=await getSeat();
 if(!seat)return op==='start'?err(404):idle();
 if(!seat.room){
   const {size,lane}=seat;
   if(!['start','poll'].includes(op)||seat.seen<time-queueLife)return idle();
   if(time-seat.seen>6000)await sql('UPDATE hd_seats SET seen=? WHERE uid=? AND room IS NULL',time,id).run();
   const roster=(await sql(`SELECT q.uid AS id,coalesce(nullif(json_extract(u.profile,'$.telegramName'),''),'Talaba') AS name,q.host
     FROM hd_seats q JOIN users u ON u.id=q.uid WHERE q.room IS NULL AND q.seen>=? AND q.lane=? AND q.size=? ORDER BY q.host DESC,q.joined,q.rowid LIMIT ?`,time-queueLife,lane,size,size).all()).results;
   if(lane&&!roster.some(x=>x.host)){
     seat=await getSeat();if(!seat?.room)return idle();
   }else if(roster.length===size){
     const room=crypto.randomUUID(),ids=roster.map(x=>x.id),marks=ids.map(()=>'?').join(',');
     const state=create(roster[0],size);
     for(const p of roster.slice(1))act(state,p,{op:'join'},time);
     await db.batch([
       sql(`INSERT INTO hd_rooms(room,rev,updated,state) SELECT ?,?,?,? WHERE
        (SELECT count(*) FROM hd_seats WHERE uid IN (${marks}) AND room IS NULL AND lane=? AND size=? AND seen>=?)=?`,room,state.rev,time,JSON.stringify(state),...ids,lane,size,time-queueLife,size),
       sql(`UPDATE hd_seats SET room=? WHERE uid IN (${marks}) AND room IS NULL AND EXISTS(SELECT 1 FROM hd_rooms WHERE room=?)`,room,...ids,room)]);
   }
   seat=await getSeat();
   if(!seat)return idle();
   if(!seat.room)return reply({phase:'wait',count:Math.max(1,Math.min(size-1,roster.length)),size,code:lane});
 }
 if(!seat.state||seat.updated<time-gameLife)return idle();
 if(!['poll','start','cancel'].includes(op)&&body.match!==seat.room)return err(409);
 const g=JSON.parse(seat.state);
 if(!g.players.some(p=>p.uid===id))return err(403);
 if(op==='finish'&&g.phase==='end'){
   await sql('DELETE FROM hd_seats WHERE uid=? AND room=?',id,seat.room).run();return idle();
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
   await sql('DELETE FROM hd_seats WHERE uid=? AND room=?',id,seat.room).run();return idle();
 }
 return reply({match:seat.room,...view(g,user,time)});
}
