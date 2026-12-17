import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {counterOption} from '../operations-alliance/counter-plan-v81x.mjs';
const people=o=>assets(o).filter(p=>p.kind==='chess');
const remove=(o,uid)=>({...o,own:{...o.own,...Object.fromEntries(['board','hand','temp'].map(z=>[z,o.own[z].map(p=>p?.uid===uid?null:p).filter(p=>z!=='board'||p)]))}});
const criticalIds=new Set(['opening-holder','recovery','anti-air','effective-hit-count','sustained-anti-air','reveal','elemental-recovery']);
// Private strategy assembly. No callbacks or new fields are sent to operations.
// Migration policies explicitly preserve the few existing route differences.
export function strategyTransactions(semantics){return{
 saleSequence:(...args)=>saleSequence(...args,semantics),
 purchaseRequests:(...args)=>purchaseRequests(...args,semantics)
};}
function saleSequence(o,c,ctx,options,stats,utility,recoveryUids=[],semantics={}){
 const d=ctx.demand,all=people(o),protectedSet=new Set(d.economy.protectedStructureUids||[]);
 const eligible=new Set([...(d.economy.disposableUids||[]),...(d.economy.coreSaleUids||[]),...(d.economy.upgradeSaleUids||[]),...recoveryUids]);
 // A strategy-authorized release remains authorized irrespective of whether
 // operations later uses it for a purchase, upgrade or a capacity shortage.
 // Pair option value is intentionally not part of strategic role usefulness.
 for(const p of all)if(p.uid<0)protectedSet.add(p.uid);
 const valueRows=all.map(p=>{
  let economicBody=d.economy.economicBodyUids?.includes(p.uid);
  const counterReserveLoss=semantics.counterReserve?Math.max(0,-counterOption(o,remove(o,p.uid),c,options).gain):0;
  // A sellable home identity is not necessarily permanently useless.
  // Reuse existing membership and removal values; do not add a contract flag.
  const home=semantics.instanceEconomy&&ctx.profile.homeId&&pieceBonds(p,c).includes(ctx.profile.homeId);
  if(counterReserveLoss>0||semantics.instanceEconomy&&home)economicBody=false;
  const canSell=eligible.has(p.uid)&&!protectedSet.has(p.uid),selected=ctx.best.selectedUids.includes(p.uid);
  // Kept units never compete with purchases for funding, so do not run an
  // expensive remove-and-reselect for them. Their useful/protected flag is
  // exact strategy consent; the displayed magnitude is a labelled role proxy.
  const role=ctx.best.roles.find(x=>x.uid===p.uid)||{};
  let loss=selected?Math.max(1,(role.ground||0)+(role.air||0)+(role.tank||0)+(role.regen||0)+(role.control||0)):1,currentLoss=loss,futureLoss=0,extraCritical=[];
  if(canSell){stats.rosterEvaluations++;const q=remove(o,p.uid),after=ctx.evaluate(q);loss=Math.max(0,utility.total(o,ctx.best)-utility.total(q,after));currentLoss=Math.max(0,ctx.best.currentScore-after.currentScore);futureLoss=Math.max(0,ctx.best.futureScore-after.futureScore);extraCritical=after.unmetNeeds.filter(n=>criticalIds.has(n.id)&&!ctx.best.unmetNeeds.some(x=>x.id===n.id)).map(n=>n.id);}
  if(semantics.instanceEconomy&&economicBody&&(currentLoss>0||futureLoss>0||extraCritical.length))economicBody=false;
  if(economicBody){loss=0;futureLoss=0;}
  // A known counter kept on the bench has the same option value on sale as
  // on purchase. Use a floor, not a second copy of current-field value.
  loss=Math.max(loss,counterReserveLoss);
  return{economicBody,...(semantics.counterReserve?{counterReserveLoss}:{}),uid:p.uid,id:p.id,baseId:c.chess[p.id]?.baseId,loss,currentLoss,futureLoss,selected,canSell,extraCritical,valuation:canSell?'roster-removal':'protected-role-proxy'};
 });
 // A full bench requires a strategy-owned release decision. Capacity release
 // is NOT a declaration of permanent worthlessness; preserve its measured loss.
 if(semantics.capacityRelease&&o.own.hand.length&&!o.own.hand.some(x=>!x)&&!valueRows.some(x=>x.canSell&&all.some(p=>p.uid===x.uid&&p.zone!=='board'))){
  const candidates=all.filter(p=>p.uid>=0&&p.zone!=='board');
  const ranked=candidates.map(p=>{
   const after=remove(o,p.uid);stats.rosterEvaluations++;const next=ctx.evaluate(after);
   const critical=next.unmetNeeds.filter(n=>criticalIds.has(n.id)&&!ctx.best.unmetNeeds.some(x=>x.id===n.id)).length;
   return {p,critical,loss:Math.max(0,utility.total(o,ctx.best)-utility.total(after,next),-counterOption(o,after,c,options).gain)};
  }).sort((a,b)=>a.critical-b.critical||a.loss-b.loss||a.p.uid-b.p.uid);
  const best=ranked[0];
  if(best&&all.length>1){const row=valueRows.find(x=>x.uid===best.p.uid);row.canSell=true;row.loss=best.loss;row.economicBody=false;row.valuation='capacity-release-measured';protectedSet.delete(row.uid);}
 }
 const candidates=valueRows.filter(v=>v.canSell).sort((a,b)=>a.loss-b.loss||a.uid-b.uid),sales=[];
 let q=o,best=ctx.best,cumulativeLoss=0;
 for(const row of candidates){
  const p=people(q).find(p=>p.uid===row.uid);if(!p)continue;
  // Never use a hypothetical future purchase to justify selling the last
  // currently owned deployment body or the strategy's fixed protected units.
  if(people(q).length<=1)break;
  const after=remove(q,p.uid);stats.rosterEvaluations++;
  const next=ctx.evaluate(after),sequenceCounterLoss=semantics.counterReserve?Math.max(0,-counterOption(q,after,c,options).gain):0,sequenceLoss=Math.max(row.economicBody?0:Math.max(0,utility.total(q,best)-utility.total(after,next)),sequenceCounterLoss);
  // Operations may skip an earlier sale. Retain both estimates and quote the
  // conservative one instead of assuming that an unsold predecessor vanished.
  const standaloneLoss=row.loss,loss=Math.max(standaloneLoss,sequenceLoss);
  cumulativeLoss+=loss;
  sales.push({...row,loss,standaloneLoss,sequenceLoss,...(semantics.counterReserve?{sequenceCounterLoss}:{}),cumulativeLoss,order:sales.length,reason:'strategy-cumulative-removal',hasEquipment:!!p.items?.length});
  q=after;best=next;
 }
 const allowed=new Set(sales.map(x=>x.uid));
 return{sales,unitValues:valueRows,protectedUids:all.filter(p=>!allowed.has(p.uid)).map(p=>p.uid)};
}
function purchaseRequests(o,c,ctx,stats,utility,semantics={}){
 const d=ctx.demand;
 return o.own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold||s.kind!=='chess')return[];
  const r=d.cards.find(x=>x.id===c.chess[s.id]?.baseId);
  // Pair creation is owned by operations, not by the strategy purchase head.
  if(!r||r.acquire==='pair'||r.purpose==='bridge-reserve')return[];
  // Preserve legacy counter admission while its 'due' field is only a K/round
  // heuristic, not proof that this roster can safely defer the purchase.
  // The rejected hard-filter experiment is recorded in strategy-foundation220.
  const projection=ctx.project(c.chess[s.id]),rosterGain=projection.after.score-ctx.best.score;
  const constructionGain=utility.progress(projection.q.observation)-utility.progress(o);
  const counterReserve=semantics.purchaseCounter&&r.purpose==='counter'?Math.max(0,r.counter?.value||0):0;
  // An optional field upgrade needs an actual strategic increment. A merge
  // also carries a reward opportunity, whose economics belongs to operations;
  // do not accidentally suppress that separate use here.
  // A deferred side option with no measured roster OR construction increment
  // is only consideration, not a purchase commitment. Explicit normal/now
  // side construction is preserved (including its first, not-yet-active card).
  // Counters are separate: their timing heuristic is not evidence of safety.
  const optionalImprovement=r.purpose==='field-upgrade'||r.purpose==='side-layer'&&r.urgency==='after-search';
  if(optionalImprovement&&!projection.q.projection?.autoMergePossible&&rosterGain+constructionGain+counterReserve<=0)return[];
  // A second benched support is not a mandatory strategic purchase when
  // the scorer's ONLY increment is its generic pair reserve bonus. Keep its
  // usefulness in the ordinary value table; operations decides pair spending.
  // Require an exact existing-model decomposition, not a new role guess.
  if(r.purpose==='side-layer'&&r.acquire==='repeat'&&!projection.q.projection?.autoMergePossible&&constructionGain<=0&&counterReserve===0){
   const before=ctx.best,after=projection.after,bp=before.components?.preference,ap=after.components?.preference;
   const name=c.chess[s.id]?.canonicalFullName,old=bp?.reserveRoles?.find(x=>x.name===name),next=ap?.reserveRoles?.find(x=>x.name===name);
   const pairIncrement=old&&!old.on&&next&&!next.on&&old.copies<2&&next.copies>=2?.6*(ap.weights?.future??0)*(ap.inventoryHorizon??0):0;
   const sameField=before.selectedUids?.length===after.selectedUids?.length&&before.selectedUids?.every(uid=>after.selectedUids.includes(uid));
   if(pairIncrement>0&&sameField&&Math.abs(after.currentScore-before.currentScore)<1e-9&&Math.abs(rosterGain-pairIncrement)<1e-9)return[];
  }
  const value=Math.max(.1,rosterGain+constructionGain+counterReserve);
  const urgency=r.urgency==='now'?10:r.urgency==='after-search'?2:6;
  return[{...r,slot,chessId:s.id,price:s.price,value,valueParts:{rosterGain,constructionGain,...(semantics.purchaseCounter?{counterReserve}:{})},urgency,urgencyLabel:r.urgency||'normal',suggestedOrder:0}];
 // Recommendation and magnitude answer different questions. Preserve the
 // teacher's construction order (key/member/repair), then prefer the cheaper
 // equivalent route. A large immediate roster delta must not silently turn a
 // useful but expensive substitute into the next construction objective.
 // The common marginal value remains the consent budget for liquidation.
 }).sort((a,b)=>b.urgency-a.urgency||(b.priority||0)-(a.priority||0)||a.price-b.price||b.value-a.value||a.slot-b.slot).map((x,i)=>({...x,suggestedOrder:i}));
}
