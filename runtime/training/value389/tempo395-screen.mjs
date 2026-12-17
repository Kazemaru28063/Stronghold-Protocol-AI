import {createHash} from 'node:crypto';
import {prepare,legalChoices,defaultLayout,evaluate} from '../placement/environment.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {publicPlan378,diversePublicForecast378} from '../placement/public-study378.mjs';
import {withTalentTriggerScoring} from '../placement/talent-trigger-value.mjs';

const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const seed=(...args)=>createHash('sha256').update(JSON.stringify(args)).digest().readUInt32LE();
const kset=a=>a.slice().sort((a,b)=>a-b).join(',');
// Same inventory instances retain their observed squares if legally possible.
// An incoming unit may occupy a vacated square. All legal choices are public.
export function carryLayout(scene,positions,spare=[]){
 const base=defaultLayout(scene),env=prepare(scene);
 try{
  const allowed=base.map((_,i)=>new Set(legalChoices(env,i))),out=Array(base.length),used=new Set();
  const place=(i,p)=>{if(!p||used.has(p.key)||!allowed[i].has(p.key))return false;out[i]={key:p.key,dir:p.dir||'RIGHT'};used.add(p.key);return true;};
  const order=base.map((_,i)=>i).sort((a,b)=>allowed[a].size-allowed[b].size||a-b);
  for(const i of order)place(i,positions.get(scene.roster[i].uid));
  for(const i of order){if(out[i])continue;for(const p of spare)if(place(i,p))break;}
  for(const i of order){if(out[i]||place(i,base[i]))continue;for(const key of allowed[i])if(place(i,{key,dir:base[i].dir}))break;}
  if(!Array.from(out).every(Boolean))return completeDeployment(scene,base);
  return completeDeployment(scene,out,{mode:'repair'});
 }finally{env.dispose();}
}
export function comparePublicCarry(raw,candidates,build,preview,stage,round,positions,diversify=false){
 const ids=new Map([[kset(raw),raw],...candidates.map(x=>[kset(x.ids),x.ids])]);
 const selection=[0,1,2].map(i=>seed('carry-select395',stage,round,i));
 const confirm=[0,1,2,3,4].map(i=>seed('carry-confirm395',stage,round,i));
 const all=[],reference=new Map(positions);
 for(const list of ids.values()){
  const sc=withTalentTriggerScoring(publicPlan378(build(list),preview));
  const old=candidates.find(r=>kset(r.ids)===kset(list));
  const common=new Set(list),vacated=[...reference].filter(([uid])=>!common.has(uid)).map(([,v])=>v);
  const carry=carryLayout(sc,reference,vacated);
  const deployments=[carry];
  if(old?.deployment){
   const aligned=completeDeployment(sc,list.map(uid=>old.deployment.operators[old.ids.indexOf(uid)]),{mode:'repair',previous:old.deployment});
   if(JSON.stringify(aligned)!==JSON.stringify(carry))deployments.push(aligned);
  }
  const forecast=s=>diversify?diversePublicForecast378(sc,s):sc;
  const panels=deployments.map(d=>selection.map(s=>evaluate(forecast(s),d,s,{timeoutMs:60000}).score));
  const winner=panels.length===2&&mean(panels[1])>mean(panels[0])?1:0;
  const scores=confirm.map(s=>evaluate(forecast(s),deployments[winner],s,{timeoutMs:60000}).score);
  all.push({ids:list,score:mean(scores),scores,winner,selection:panels});
  if(all.length===1)for(const [i,uid] of list.entries())reference.set(uid,deployments[winner].operators[i]);
 }
 const orig=all[0],ranked=all.slice().sort((a,b)=>b.score-a.score);
 const best=ranked.find(a=>{
  if(a===orig)return true;
  const dif=a.scores.map((n,i)=>n-orig.scores[i]),gap=mean(dif),se=Math.sqrt(dif.reduce((s,n)=>s+(n-gap)**2,0)/(dif.length*(dif.length-1)));
  return gap>Math.max(1,1.5*se)&&dif.filter(n=>n>0).length>=3;
 })??orig;
 return {best:best.ids,rows:all};
}
