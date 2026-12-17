import {signature}from '../placement/environment.mjs';
import {measure}from './common.mjs';
import {check,prefer}from './policy.mjs';
// Reuse the initial paired fight if and only if a second independent pair
// also fits. Do not promote a layout on a single lucky fight. Results on
// the evaluation panel live in judge.mjs and are never available here.
export function staged(m,options,remaining){
 const cache=new Map(),screened=[],trace=[];
 let calls=0,estimated=m.boss?255:85,best=options[0],finished=false;
 const cost=()=>Math.max(24,estimated*1.2);
 function record(v){
  const k=signature(v.d);
  if(!cache.has(k))cache.set(k,[]);
  return cache.get(k);
 }
 function duel(v,j){
  const arr=record(v);
  if(arr[j])return true;
  if(remaining()<=cost())return false;
  const t=performance.now();
  const draw=measure(m,v.d,j===0?'fast595-screen':'fast595-check',Math.max(0,j-1));
  const elapsed=performance.now()-t;
  estimated=calls?.68*estimated+.32*elapsed:elapsed;
  calls++;
  if(remaining()<=0)return false;
  if(j===0)screened.push(v);
  arr.push(draw);return true;
 }
 if(options.length>1&&duel(best,0)){
  for(const node of options.slice(1)){
   if(!duel(node,0))break;
   const ref=record(best),alt=record(node);
   if(!prefer(m,ref.slice(0,1),alt))continue;
   if(!duel(best,1)||!duel(node,1))break;
   const accepted=check(m,ref.slice(0,2),alt.slice(0,2));
   trace.push({vs:best.source,name:node.source,accepted});
   if(accepted)best=node;
  }
 }
 return {best,trace,calls,screened:screened.length};
}