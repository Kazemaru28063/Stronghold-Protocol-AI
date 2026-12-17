import {assets} from '../operations-cover/identity.mjs';
import {memberCounts,pieceBonds} from '../operations-alliance/membership.mjs';

const people=o=>assets(o).filter(p=>p.kind==='chess');
const without=(o,uid)=>({...o,own:{...o.own,board:o.own.board.filter(p=>p.uid!==uid),hand:o.own.hand.map(p=>p?.uid===uid?null:p),temp:o.own.temp.filter(p=>p?.uid!==uid)}});

// Strategic stock value, NOT coins and NOT a simulated contribution estimate.
// Bench talents must not be confused with deployed strength. Final-round
// stock has no future production horizon; current battle value is priced by
// the ordinary roster-removal evaluator separately.
export function productionReserve201(o,c,p,options,memory={}){
 const r=c.chess[p.id],round=o.public.round,final=(o.public.bossRound||14)+1;
 const gold=r.isGolden?2:1;
 if(r.canonicalFullName==='拉普兰德'&&options.route==='siracusa'){
  const refreshes=options.refreshLedger?.count??memory.refreshes??0;
  const triggers=round>=final?0:Math.min(3,Math.max(0,final-round-1)+(refreshes===0?1:0));
  return{kind:triggers?'strong-bench-production':'production-retired',value:4*gold*triggers,remainingTriggers:triggers};
 }
 if(['波登可','调香师'].includes(r.canonicalFullName)){
  // These small, automatic end-PREP talents still work on the bench. Never
  // call them worthless, but neither makes the holder permanently unsellable.
  const amount=(r.canonicalFullName==='调香师'?2:1)*gold;
  return{kind:'minor-bench-production',value:.25*amount*Math.min(3,Math.max(0,final-round+1))};
 }
 return{kind:'roster-or-reserve',value:0};
}

export function refineRetention201(o,c,ctx,options,memory={}){
 if(!options.saleLifecycle201)return;
 const d=ctx.demand,all=people(o),selected=new Set(ctx.best.selectedUids),round=o.public.round;
 const full=!o.own.hand.some(p=>!p)||o.own.temp.some(Boolean);
 if(round<8&&!full)return;
 const hard=new Set([...all.filter(p=>p.uid<0).map(p=>p.uid),
  ...(memory.bridge?.heldUids||[]),
  ...(memory.retainedAcquisitions||[]).filter(x=>x.round===round).map(x=>x.uid),
  ...(d.explanation.bossStructure161?.protectedUids||[])]);
 const rows=all.map(p=>({uid:p.uid,name:c.chess[p.id].canonicalFullName,selected:selected.has(p.uid),
  ...productionReserve201(o,c,p,options,memory),equipped:!!p.items?.length}));
 const rowById=new Map(rows.map(x=>[x.uid,x]));
 // Reserve a concrete minimal set of identities, not every copy carrying a
 // preferred covenant. Removing two interchangeable cards must not remove
 // both of the alternatives required to reopen the home covenant later.
 const home=ctx.profile.homeId,counts=memberCounts(o,c,all.map(p=>p.uid));
 const floor=home&&!counts[home]?.disabled?Math.max(0,...(c.bonds[home]?.thresholds||[]).filter(n=>n<=counts[home].count&&n<=ctx.profile.homeGoal)):0;
 let reserve=all.slice();
 const order=all.filter(p=>!selected.has(p.uid)&&!hard.has(p.uid)).sort((a,b)=>
  rowById.get(a.uid).value-rowById.get(b.uid).value||Number(c.chess[a.id].isGolden)-Number(c.chess[b.id].isGolden)||c.chess[a.id].tier-c.chess[b.id].tier||a.uid-b.uid);
 if(floor)for(const p of order){const rest=reserve.filter(q=>q.uid!==p.uid);if(memberCounts(o,c,rest.map(q=>q.uid))[home].count>=floor)reserve=rest;}
 if(floor)for(const p of reserve)if(!selected.has(p.uid)&&pieceBonds(p,c).includes(home))hard.add(p.uid);
 // The immediate missing core remains a real commitment. Historical buy-key
 // lists and repeat lists alone no longer lock all surplus copies forever.
 if(round<(o.public.bossRound||14))for(const target of ctx.profile.targets||[]){
  const owned=all.filter(p=>c.chess[p.id].baseId===target.baseId);
  if(owned.length&&!owned.some(p=>selected.has(p.uid)))hard.add(owned.sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||a.uid-b.uid)[0].uid);
 }
 const release=new Set();
 for(const p of all)if(!selected.has(p.uid)&&!hard.has(p.uid))release.add(p.uid);
 // In the final battle a repeat refresh producer is an ordinary combat body,
 // even when the roster proxy selected it. Price that combat loss; do not
 // turn its earlier production job into an unconditional lifetime lock.
 if(round>=(o.public.bossRound||14))for(const p of all)
  if(['production-retired','strong-bench-production'].includes(rowById.get(p.uid).kind)&&!hard.has(p.uid))release.add(p.uid);
 // Only verify a small number of old field bodies. This uses the SAME public
 // inventory and cached strategy evaluator, never a future purchase or a
 // call back from placement. Higher-value field cores keep their old consent.
 const transitions=all.filter(p=>selected.has(p.uid)&&!hard.has(p.uid)&&c.chess[p.id].tier<=2&&rowById.get(p.uid).value<2)
  .sort((a,b)=>c.chess[a.id].tier-c.chess[b.id].tier||a.uid-b.uid).slice(0,2);
 if(round>=10&&all.length>(o.own.deployCap||8))for(const p of transitions){
  const after=ctx.evaluate(without(o,p.uid));
  const newNeed=after.unmetNeeds.some(n=>!ctx.best.unmetNeeds.some(x=>x.id===n.id));
  const needs=ctx.best.components?.foundation196?.requirements||{};
  const breaks=Object.entries(needs).some(([id,n])=>(ctx.best.counts[id]?.count||0)>=n&&(after.counts[id]?.count||0)<n);
  if(!newNeed&&!breaks&&after.currentScore>=ctx.best.currentScore-.6&&after.futureScore>=ctx.best.futureScore-.3){release.add(p.uid);rowById.get(p.uid).kind='owned-replacement-for-transition';}
 }
 d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]).filter(uid=>!release.has(uid)),...hard])];
 d.economy.disposableUids=[...new Set([...(d.economy.disposableUids||[]),...release])].filter(uid=>!hard.has(uid));
 // Keep private calculation data inside strategy. Only the existing numeric
 // sale consent/order and diagnostic explanations cross to operations.
 ctx.retention201={rows,rowById,home,floor};
 d.explanation.retention201={full,home,floor,rows:rows.map(r=>({...r,released:release.has(r.uid),hard:hard.has(r.uid)})),
  scope:'finite production reserve plus actual roster removal; equipment is recoverable, not a permanent role'};
}

export function preserveSaleStructure201(o,c,ctx){
 const r=ctx.retention201;if(!r)return true;
 const counts=memberCounts(o,c,people(o).map(p=>p.uid));
 if(r.floor&&(counts[r.home]?.count||0)<r.floor)return false;
 const requirements=ctx.best.components?.foundation196?.requirements||{};
 return Object.entries(requirements).every(([id,n])=>(ctx.best.counts[id]?.count||0)<n||(counts[id]?.count||0)>=n);
}
