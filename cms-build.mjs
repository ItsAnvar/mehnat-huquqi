import fs from 'node:fs';
import {cmsApply} from './cms-shared.mjs';
export function makeCatalog(source,theory){
 const bank=source.split('const bank='+String.fromCharCode(96))[1].split(String.fromCharCode(96))[0];
 const t=[],topics=[];
 for(const row of bank.trim().split(/\r?\n/)){
   if(row.startsWith('#')){topics.push(row.slice(1).split('|')[0]);continue}
   const [article,q,a,b,c,d,note,group]=row.split('|');
   t.push({article,q,answers:[a,b,c,d],note,topic:group?Number(group):topics.length,scenario:!!group});
 }
 const c=JSON.parse(source.match(/const caseBank=(.*);/)[1]);
 const g=JSON.parse(source.match(/const terms=(\[[\s\S]*?\]);/)[1]);
 const articles=Object.keys(JSON.parse(source.match(/const articles=(\{[\s\S]*?\});/)[1]));
 const index={topics,articles,items:[]};
 fs.mkdirSync('dist/cms',{recursive:true});
 for(const [kind,items] of Object.entries({t,c,s:theory,g})){
   for(let j=0;j<items.length;j+=20)fs.writeFileSync('dist/cms/'+kind+j/20+'.json',JSON.stringify({articles,items:items.slice(j,j+20)}));
   items.forEach((x,i)=>{
     const item=kind+(i+1);
     cmsApply(item,x,{});
     index.items.push({item,title:x.title||x.term||x.q});
   });
 }
 fs.writeFileSync('dist/cms/index.json',JSON.stringify(index));
}
