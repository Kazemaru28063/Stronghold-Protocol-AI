import {performance} from 'node:perf_hooks';
import {withStrategyReadScope} from './strategy-scope.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';

// Strategy-private pipeline. Adapters supply the current route rules; none of
// these functions or caches is exported in the contract sent to operations.
// Branch only on visible purchases. A merge stops this sequence before its
// unseen reward; no speculative branch feeds back into live strategy memory.
export function createStrategyInference({context,compileFrame,routeLineup,encodeStrategyInputs,
 CONTRACT_VERSION,VALUE_SCALE,validateContract,readScope=true,legacyRetiredPurchaseFilter=false}){
 return function inferStrategy(o,c,options,memory={}){
  const run=()=>infer(o,c,options,memory);return readScope?withStrategyReadScope(run):run();
 };
 function infer(o,c,options,memory){
 const start=performance.now(),stats={routeEvaluations:0,rosterEvaluations:0,modelEvaluations:0,modelCacheHits:0,modelMs:0,frames:0},frames=[],steps=[];
 // Hypothetical construction milestones must NEVER mutate live route memory.
 // Only an actually reached frame is committed by the controller afterward.
 options=structuredClone(options);memory=structuredClone(memory);
 // This cache is private to one strategy call. It cannot leak an old wave,
 // hidden state or a counterfactual purchase into a later real observation.
 const evaluations=new Map(),evaluate=q=>{
  const key=JSON.stringify([q,options]);
  if(evaluations.has(key)){stats.modelCacheHits++;return evaluations.get(key);}
  const begin=performance.now(),result=routeLineup(q,c,options);stats.modelEvaluations++;stats.modelMs+=performance.now()-begin;
  evaluations.set(key,result);return result;
 };
 let q=structuredClone(o),ctx=null,inputs=null;
 for(let i=0;i<=o.own.shop.slots.length;i++){
  ctx=context(q,c,options,memory,stats,evaluate);const f=compileFrame(q,c,ctx,options,memory,stats);
  if(legacyRetiredPurchaseFilter&&memory.retiredPurchaseIds?.length)f.purchases=f.purchases.filter(p=>!memory.retiredPurchaseIds.includes(p.id));
  f.purchaseCounts={transition:memory.transitionBuys||0,counter:memory.counterBuys||0};
  if(!inputs)inputs=encodeStrategyInputs(o,c,options,ctx.profile);
  f.afterSlots=steps.map(x=>x.slot);frames.push(f);
  const next=f.purchases.find(p=>!p.deferMerge);if(!next)break;
  const uid=-881000-i,projection=projectVisibleGain(q,{uid,id:next.chessId,kind:'chess',items:[]},c);
  steps.push({...next,virtualUid:uid,afterFrame:frames.length,merge:projection.projection.autoMergePossible});
  // A merge is a structural event; the native reward must be revealed before
  // asking strategy again. Do not invent its result in subsequent frames.
  if(projection.projection.autoMergePossible)break;
  // Predict the bookkeeping of this known purchase as well as its inventory.
  // Otherwise later frames could spend a one-per-PREP repair allowance twice,
  // even though a fresh strategy call would see that allowance already used.
  if(next.purpose==='transition')memory.transitionBuys=(memory.transitionBuys||0)+1;
  if(next.purpose==='counter')memory.counterBuys=(memory.counterBuys||0)+1;
  if(next.acquire!=='pair')memory.retainedAcquisitions=[...(memory.retainedAcquisitions||[]),{uid,round:o.public.round,purpose:next.purpose}];
  q=projection.observation;q.own.shop={...q.own.shop,slots:q.own.shop.slots.map((s,j)=>j===next.slot?{...s,sold:true}:s)};
 }
 stats.frames=frames.length;stats.elapsedMs=performance.now()-start;
 return validateContract({version:CONTRACT_VERSION,valueScale:VALUE_SCALE,
  id:`${o.public.round}:${o.observationId}`,round:o.public.round,level:o.own.shop.level,
  inputs,frames,steps,stats});
 }
}
