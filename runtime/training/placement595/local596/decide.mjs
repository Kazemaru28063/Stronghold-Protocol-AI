import {read,measure}from '../common.mjs';
import {contextFor,propose}from './local.mjs';
import assert from 'node:assert/strict';
export function predict(arm,f){
 if(arm==='geometry')return f[33];
 const x=f.map((u,i)=>Math.max(-4,Math.min(4,(u-arm.center[i])/arm.scale[i])));
 function single(ws){
  let y=x;
  for(const [k,w]of ws.entries()){
   y=w.w.map((r,i)=>{
    const v=r.reduce((b,m,j)=>b+m*y[j],w.b[i]);
    return k===ws.length-1?v:Math.tanh(v);
   });
  }
  return y[0];
 }
 return arm.weights.reduce((s,w)=>s+single(w),0)/arm.weights.length;
}
export function verifyWeights(){
 const pkg=read('local596/model.json');
 for(const arm of Object.values(pkg.arms))assert(Math.abs(predict(arm,arm.testVector)-arm.testValue)<1e-4);
 return pkg;
}
export function order(arm,candidates){
 const scores=candidates.map(x=>predict(arm,x.f));
 const ids=candidates.map((_,i)=>i).slice(1).sort((a,b)=>scores[b]-scores[a]||a-b);
 return {ids,scores};
}
function values(z){
 const n=z.length,avg=k=>z.reduce((x,r)=>x+r[k],0)/n;
 return {win:z.reduce((x,r)=>x+r[0],0),hp:Math.min(...z.map(r=>r[1])),ratio:avg(3),dps:avg(4)};
}
// Distinguish a genuine gain in lower-tail LP from higher damage with fewer clears.
export function accept(old,alt){
 assert(old.length===alt.length&&alt.length===4);
 const x=values(old),y=values(alt);
 if(y.win!==x.win)return y.win>x.win&&(!alt.some((r,i)=>old[i][0]&&!r[0])||y.win>=x.win+2);
 if(x.win===old.length){
  return y.hp>=x.hp&&y.dps>1.05*x.dps ||
   y.hp>=x.hp+2&&y.dps>=.95*x.dps;
 }
 if(!x.win)return y.ratio>x.ratio+.01&&alt.every((t,i)=>t[3]>=old[i][3]-.005);
 return false;
}
export function front(arm,v,policy='model'){
 const o=order(arm,v);
 if(policy==='geometry')return o.ids.slice(0,2);
 return o.ids.filter(i=>o.scores[i]>o.scores[0]+1e-6).slice(0,2);
}
// Early rejection is allowed only on obviously worse starts. No change
// is accepted before four paired trials have completed.
export function discard(a,b){
 return a.length===2&&a.every((x,i)=>x[0]>b[i][0]);
}
export function offline(arm,v,trials,policy='model'){
 const options=front(arm,v,policy);
 let winner=0,calls=options.length?4:0;
 for(const i of options){
  if(discard(trials[winner].slice(0,2),trials[i].slice(0,2))){calls+=2;continue;}
  calls+=4;
  if(accept(trials[winner].slice(0,4),trials[i].slice(0,4)))winner=i;
 }
 return {options,winner,calls};
}
export function live(m,d,arm,left,progress,policy='model'){
 const start=performance.now(),ms=()=>performance.now()-start;
 const h=contextFor(m),proposed=propose(h,d,{stop:()=>left()<400});
 const arr=[{d,f:proposed.base.f},...proposed.retained.map(y=>({f:y.f,d:m.make(y.a,d),origin:y.origin}))];
 const orderId=front(arm,arr,policy);
 const trace={prepare:ms(),primary:h.primary,n:arr.length-1,orderId,calls:0,updates:[],base:d};
 progress(trace);
 let winner=0,tWorst=80;
 const panels=arr.map(()=>[]);
 if(!orderId.length)return trace;
 for(const i of orderId){
  for(let j=0;j<4;j++){
   for(const idx of [winner,i]){
    if(panels[idx].length>j)continue;
    if(left()<Math.max(tWorst*1.2,110)+45)return trace;
    const begun=performance.now();
    panels[idx].push(measure(m,arr[idx].d,'local596-public',j));
    tWorst=Math.max(tWorst,performance.now()-begun);trace.calls++;
   }
   if(j===1&&discard(panels[winner].slice(0,2),panels[i]))break;
  }
  const use=panels[i].length===4&&accept(panels[winner],panels[i]);
  trace.updates.push({i,vs:winner,d:arr[i].d,origin:arr[i].origin,original:panels[winner],challenger:panels[i],use});
  if(use)winner=i;
  trace.pick=winner?arr[winner].d:null;trace.ms=ms();
  progress(trace);
 }
 return trace;
}
