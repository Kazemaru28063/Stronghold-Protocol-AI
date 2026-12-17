import {healthCost,sellHealthGate} from '../reprice453/health.mjs';
import {createHash} from 'node:crypto';
import {diversePublicForecast378} from '../../placement/public-study378.mjs';
import {evaluate,signature} from '../../placement/environment.mjs';
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const low=a=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(.1*a.length)-1]:-Infinity;
const high=a=>-low(a.map(x=>-x));
const greater=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]>b[i])return true;if(a[i]<b[i])return false;}return false;};
export function select(draws,t,h,mode,gate=sellHealthGate,healthFactor=1){
 if(!draws.length||h<=0)throw new Error('Requires a live decision with at least one candidate');
 if(mode==='old'){
  const scores=draws.map(rows=>mean(rows.map(([d,g])=>g-3*d-.5*(Math.max(0,10-h+d)**2-Math.max(0,10-h)**2))));
  return scores.indexOf(Math.max(...scores));
 }
 const maxDamage=Math.min(h,Math.max(0,...draws.flatMap(rows=>rows.map(([d])=>d))));
 const cost=Array.from({length:maxDamage+1},(_,d)=>d>=h?Infinity:healthCost(t,h,d)*healthFactor);
 const v=draws.map(rows=>rows.map(([d,g])=>[Math.min(h,Math.max(0,d)),g]));
 const lives=v.map(r=>r.filter(x=>x[0]<h).length),best=Math.max(...lives);
 const pool=lives.flatMap((n,i)=>n===best?[i]:[]);
 let safe=pool[0],rank;
 for(const i of pool){const live=v[i].filter(x=>x[0]<h).map(x=>x[1]);const z=[-mean(v[i].map(x=>x[0])),low(live),live.length?mean(live):0,-i];
  if(!rank||greater(z,rank)){safe=i;rank=z;}}
 if(!best)return safe;
 let win=safe,top=[0,0,-safe];
 for(const i of pool){if(i===safe)continue;const gross=[],delta=[],net=[];
  v[i].forEach(([d,g],j)=>{const [d0,g0]=v[safe][j];if(d<h&&d0<h){gross.push(g-g0);delta.push(d-d0);net.push(g-g0-cost[d]+cost[d0]);}});
  if(!gross.length||((mean(delta)>1e-8||high(delta)>0)&&low(gross)<gate)||low(net)<0)continue;
  const z=[low(net),mean(net),-i];if(greater(z,top)){top=z;win=i;}
 }
 return win;
}
export function reconsider(view,best,nodes,env,mode,count=8){
 const set=new Set(),candidates=[];
 for(const node of [best,...nodes]){if(!node.dep)continue;const key=signature(node.dep);if(set.has(key))continue;set.add(key);candidates.push(node);if(candidates.length>=4)break;}
 if(candidates.length===1)return {best,tests:0,choices:1,switched:false};
 const draws=candidates.map(()=>[]);
 for(let j=0;j<count;j++){const seed=createHash('sha256').update(JSON.stringify([env,view.round,'public454',j])).digest().readUInt32LE();
  const wave=diversePublicForecast378(view,seed);
  for(let i=0;i<candidates.length;i++){const x=evaluate(wave,candidates[i].dep,seed);draws[i].push([x.lpLoss,x.weightedLayerGain]);}}
 const old=select(draws,view.round,view.lp,'old'),next=select(draws,view.round,view.lp,'new'),pick=mode==='old'?old:next;
 return {best:candidates[pick],choices:candidates.length,tests:candidates.length*count,switched:old!==next,old,next,pick,draws};
}