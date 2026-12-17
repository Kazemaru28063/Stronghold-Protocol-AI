import {performance} from 'node:perf_hooks';
import {seed} from './native.mjs';
import {evaluate,signature,defaultLayout} from '../../placement/environment.mjs';
import {completeDeployment,mutateDeployment} from '../../placement/deployment.mjs';
import {pairedLayout} from '../../shop355/diagnose360/alternating361/maps364/roster366/paired368/play.mjs';
import {select} from '../reteach454/admission.mjs';
const rng=n=>()=>{n|=0;n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export function rescueWhenDangerous(view,incumbent,{iterations=5,width=4,children=7,force=false,firstPanel=null,searchSalt=null}={}){
 const t=view.round,h=view.lp,baseSeed=seed('rescue455-public',view.stageId,t,view.roster.map(r=>[r.id,r.items?.length]),view.wave?.waveId);
 const stamp=searchSalt===null?baseSeed:seed(baseSeed,searchSalt);
 const pool=new Map();let calls=0;const started=performance.now();
 const panel=(dep,k,tag)=>Array.from({length:k},(_,i)=>{calls++;const v=evaluate(view,dep,seed(stamp,tag,i));return [v.lpLoss,v.weightedLayerGain];});
 const first=firstPanel??panel(incumbent,8,'risk');
 const risk=first.filter(u=>u[0]>=h).length;
 if(!risk&&!force)return {deployment:incumbent,risk,scanned:1,calls,seconds:(performance.now()-started)/1000,changed:false};
 const add=d=>{const id=signature(d);if(!pool.has(id))pool.set(id,{d,id});return pool.get(id);};
 const root=add(incumbent),start=[root,add(completeDeployment(view,defaultLayout(view))),add(pairedLayout(view).deployment)];
 const bestK=(xs,k,tag,size)=>{
  const left=Array.from(new Set(xs)).map(v=>[v,panel(v.d,k,tag)]),best=[];
  while(left.length&&best.length<size){const idx=select(left.map(x=>x[1]),t,h,'new');best.push(left.splice(idx,1)[0][0]);}return best;
 };
 let parents=start;const history=new Map(start.map(p=>[p.id,p]));let completed=0;
 for(let epoch=0;epoch<iterations;epoch++){
  const proposals=[...parents];
  for(let p=0;p<parents.length;p++)for(let j=0;j<children;j++){
   let candidate=parents[p].d;const random=rng(seed(stamp,epoch,p,j));
   for(let k=0;k<1+(j%3===0);k++)candidate=mutateDeployment(view,candidate,random,{operators:!candidate.summons?.length||random()>.20});
   const key=signature(candidate);if(!pool.has(key))proposals.push(add(candidate));
  }
  parents=bestK(proposals,3,'round'+epoch,width);for(const p of parents)history.set(p.id,p);completed++;
 }
 const finalists=[root,...bestK([...history.values()],8,'ranking',5).filter(x=>x!==root)];
 let current=0;
 const confirms=finalists.map(p=>[0,1].map(half=>panel(p.d,12,'confirm'+half)));
 for(let j=1;j<finalists.length;j++){
  if(confirms[j].every((a,k)=>{const b=confirms[current][k];return select([b,a],t,h,'new')===1&&select([a,b],t,h,'new')===0;}))current=j;
 }
 return {deployment:finalists[current].d,risk,changed:current!==0,scanned:pool.size,finalists:finalists.length,iterations:completed,calls,seconds:(performance.now()-started)/1000,confirm:[confirms[0],confirms[current]]};
}
