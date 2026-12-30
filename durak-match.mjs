import {deal,act,view} from './durak-engine.mjs';
const ready=new WeakSet();
const queueLife=120000,gameLife=2*3600000,waitTime=15000;
const voting=op=>op==='approveBots'||op==='declineBots';
async function ballotFor(lane,size,roster){
 // Pin the request to these exact queue entries without exposing Telegram IDs.
 const key=JSON.stringify([lane,size,roster.map(p=>[p.id,p.joined])]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function matchmaking({db,sql,id,body,reply,err,time=Date.now()}){
 const op=body.op;
 if(!voting(op)&&!['start','poll','cancel','leave','play','pass','help','finish'].includes(op))return err(400);
 if(!ready.has(db)){
   await db.batch([
    sql('CREATE TABLE IF NOT EXISTS hd_seats(uid TEXT PRIMARY KEY,joined INTEGER,seen INTEGER,room TEXT,lane TEXT,size INTEGER,host INTEGER)'),
    sql('CREATE TABLE IF NOT EXISTS hd_rooms(room TEXT PRIMARY KEY,rev INTEGER,updated INTEGER,state TEXT)'),
    sql('CREATE TABLE IF NOT EXISTS hd_bot_votes(uid TEXT PRIMARY KEY,ballot TEXT,expires INTEGER)')]);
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
    sql('DELETE FROM hd_bot_votes WHERE expires<=?',time),
    sql('DELETE FROM hd_rooms WHERE updated<?',time-gameLife),
    sql('DELETE FROM hd_seats WHERE (room IS NULL AND seen<?) OR (room IS NOT NULL AND NOT EXISTS (SELECT 1 FROM hd_rooms r WHERE r.room=hd_seats.room))',time-queueLife),
    sql("DELETE FROM hd_seats WHERE room IS NULL AND lane<>'' AND NOT EXISTS (SELECT 1 FROM hd_seats h WHERE h.host=1 AND h.lane=hd_seats.lane AND h.room IS NULL)"),
    add,
    sql(`DELETE FROM hd_bot_votes WHERE uid IN
      (SELECT q.uid FROM hd_seats me JOIN hd_seats q ON q.lane=me.lane AND q.size=me.size
       WHERE me.uid=? AND me.joined=? AND me.room IS NULL AND q.room IS NULL)`,id,time)]);
 }
 if(op==='cancel')await db.batch([
   sql(`DELETE FROM hd_bot_votes WHERE uid IN
      (SELECT q.uid FROM hd_seats me JOIN hd_seats q ON q.lane=me.lane AND q.size=me.size
       WHERE me.uid=? AND me.room IS NULL AND q.room IS NULL)`,id),
   sql('DELETE FROM hd_seats WHERE room IS NULL AND (uid=? OR lane IN (SELECT lane FROM hd_seats WHERE uid=? AND host=1 AND room IS NULL))',id,id)]);
 let seat=await getSeat();
 if(!seat)return op==='start'?err(404):idle();
 if(!seat.room){
   const {size,lane}=seat;
   if((!voting(op)&&!['start','poll'].includes(op))||seat.seen<time-queueLife)return idle();
   if(time-seat.seen>6000)await sql('UPDATE hd_seats SET seen=? WHERE uid=? AND room IS NULL',time,id).run();
   const roster=(await sql(`SELECT q.uid AS id,coalesce(nullif(json_extract(u.profile,'$.telegramName'),''),'Talaba') AS name,
     json_extract(u.profile,'$.telegramPhoto') AS photo,q.host,q.joined,v.ballot
     FROM hd_seats q JOIN users u ON u.id=q.uid LEFT JOIN hd_bot_votes v ON v.uid=q.uid AND v.expires>?
     WHERE q.room IS NULL AND q.seen>=? AND q.lane=? AND q.size=? ORDER BY q.host DESC,q.joined,q.rowid LIMIT ?`,time,time-queueLife,lane,size,size).all()).results;
   const waitMs=Math.max(0,(roster[0]?.joined??time)+waitTime-time);
   const ballot=roster.length<size&&!waitMs&&roster.some(p=>p.id===id)?await ballotFor(lane,size,roster):null;
   let voters=ballot?roster.filter(p=>p.ballot===ballot).map(p=>p.id):[];
   if(lane&&!roster.some(x=>x.host)){
     seat=await getSeat();if(!seat?.room)return idle();
   }else if(voting(op)&&(!ballot||body.ballot!==ballot)){
     return err(409);
   }else if(op==='declineBots'){
     await sql('DELETE FROM hd_bot_votes WHERE ballot=?',ballot).run();
     voters=[];
   }else if(roster.length===size||op==='approveBots'){
     const room=crypto.randomUUID(),ids=roster.map(x=>x.id),marks=ids.map(()=>'?').join(',');
     const mixed=roster.length<size;
     const state=deal(roster,size,'normal',time);
     // D1 runs this batch atomically. Only an explicit approval can start a
     // mixed table. Recheck every voter and reject a concurrent human join.
     const batch=[];
     if(mixed)batch.push(sql('INSERT OR REPLACE INTO hd_bot_votes(uid,ballot,expires) VALUES(?,?,?)',id,ballot,time+60000));
     const guard=mixed?` AND (SELECT count(*) FROM hd_seats WHERE room IS NULL AND lane=? AND size=? AND seen>=?)=?
       AND (SELECT count(*) FROM hd_seats WHERE (uid,joined) IN (VALUES ${ids.map(()=>'(?,?)').join(',')}))=?
       AND (SELECT count(*) FROM hd_bot_votes WHERE ballot=? AND expires>? AND uid IN (${marks}))=?`:'';
     batch.push(sql(`INSERT INTO hd_rooms(room,rev,updated,state) SELECT ?,?,?,? WHERE
        (SELECT count(*) FROM hd_seats WHERE uid IN (${marks}) AND room IS NULL AND lane=? AND size=? AND seen>=?)=?`+guard,
        room,state.rev,time,JSON.stringify(state),...ids,lane,size,time-queueLife,ids.length,
        ...(mixed?[lane,size,time-queueLife,ids.length,...roster.flatMap(p=>[p.id,p.joined]),ids.length,ballot,time,...ids,ids.length]:[])),
       sql(`UPDATE hd_seats SET room=? WHERE uid IN (${marks}) AND room IS NULL AND EXISTS(SELECT 1 FROM hd_rooms WHERE room=?)`,room,...ids,room));
     await db.batch(batch);
     if(mixed&&!voters.includes(id))voters.push(id);
   }
   seat=await getSeat();
   if(!seat)return idle();
   if(!seat.room){
     const me=roster.findIndex(p=>p.id===id);
     // A concurrent join can leave this player queued behind another full table.
     const players=me<0?[]:roster.map(({name,photo})=>({name,photo}));
     return reply({phase:'wait',players,me:Math.max(0,me),count:players.length||1,size,code:lane,
       waitMs,ballot,approved:voters.length,consented:voters.includes(id)});
   }
 }
 if(!seat.state||seat.updated<time-gameLife)return idle();
 const polling=voting(op)||['poll','start','cancel'].includes(op);
 if(!polling&&body.match!==seat.room)return err(409);
 const g=JSON.parse(seat.state);
 if(!g.players.some(p=>p.uid===id))return err(403);
 if(op==='finish'&&g.phase==='end'){
   await sql('DELETE FROM hd_seats WHERE uid=? AND room=?',id,seat.room).run();return idle();
 }
 if(g.phase!=='end'){
   const cmd=polling?{op:'poll'}:{op,rev:body.rev,index:body.index};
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
