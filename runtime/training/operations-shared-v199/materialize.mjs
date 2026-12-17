import {visibleMergeWindow} from './merge-window560.mjs';
import {allowOptionalOffer} from './miracle-investment.mjs';
import {CONTRACT_VERSION} from './contract.mjs';
import {projectionInStock} from './advanced-equipment.mjs';
import {materializeShopAccess} from './shop-access.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {isBeacon} from '../operations-alliance/beacon-v127.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {maintainContractPairs} from './pair-portfolio.mjs';
import {quoteRecruitPhone} from './phone-value.mjs';
import {acquisitionRisk} from './item-risk.mjs';
import {admittedStudentPurchases} from '../operations-common/student-purchase-roles.mjs';

// Cheap reconciliation of an already inferred plan with real cash/UIDs. This
// function contains no route/model evaluation and cannot invent sale consent.
import {preferAirCover} from '../operations-cover/early-air.mjs';
export function materializeContract(o,c,f,plan,memory,{bought=new Set(),options={}}={}){
 const people=assets(o).filter(p=>p.kind==='chess'),live=new Set(people.map(p=>p.uid));
 const sales=f.sales.filter(x=>live.has(x.uid)),protectedSet=new Set(f.protectedUids.filter(uid=>live.has(uid)));
 const known=new Set([...sales.map(x=>x.uid),...protectedSet]);
 for(const p of people)if(!known.has(p.uid)){
  const v=f.cardValues[c.chess[p.id]?.baseId];
  // The shop score was already supplied before this economic purchase. New
  // unknown/random cards invalidate upstream; useful planned buys stay kept.
  const bank=memory.bankAcquisitions?.some(x=>x.uid===p.uid&&x.round===o.public.round);
  if(v&&(v.useValue===0||bank)&&(!p.items?.length||f.explanation?.retention201))sales.push({uid:p.uid,id:p.id,baseId:c.chess[p.id]?.baseId,loss:0,cumulativeLoss:0,order:sales.length,economicBody:true,reason:'previously-scored-economic-body'});
  else protectedSet.add(p.uid);
 }
 const liveOffer=p=>process.env.STRONGHOLD_NEEDS558==='1'&&p.shopRole?p.price<=o.own.funds:
  process.env.STRONGHOLD_OPS556!=='1'||p.purpose!=='transition'||o.public.round<=3&&o.own.funds>=p.price;
 const visible=admittedStudentPurchases(o,c,f.purchases.filter(p=>liveOffer(p)&&!bought.has(p.slot)&&o.own.shop.slots[p.slot]?.id===p.chessId&&!o.own.shop.slots[p.slot]?.sold));
 const steps=admittedStudentPurchases(o,c,plan.steps.filter(s=>liveOffer(s)&&!bought.has(s.slot)));
 const next=steps.find(s=>o.own.shop.slots[s.slot]?.id===s.chessId&&!o.own.shop.slots[s.slot]?.sold);
 const request=next&&visible.find(x=>x.slot===next.slot&&x.chessId===next.chessId);
 // Already scored alternatives may be purchased out of the recommended
 // order. A deferred third copy remains visible for freeze/upgrade planning.
 // Future-only requests (not in this frame) cannot be bought early.
 const cards=visible.filter(p=>p.deferMerge||steps.some(s=>s.slot===p.slot&&s.chessId===p.chessId)).map(p=>({...p,urgency:p.urgencyLabel,allowDeferredMerge:p.deferMerge||p.urgencyLabel!=='now',strategicValue:p.value,strategicUrgency:p.urgency,funding:'commitment'}));
 const groups=normalGroups(o,c),unitValues=f.unitValues.filter(x=>live.has(x.uid));
 const d={version:'stronghold.operations.demand/2',contractVersion:plan.version,stageId:f.stageId,refreshControl:f.refreshControl,
  inputEncoding:{version:plan.inputs?.version,catalogFingerprint:plan.inputs?.catalogFingerprint,unitRows:plan.inputs?.units?.length||0,enemyRows:plan.inputs?.enemies?.length||0,learnedScorer:false},
  search:{...(process.env.STRONGHOLD_OPS552==='1'?{allowDeferredBridgePurchase:f.allowDeferredBridgePurchase===true}:{}),bridgeIds:[...groups.keys()].filter(id=>f.cardValues[id]?.investment),growthIds:Object.entries(f.cardValues).filter(([,v])=>v.production).map(([id])=>id)},
  ...(f.supplementReview?{supplementReview:f.supplementReview.map(r=>{
   const scheduled=r.accepted&&cards.some(x=>x.slot===r.slot&&x.shopRole===r.role);
   return r.accepted&&!scheduled?{...r,accepted:false,reason:'superseded-in-plan'}:r;
  })}:{}),
  cards,items:structuredClone(f.items||[]),repair:f.repair,phoneOutcomes:f.phoneOutcomes,equipmentPolicy:f.equipmentPolicy,
  cardValues:f.cardValues,unitValues,saleValues:sales,protectedUids:[...protectedSet],reward:f.reward,personalChoice:f.personalChoice,equipment:f.equipment,
  selectedUids:f.selectedUids.filter(uid=>live.has(uid)),assessment:f.assessment,
  economy:{...structuredClone(f.economy),disposableUids:sales.map(x=>x.uid),coreSaleUids:[],upgradeSaleUids:[],protectedStructureUids:[...protectedSet],releaseToTeamUids:[],releasePairUids:[],saleValues:sales},
  explanation:f.explanation,constructionProgress:f.constructionProgress};
 // Later-only needs remain behind their predecessor's hypothetical frame.
 d.purchaseSequence=steps.map(s=>({slot:s.slot,id:s.id,value:s.value,urgency:s.urgency,
  request:{id:s.id,slot:s.slot,purpose:s.purpose,acquire:s.acquire,funding:'commitment',urgency:s.urgencyLabel}}));
 d.economy.reserveCash=Math.max(d.repair?.reserve||0,steps.filter(s=>s.slot!==request?.slot&&!o.own.shop.slots[s.slot]?.sold).reduce((n,s)=>n+(o.own.shop.slots[s.slot]?.price||0),0));
 d.search.investmentBlockedIds=Object.entries(f.cardValues).filter(([,v])=>!v.investment).map(([id])=>id);
 materializeShopAccess(o,d,f.nextKeyTier,plan.frames.at(-1).nextKeyTier);
 // Only a completed projection can justify acting on the post-purchase target.
 // An unknown promotion reward ends the projection before its new target exists.
 d.pageProjectionComplete=!plan.steps.at(-1)?.merge &&
  plan.frames.at(-1).afterSlots?.length===plan.steps.length &&
  plan.steps.every(s=>bought.has(s.slot)||steps.includes(s));
 if(process.env.STRONGHOLD_YAN_SIX556==='1'&&options.branch==='duyaoye'&&o.own.shop.level===5&&
    o.public.round<(o.public.bossRound??14)&&people.some(p=>c.chess[p.id]?.canonicalFullName==='夕')&&
    !people.some(p=>c.chess[p.id]?.canonicalFullName==='溯光星源')&&
    o.own.funds>=o.own.shop.upgradePrice+4&&!d.cards.some(x=>x.causesMerge||x.urgency==='now')){
  d.search.maxLevel=6;d.search.allowUpgrade=true;d.search.pairSearch=false;
  d.search.priorityAccess={reason:'已有夕且未见星源，保留一张六本牌的资金再开放升六'};
 }
 if(Number(process.env.SP_REV560)>0)visibleMergeWindow(o,c,d,groups,options.branch);
 // The strategy's single conditional offer is scoped to a real, frozen
 // bridge. Include it only in the upgrade list, never the disposable list.
 const up=d.economy.upgradeOffer;
 if(up&&live.has(up.uid)&&protectedSet.has(up.uid)&&o.own.shop.frozen&&
    d.search.allowDeferredBridgePurchase&&o.own.funds+1===o.own.shop.upgradePrice&&
    d.search.tier>o.own.shop.level&&o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&
      groups.get(s.id)?.length===2&&d.search.bridgeIds.includes(s.id))){
   d.protectedUids=d.protectedUids.filter(uid=>uid!==up.uid);
   d.economy.protectedStructureUids=d.protectedUids;
   d.economy.upgradeSaleUids=[up.uid];
   // All cash and sale lists outside the upgrade branch remain unchanged.
 }
 maintainContractPairs(o,c,d,memory,options);
 allowOptionalOffer(o,c,d);
 // A retained plan or a supplement can nominate the same item under another purpose.
 if(d.items.some(x=>c.items[x.id]?.name?.includes('博士投影'))&&projectionInStock(o,c))
  d.items=d.items.filter(x=>!c.items[x.id]?.name?.includes('博士投影'));
 if(assets(o).some(p=>p.kind==='item'&&isBeacon(c.items[p.id])))d.items=d.items.filter(x=>x.purpose!=='beacon-key-access');
 // Reprice economic acquisition items after the pair portfolio is known.
 // No roster callback or second strategy inference crosses this boundary.
 const phoneNames=new Set(['简易通讯机','寻呼模块']);
 const nominatedPhones=d.items.filter(x=>phoneNames.has(c.items[x.id]?.name));
 const reservePhones=d.items.filter(x=>{
  const offer=o.own.shop.slots[x.slot];
  return x.purchaseForLater===true&&offer&&!offer.sold&&offer.id===x.id&&phoneNames.has(c.items[x.id]?.name);
 });
 d.items=d.items.filter(x=>!phoneNames.has(c.items[x.id]?.name));
 if(!assets(o).some(p=>p.kind==='item'&&phoneNames.has(c.items[p.id]?.name)))for(const [slot,s] of o.own.shop.slots.entries()){
  const r=c.items[s?.id];if(!s||s.sold||!phoneNames.has(r?.name)||d.equipmentPolicy?.blockedPurchaseIds?.includes(r.id))continue;
  const order=nominatedPhones.find(x=>x.id===r.id&&(x.slot==null||x.slot===slot));
  if(plan.version===CONTRACT_VERSION&&!order)continue;
  const estimate=quoteRecruitPhone(o,c,d,r,s.price);
  const receiver=people.find(p=>p.uid===estimate.recipient);
  if(estimate.accepted&&receiver&&acquisitionRisk(o,c,d,r,receiver,memory,d.equipmentPolicy).safe)d.items.push({...order,id:r.id,slot,purpose:'key-access-phone',priority:order?.priority??65,recipient:receiver.uid,phoneEstimate:estimate,reason:estimate.reason});
 }
 // An explicit acquisition for later use survives current-recipient pricing.
 // Equipping remains a separate decision on the next observed inventory.
 for(const order of reservePhones)if(!d.items.some(row=>row.id===order.id&&row.slot===order.slot))d.items.push(order);
 if(options.inventoryBaseline&&process.env.STRONGHOLD_NEEDS558==='1'&&o.own.shop.level>=4){
  // An optional promotion or turnover order cannot finance itself by
  // destroying another pair. The same consent applies to slot pressure.
  // A spare after a completed gold and its first reserve copy is optional
  // at capacity. Keep the first copy and any visible promotion intact.
  if(o.own.hand.every(Boolean)&&!o.own.temp.some(Boolean)&&!o.own.shop.rewardOffer){
   const spares=d.cards.filter(x=>x.acquire==='repeat'&&!x.currentCore&&!x.causesMerge&&!x.deferMerge&&
    Number.isInteger(x.slot)&&x.price<=o.own.funds&&
    people.some(p=>c.chess[p.id]?.isGolden&&c.chess[p.id].baseId===x.id)&&
    groups.get(x.id)?.length===1&&o.own.shop.slots.filter(s=>s&&!s.sold&&s.id===x.id).length===1);
   if(spares.length)d.economy.optionalFullSlots=spares.map(x=>x.slot);
  }
  const pairBudget=d.cards.every(x=>x.priority<=138&&x.purpose!=='key')&&
    !d.items.some(x=>x.funding==='commitment'&&x.purpose!=='rare-key-upgrade');
  if(pairBudget&&!o.own.shop.rewardOffer&&!o.own.temp.some(Boolean)&&
     (d.cards.length||d.items.some(x=>x.exactThird))&&o.public.round<(o.public.bossRound??14)){
   const lock=new Set(people.filter(p=>!c.chess[p.id]?.isGolden&&people.some(q=>q!==p&&q.id===p.id)).map(p=>p.uid));
   // No credit against stored bodies for an optional developmental merge.
   // Coins still work; the normal freeze path retains an unaffordable third.
   if(d.cards.some(x=>x.causesMerge&&x.priority===138&&x.price>o.own.funds)&&!d.items.some(x=>x.exactThird))
    for(const s of d.saleValues)lock.add(s.uid);
   // A full hand is distinct from a cash shortfall. For a funded optional
   // order, skip the order if it would require liquidating another protected pair.
   d.economy.optionalFullSlots=d.cards.filter(x=>!x.currentCore&&!x.deferMerge&&x.price<=o.own.funds&&
    (x.causesMerge||x.priority<=125)&&Number.isInteger(x.slot)).map(x=>x.slot);
   const allowed=x=>!lock.has(x.uid);
   const typed=d.unitValues.some(x=>x.holding);
   const consented=new Set(d.saleValues.filter(x=>x.canSell!==false).map(x=>x.uid));
   d.saleValues=d.economy.saleValues=d.saleValues.filter(allowed);
   d.unitValues=d.unitValues.map(x=>allowed(x)?x:{...x,canSell:false,economicBody:false});
   d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!lock.has(uid));
   // A paid, visible promotion may trade one low-value reserve pair for a
   // reward when every single is indispensable. It cannot finance a roll,
   // a new pair, or a purchase of the very name being released.
   const completionIds=[];
   for(const r of d.cards){
    if(r.deferMerge||!r.id)continue;
    const need=3-(groups.get(r.id)?.length??0);
    const slots=o.own.shop.slots.filter(s=>s&&!s.sold&&s.id===r.id);
    if(need>=1&&need<=2&&slots.length>=need&&slots.slice(0,need).reduce((v,s)=>v+s.price,0)<=o.own.funds)completionIds.push(r.id);
   }
   const safe=(d.economy.slotFallback??[]).filter(allowed);
   // A first copy that advances the three-investor engine is a committed
   // purchase. Keep pre-approved flex pairs as last-resort space, never cash.
   const spaceIds=new Set(completionIds);
   if(typed&&o.own.hand.every(Boolean)&&!o.public.disabledBonds?.includes('investShip')){
    const investors=new Set(people.filter(p=>c.chess[p.id]?.bonds?.includes('investShip')).map(p=>c.chess[p.id].baseId));
    if(investors.size<3)for(const r of d.cards){
     const slot=o.own.shop.slots[r.slot];
     if(r.funding==='commitment'&&!r.deferMerge&&slot?.id===r.id&&!slot.sold&&slot.price<=o.own.funds&&
        c.chess[r.id]?.bonds?.includes('investShip')&&!investors.has(r.id))spaceIds.add(r.id);
    }
   }
   if(spaceIds.size&&o.own.hand.every(Boolean)){
    // Bridge requests can identify a card without a particular shop index.
    // Restore just the permission for one seat on an already funded third.
    // Reuse the pre-lock sale authority. Never spend either partner to roll.
    const funded=typed?completionIds.filter(id=>groups.get(id)?.length===2&&
       d.cards.some(r=>r.id===id&&r.pipeline==='visible-completion'&&!r.deferMerge)):[];
    if(funded.length){
     for(const [i,s] of o.own.shop.slots.entries())if(s&&!s.sold&&s.price<=o.own.funds&&funded.includes(s.id)&&
        !d.economy.optionalFullSlots.includes(i))d.economy.optionalFullSlots.push(i);
    }
    for(const x of d.economy.slotFallback??[]){
     if(allowed(x)||x.onlyFor)continue;
     const unit=people.find(u=>u.uid===x.uid),r=c.chess[unit?.id];
     if(!r||r.isGolden||unit.items.length||r.bonds.includes('investShip')||
        o.own.shop.slots.some(s=>s&&!s.sold&&s.id===unit.id))continue;
     if(x.cost>=20||d.cardValues[r.baseId]?.homeMember||d.cardValues[r.baseId]?.production){
      if(funded.length&&consented.has(x.uid)&&unit.zone==='hand'&&groups.get(r.baseId)?.length===2&&
         d.unitValues.some(u=>u.uid===x.uid&&u.holding&&u.holding!=='core'))
       safe.push({...x,confirmedOnly:true,cost:x.cost+55,onlyFor:funded,reason:'满仓已付得起眼前第三张，只拆一张可替代的备战对子腾位'});
      continue;
     }
     const flex=consented.has(x.uid)&&unit.zone==='hand'&&groups.get(r.baseId)?.length===2&&
       d.unitValues.some(u=>u.uid===x.uid&&u.holding==='flex'&&!u.selected);
     const onlyFor=flex?[...spaceIds]:completionIds;
     if(onlyFor.length)safe.push({...x,confirmedOnly:true,cost:x.cost+25,onlyFor,
       reason:'满仓且已有全款，最后才为成碰或补投资人释放低价值外援对子'});
    }
   }
   d.economy.slotFallback=safe;
   d.protectedUids=d.economy.protectedStructureUids=[...new Set([...d.protectedUids,...lock])];
  }
 }
 if(options.inventoryBaseline&&process.env.STRONGHOLD_NEEDS558==='1')preferAirCover(o,c,d,people);
 return d;
}


