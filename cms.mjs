import {cmsApply} from './cms-shared.mjs';
const active=new WeakSet();
async function init(db,sql){
 if(active.has(db))return;
 await sql(`CREATE TABLE IF NOT EXISTS cms_versions(
 subject TEXT NOT NULL,item TEXT NOT NULL,rev INTEGER NOT NULL,stage TEXT NOT NULL,
 patch TEXT NOT NULL,title TEXT NOT NULL,updated INTEGER NOT NULL,
 PRIMARY KEY(subject,item,rev))`).run();
 active.add(db);
}
const prefix='FROM cms_versions WHERE subject=?';
const latest=`SELECT item,max(rev) AS rev,stage,title,updated ${prefix} GROUP BY item`;
const live=`SELECT item,max(rev) AS rev,stage,patch ${prefix} AND stage!='draft' GROUP BY item`;
export async function publications({db,sql,reply,body}){
 await init(db,sql);
 const records=await sql(live,body.subject).all();
 return reply({items:records.results.map(({item,stage,patch})=>({item,hidden:stage==='hidden',patch:JSON.parse(patch)}))});
}
export async function cmsAdmin({env,db,sql,body,reply,err,now}){
 await init(db,sql);
 const {subject,op,item,revision,stage,patch}=body;
 if(op==='index')return reply({items:(await sql(latest,subject).all()).results});
 if(typeof item!=='string'||!(/^[tcsg][1-9]\d{0,3}$/).test(item))return err(400);
 const num=Number(item.slice(1)),custom=item[0]==='t'&&num>200;
 if(num>({t:1000,c:100,s:200,g:30})[item[0]])return err(400);
 if(op==='read'){
   const history=(await sql(`SELECT rev,stage,updated,title ${prefix} AND item=? ORDER BY rev DESC`,subject,item)).all();
   const version=revision??history.results[0]?.rev??0;
   if(!Number.isSafeInteger(version))return err(400);
   const row=version?await sql(`SELECT patch ${prefix} AND item=? AND rev=?`,subject,item,version).first():null;
   if(version&&!row)return err(404);
   return reply({history:history.results,patch:row?JSON.parse(row.patch):{},version});
 }
 if(op!=='write'||!Number.isSafeInteger(revision)||revision<0||!['draft','live','hidden'].includes(stage)||
   (stage==='hidden'&&item[0]!=='t')||!patch||typeof patch!=='object'||Array.isArray(patch))return err(400);
 const asset=custom?null:await env.ASSETS.fetch('https://cms.local/cms/'+item[0]+Math.floor((num-1)/20)+'.json');
 if(!custom&&!asset.ok)return err(503);
 const group=custom?null:await asset.json();
 let entry;
 try{
   entry=cmsApply(item,group?.items[(num-1)%20],patch);
   if(item[0]==='t'){
     const index=custom?await (await env.ASSETS.fetch('https://cms.local/cms/index.json')).json():group;
     if(!index.articles.includes(entry.article))return err(400);
   }
 }catch{return err(400)}
 const title=(entry.title||entry.term||entry.q).slice(0,180);
 const change=await sql(`INSERT OR IGNORE INTO cms_versions(subject,item,rev,stage,patch,title,updated)
   SELECT ?,?,?,?,?,?,? WHERE (SELECT coalesce(max(rev),0) ${prefix} AND item=?)=?`,
   subject,item,revision+1,stage,JSON.stringify(patch),title,now(),subject,item,revision).run();
 return change.meta.changes?reply({revision:revision+1}):err(409);
}
