import {assets} from '../operations-cover/identity.mjs';
import {memberCounts} from '../operations-alliance/membership.mjs';

// Strategy-side instance consent. Economics still owns pair option value and
// the decision to realize funds; an authorized sale is never a forced sale.
export function releaseSurplusRoles(o,c,ctx,options,memory={}){
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),d=ctx.demand;
 const selected=new Set(ctx.best.selectedUids),held=new Set(memory.bridge?.heldUids||[]);
 const final=o.public.round>=(o.public.bossRound||14)+1;
 const crowded=!o.own.hand.some(x=>!x),groups=new Map(),release=new Set(),keep=new Set();
 const repeat=new Set(ctx.profile.repeatNames||[]),audit=[];
 for(const p of all){const id=c.chess[p.id].baseId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(p);}
 const naked=p=>p.uid>=0&&!p.items?.length&&!held.has(p.uid);
 const offer=(p,reason)=>{if(naked(p)){release.add(p.uid);audit.push({uid:p.uid,reason});}};
 for(const group of groups.values()){
  const name=c.chess[group[0].id].canonicalFullName;
  const futureProducer=(c.chess[group[0].id].garrisonIds||[]).some(id=>{
   const g=c.garrisons[id];return g?.eventType==='SERVER_REFRESH_SHOP'||g?.effectType==='SERVER_ONCE_GOLD_WITH_BOND_CONDITION';
  });
  const reserveProducer=repeat.has(name)||futureProducer;
  const gold=group.filter(p=>c.chess[p.id].isGolden),normal=group.filter(p=>!c.chess[p.id].isGolden);
  // A plain identity keeps the cheaper copy. Its gold can still carry real
  // combat loss, which saleSequence measures before publishing a price.
  if(options.route==='siracusa'&&name==='德克萨斯'&&gold.length&&normal.length){
   const holder=normal[0];keep.add(holder.uid);
   for(const p of gold)offer(p,'ordinary-copy-keeps-identity; gold-value-is-measured-combat-only');
  }
  if(group.length<2)continue;
  // Duplicate selected producers remain useful. Unselected normals of a
  // producer are not thrown away just because its first gold already exists.
  for(const p of group){
   if(selected.has(p.uid)||keep.has(p.uid))continue;
   const redundantGold=!reserveProducer&&c.chess[p.id].isGolden&&gold.some(q=>q.uid!==p.uid);
   // Two ordinary copies are a live promotion option, not a redundant
   // identity. Only a selected gold can replace a lone ordinary holder.
   const mergeN=c.config.economy.mergeCountOverrides?.[c.chess[p.id].baseId]||c.config.economy.mergeCount||3;
   const redundantHolder=!reserveProducer&&normal.length<mergeN-1&&gold.some(q=>q.uid!==p.uid&&selected.has(q.uid));
   const honeysuckle=options.route==='siracusa'&&name==='忍冬'&&gold.length&&(gold.length>=2||crowded);
   // A generic ordinary-field selection must not liquidate its only gold
   // support before the separate BOSS roster is selected. Keep one strongest
   // copy; final income/refresh production is the explicit exception.
   const finalSurplus=final&&(futureProducer||!c.chess[p.id].isGolden||gold.some(q=>q.uid!==p.uid));
   if(finalSurplus||redundantGold||redundantHolder||honeysuckle)
    offer(p,finalSurplus?'final-combat-unused-copy':honeysuckle?'Honeysuckle-established-producer; release-surplus-option':redundantGold?'unused-second-gold':'owned-field-copy-covers-role');
  }
 }
 // Unique reserves are not automatically useless because the ordinary proxy
 // omitted them. Existing lifecycle/capacity valuation still handles them.
 // In particular, startup/control support remains meaningful in BOSS combat.
 // Preserve the existing boss membership floor, cumulatively and with the
 // cheapest identity representative when current combat does not require it.
 const home=ctx.profile.homeId;
 if(home){
  const counts=memberCounts(o,c,all.map(p=>p.uid))[home];
  const fieldCounts=memberCounts(o,c,ctx.best.selectedUids)[home];
  // The route already reports its homeGoal; do not invent a higher target.
  const reachable=Math.min(ctx.profile.homeGoal||0,counts?.count||0);
  const floor=final?Math.max(0,...(c.bonds[home]?.thresholds||[]).filter(n=>n<=reachable)):fieldCounts?.active?fieldCounts.count:0;
  let retained=all.filter(p=>!release.has(p.uid));
  for(const p of all.filter(p=>release.has(p.uid)).sort((a,b)=>Number(c.chess[a.id].isGolden)-Number(c.chess[b.id].isGolden)||a.uid-b.uid)){
   if((memberCounts(o,c,retained.map(p=>p.uid))[home]?.count||0)>=floor)break;
   // Harmony/transfer identities can preserve the same threshold too.
   const trial=[...retained,p];
   if((memberCounts(o,c,trial.map(p=>p.uid))[home]?.count||0)>(memberCounts(o,c,retained.map(p=>p.uid))[home]?.count||0)){retained=trial;keep.add(p.uid);}
  }
 }
 for(const uid of keep)release.delete(uid);
 d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]).filter(uid=>!release.has(uid)),...keep])];
 d.economy.disposableUids=[...new Set([...(d.economy.disposableUids||[]),...release])].filter(uid=>!keep.has(uid));
 // Existing economic-body semantics mean permanent instance retirement. These
 // are only surplus authorizations, and must keep their measured sale loss.
 d.economy.economicBodyUids=(d.economy.economicBodyUids||[]).filter(uid=>!release.has(uid)&&!keep.has(uid));
 d.explanation.surplusRoles=audit.filter(x=>release.has(x.uid));
}
