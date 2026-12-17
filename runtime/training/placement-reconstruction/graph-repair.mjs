// Frozen equivalent of the prior diagnostic graph repair, now reusable.
// No native outcomes or target operator locations are consumed here.
import {legal,planFor} from './extract.mjs';
const flat=x=>x.flat(Infinity),mean=x=>x.reduce((s,v)=>s+v,0)/Math.max(1,x.length);
export function repairGraph(p,ep,bank,target,initialQ){
 const t0=performance.now(),scale=target.maps.slice(0,8).map(a=>Math.max(.05,Math.sqrt(mean(a.map(x=>x*x)))));
 const mapLoss=q=>{let loss=0;for(let k=0;k<8;k++)for(let t=0;t<bank.T;t++){let v=-target.maps[k][t];for(let i=0;i<bank.N;i++)v+=bank.response[i][q[i]][k][t];loss+=(v/scale[k])**2;}return loss/(8*bank.T);};
 const layout=q=>q.map((j,i)=>bank.choices[i][j]);
 const rs=target.graph.map(g=>Math.max(.05,Math.sqrt(mean(flat(g).map(x=>x*x)))));
 const ms=target.maps.slice(8).map(g=>Math.max(.05,Math.sqrt(mean(g.map(x=>x*x)))));
 let detailed=0,attempts=0,q=[...initialQ],passes=0;
 const score=q=>{detailed++;const a=planFor(ep,bank,layout(q));let g=0,m=0;
  a.graph.forEach((r,k)=>r.forEach((a,i)=>a.forEach((v,j)=>g+=((v-target.graph[k][i][j])/rs[k])**2)));
  a.maps.slice(8).forEach((a,k)=>a.forEach((v,t)=>m+=((v-target.maps[k+8][t])/ms[k])**2));
  return {graphLoss:g/(8*bank.N**2),interactionLoss:m/(4*bank.T),value:g/(8*bank.N**2)+.15*m/(4*bank.T),mapLoss:mapLoss(q)};
 };
 let best=score(q);const initial={...best};
 const expired=()=>detailed>=256||performance.now()-t0>1500;
 const tryQ=x=>{attempts++;if(expired()||!legal(p,layout(x))||mapLoss(x)>Math.max(1e-6,best.mapLoss+1e-9))return;const s=score(x);if(s.value<best.value-1e-8){q=x;best=s;}};
 for(let pass=0;pass<3;pass++){
  passes++;const prev=q.join(',');
  for(let i=0;i<bank.N;i++)for(let j=0;j<bank.choices[i].length;j++){const x=[...q];x[i]=j;tryQ(x);}
  for(let i=0;i<bank.N;i++)for(let j=0;j<i;j++){
   const ai=bank.choices[i].flatMap((v,k)=>v.key===bank.choices[j][q[j]].key?[k]:[]),aj=bank.choices[j].flatMap((v,k)=>v.key===bank.choices[i][q[i]].key?[k]:[]);
   for(const a of ai)for(const b of aj){const x=[...q];x[i]=a;x[j]=b;tryQ(x);}
  }
  if(q.join(',')===prev||expired())break;
 }
 return {q,initial,final:best,timingMs:performance.now()-t0,detailed,attempts,passes,budgetHit:expired()};
}
