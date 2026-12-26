const ownerHash='b9285171f96784579d4f987e8f397d3c8ba3ae76b5ec0adba1a5ee94e4f85b40';
export async function owner(id,env,digest){
 if(!/^[1-9][0-9]{0,15}$/.test(String(id)))return false;
 return env.ADMIN_ID!==undefined?String(env.ADMIN_ID)===String(id):await digest('mh-admin-v1:'+id)===ownerHash;
}
const tables=[
 'CREATE TABLE IF NOT EXISTS access_panel (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, kind TEXT NOT NULL, expires INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS panel_expiry ON access_panel(expires)',
 'CREATE TABLE IF NOT EXISTS visits (day INTEGER, uid TEXT, area TEXT, seen INTEGER, PRIMARY KEY(day,uid,area))',
 "CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, area TEXT, ref TEXT, reason TEXT, note TEXT, created INTEGER, status TEXT DEFAULT 'new', revision INTEGER DEFAULT 0)",
 'CREATE INDEX IF NOT EXISTS reports_owner ON reports(uid,created)',
 'CREATE TABLE IF NOT EXISTS bulletin (id INTEGER PRIMARY KEY, message TEXT, revision INTEGER DEFAULT 0, updated INTEGER)'
];
const ready=new WeakSet();
async function ensure(db,sql){
 if(ready.has(db))return;
 for(const kind of ['TABLE','INDEX'])await db.batch(tables.filter(t=>t.startsWith('CREATE '+kind)).map(t=>sql(t)));
 ready.add(db);
}
const areas=['tests','kazus','sessionTab','mistakes','play','calc','other'];
const states=['new','checking','fixed','closed'];
const textOk=(x,n)=>typeof x==='string'&&x.trim().length<=n&&!/[\x00-\x08\x0b-\x1f]/.test(x);
export async function manage({path,env,db,sql,body,session,hash,digest,reply,err,now,random}){
 const t=now(),day=Math.floor((t+18000)/86400);
 const isAdmin=path.startsWith('/api/admin/');
 if(!session&&path!=='/api/admin/exchange'&&!isAdmin)return err(401);
 if(!session&&isAdmin&&path!=='/api/admin/exchange'&&!hash)return err(401);
 if(path==='/api/admin/exchange'&&(typeof body.code!=='string'||!/^[a-f0-9]{32}$/.test(body.code)))return err(400);
 await ensure(db,sql);
 const newKey=async (uid,kind,ttl)=>{
   const key=random(kind==='code'?16:32);
   await db.batch([sql("DELETE FROM access_panel WHERE expires<=? OR (uid=? AND kind='code')",t,uid),
     sql('INSERT INTO access_panel VALUES (?,?,?,?)',await digest(key),uid,kind,t+ttl)]);
   return key;
 };
 if(path==='/api/admin/exchange'){
   const item=await sql("DELETE FROM access_panel WHERE hash=? AND kind='code' AND expires>? RETURNING uid",await digest(body.code),t).first();
   if(!item||!await owner(item.uid,env,digest))return err(401);
   return reply({token:await newKey(item.uid,'web',1800)});
 }
 const id=session?.user_id||(isAdmin&&(await sql("SELECT uid FROM access_panel WHERE hash=? AND kind='web' AND expires>?",hash,t).first())?.uid);
 if(!id)return err(401);
 if(path==='/api/visit'){
   if(!areas.includes(body.area))return err(400);
   const [,,notice]=await db.batch([
     sql('INSERT INTO visits VALUES(?,?,?,?) ON CONFLICT(day,uid,area) DO UPDATE SET seen=excluded.seen WHERE seen<excluded.seen-45',day,id,body.area,t),
     sql('DELETE FROM visits WHERE day<?',day-89),
     sql('SELECT message,revision FROM bulletin WHERE id=1')]);
   return reply({notice:notice.results[0]||null});
 }
 if(path==='/api/report'){
   const {area,ref,reason,note}=body;
   if(!areas.includes(area)||!['answer','wording','technical','other'].includes(reason)||!textOk(note,1200)||note.trim().length<4||!textOk(ref,160)||ref.length>160)return err(400);
   const row=await sql(`INSERT INTO reports(uid,area,ref,reason,note,created)
     SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM reports WHERE uid=? AND created>?)<8
     AND NOT EXISTS(SELECT 1 FROM reports WHERE uid=? AND note=? AND ref=? AND created>?) RETURNING id`,
     id,area,ref,reason,note.trim(),t,id,t-3600,id,note.trim(),ref,t-60).first();
   return row?reply({number:row.id}):err(429);
 }
 if(path==='/api/myreports'){
   return reply({items:(await sql('SELECT id,area,ref,reason,note,created,status FROM reports WHERE uid=? ORDER BY id DESC LIMIT 30',id).all()).results});
 }
 if(!isAdmin||!await owner(id,env,digest))return err(403);
 if(path==='/api/admin/cms')return cmsAdmin({env,db,sql,body,reply,err,now});
 if(path==='/api/admin/code')return session?reply({code:await newKey(id,'code',120)}):err(403);
 if(path==='/api/admin/logout'){
   await sql('DELETE FROM access_panel WHERE hash=?',hash).run();return reply({ok:true});
 }
 if(path==='/api/admin/reports'){
   const status=body.status||'all',before=body.before??Number.MAX_SAFE_INTEGER;
   if(!(states.includes(status)||status==='all')||!Number.isSafeInteger(before))return err(400);
   const items=(await sql("SELECT id,area,ref,reason,note,created,status,revision FROM reports WHERE (?='all' OR status=?) AND id<? ORDER BY id DESC LIMIT 21",status,status,before).all()).results;
   return reply({items:items.slice(0,20),more:items.length>20});
 }
 if(path==='/api/admin/change'){
   if(!states.includes(body.status)||!Number.isSafeInteger(body.number)||!Number.isSafeInteger(body.revision))return err(400);
   const r=await sql('UPDATE reports SET status=?,revision=revision+1 WHERE id=? AND revision=?',body.status,body.number,body.revision).run();
   return r.meta.changes?reply({ok:true}):err(409);
 }
 if(path==='/api/admin/notice'){
   if(!textOk(body.message,600)||!Number.isSafeInteger(body.revision))return err(400);
   const res=body.revision===0?await sql('INSERT OR IGNORE INTO bulletin VALUES (1,?,1,?)',body.message.trim(),t).run():
    await sql('UPDATE bulletin SET message=?,updated=?,revision=revision+1 WHERE id=1 AND revision=?',body.message.trim(),t,body.revision).run();
   return res.meta.changes?reply({ok:true}):err(409);
 }
 if(path!=='/api/admin/overview')return err(404);
 const queries=[
   sql('SELECT count(*) AS total FROM users'),
   sql(`SELECT count(DISTINCT uid) AS month, count(DISTINCT CASE WHEN day>=? THEN uid END) AS week,
     count(DISTINCT CASE WHEN day=? THEN uid END) AS today,
     count(DISTINCT CASE WHEN seen>=? THEN uid END) AS online FROM visits WHERE day>=?`,day-6,day,t-180,day-29),
   sql('SELECT day,count(DISTINCT uid) AS n FROM visits WHERE day>=? GROUP BY day ORDER BY day',day-6),
   sql('SELECT area,count(DISTINCT uid) AS n FROM visits WHERE day>=? GROUP BY area ORDER BY n DESC',day-29),
   sql(`SELECT trim(json_extract(u.profile,'$.telegramName')) AS name,
    count(DISTINCT v.day) AS days,count(*) AS visits FROM visits v JOIN users u ON v.uid=u.id WHERE v.day>=?
    AND nullif(trim(json_extract(u.profile,'$.telegramName')),'') IS NOT NULL
    GROUP BY v.uid ORDER BY days DESC, visits DESC, max(v.seen) DESC LIMIT 10`,day-29),
   sql(`SELECT count(DISTINCT v.uid) AS n FROM visits v JOIN users u ON v.uid=u.id
    WHERE v.day>=? AND nullif(trim(json_extract(u.profile,'$.telegramName')),'') IS NULL`,day-29),
   sql('SELECT count(*) AS n FROM (SELECT uid FROM visits WHERE day>=? GROUP BY uid HAVING count(DISTINCT day)>1)',day-29),
   sql("SELECT count(*) AS n FROM reports WHERE status IN ('new','checking')"),
   sql('SELECT message,revision FROM bulletin WHERE id=1'),
   sql(`SELECT CAST(j.key AS INTEGER)+1 AS n, count(*) AS total, sum(json_extract(j.value,'$[0]')=1) AS wrong
    FROM progress p,json_each(p.data,'$.statV1.q') j WHERE p.subject='mehnat' AND j.type='array'
    AND CAST(j.key AS INTEGER) BETWEEN 0 AND 999 AND json_extract(j.value,'$[0]') IN (1,2)
    GROUP BY j.key HAVING wrong>0 ORDER BY wrong DESC, total LIMIT 10`),
   sql(`SELECT CAST(c.key AS INTEGER) AS n,count(*) AS total,sum(json_extract(a.value,'$[0]')<>0) AS wrong
     FROM progress p,json_each(p.data,'$.kazuslarV2.work') c,json_each(c.value,'$.answers') a
     WHERE p.subject='mehnat' AND c.type='object' AND a.type='array' AND a.key%4<>0
     AND json_extract(a.value,'$[0]') BETWEEN 0 AND 3 AND CAST(c.key AS INTEGER) BETWEEN 1 AND 100
     GROUP BY c.key HAVING wrong>0 ORDER BY 1.0*wrong/total DESC,total DESC LIMIT 10`)
 ];
 const [users,active,days,sections,top,pending,returning,open,notice,tests,cases]=(await db.batch(queries)).map(r=>r.results);
 return reply({total:users[0].total,...active[0],days,sections,top,pendingNames:pending[0].n,returning:returning[0].n,open:open[0].n,notice:notice[0]||null,tests,cases,day});
}

import {cmsAdmin} from './cms.mjs';
