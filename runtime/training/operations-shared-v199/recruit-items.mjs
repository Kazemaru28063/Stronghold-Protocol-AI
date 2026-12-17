import {pieceBonds} from '../operations-alliance/membership.mjs';
import {permitsRefresh} from '../operations-common/refresh-permission.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,normalGroups,itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {cardDemand,wantsCard} from './demand.mjs';
import {quoteRecruitPhone} from './phone-value.mjs';
import {smallPhoneProducerGoal} from './kaz-phone-goal.mjs';
import {equipmentPolicy,afterVisiblePurchases,acquisitionRisk,couponBranches,liquidReserve,phoneFundingSafe} from './item-risk.mjs';
import {fundingTolerance} from './contract.mjs';

const names=new Set(['紧急调度券','简易通讯机','寻呼模块']);
const people=o=>assets(o).filter(p=>p.kind==='chess');
const signature=o=>JSON.stringify(o.own.shop.slots.map(s=>s&&!s.sold?[s.id,s.kind]:null));
const eligibleReceiver=(o,d)=>people(o).find(p=>p.items.length<2&&!d.economy?.protectedEquipmentSlots?.includes(p.uid));
function goalAlive(o,goal,d){return goal?.round===o.public.round&&(!goal.goalTier||goal.goalTier===d.search.tier)&&(goal.t!=='g.buy'||o.own.shop.slots[goal.slot]?.id===goal.id&&!o.own.shop.slots[goal.slot]?.sold)&&(goal.t!=='g.levelUp'||o.own.shop.level===goal.level);}
function wantedIds(o,c,d,ctx){
 const ids=new Set(d.cards.filter(x=>wantsCard(d,c,x.id)&&x.purpose!=='bridge-reserve').map(x=>x.id));
 for(const [id,v]of Object.entries(d.cardValues||{}))if(v.retain)ids.add(id);
 return ids;
}
function frame(o,goal){return goal?{...goal,round:o.public.round,level:o.own.shop.level}:null;}
function fundingGoal(o,c,d,decision){
 if(decision.acquisitionGoal)return frame(o,decision.acquisitionGoal);
 const bridge=decision.state.bridge;
 if(bridge&&o.own.shop.level<bridge.buyTier&&o.own.funds<o.own.shop.upgradePrice)
  return frame(o,{t:'g.levelUp',required:o.own.shop.upgradePrice+(d.search.allowDeferredBridgePurchase?0:bridge.cost),goalTier:d.search.tier});
 if(d.search.allowUpgrade&&d.search.tier>o.own.shop.level&&o.own.funds<o.own.shop.upgradePrice)
  return frame(o,{t:'g.levelUp',required:o.own.shop.upgradePrice+Math.max(d.repair?.reserve||0,d.search.purchaseReserve||0),goalTier:d.search.tier});
 if(d.search.phase!=='done'&&permitsRefresh(d)&&!decision.state.settling&&o.own.funds<o.own.shop.refreshPrice&&d.search.currentAccess)
  return frame(o,{t:'g.refresh',required:o.own.shop.refreshPrice,goalTier:d.search.tier});
 return null;
}
function reservePurchases(o,c,d,goal){
 if(!goal)return goal;
 if(goal.t!=='g.buy')return{...goal,lossLimit:d.fundingLimit??d.search.goalUrgency??5};
 const request=cardDemand(d,c,goal.id),lossLimit=fundingTolerance({value:request?.strategicValue??5,urgency:request?.strategicUrgency??5});
 const purchases=o.own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold)return[];if(slot===goal.slot)return[{slot,id:s.id,price:s.price}];if(s.kind!=='chess')return[];const req=cardDemand(d,c,s.id);
  return slot===goal.slot||req&&(req.urgency==='now'||req.purpose==='key'&&req.priority>=100)?[{slot,id:s.id,price:s.price}]:[];
 });
 return {...goal,purchases,lossLimit};
}
function use(o,c,item,recipient,decision,goal,retain,estimate,purpose){
 const action={t:'g.equip',itemUid:item.uid,targetUid:recipient.uid};
 if(!checkAction(o,action,c).plausible)return null;
 return {action,reason:`${purpose==='funding'?'按当前支出兑现':'为当前构筑使用'}${c.items[item.id].name}；结果揭示后再取其它储备，不预支随机所得`,
  acquisitionIntent:{kind:'redeem',itemUid:item.uid,itemId:item.id,purpose,goal:frame(o,goal),retainIds:[...retain],originalUids:people(o).map(p=>p.uid),estimate}};
}

// A full bench can still redeem a held phone. The engine consumes it before
// the recruits arrive. Never anticipate a sale or a merge to make room.
export function redeemProducerPhoneAtCapacity(o,c,d,decision,ctx,earlyHome=false){
 const held=assets(o).filter(p=>p.kind==='item'&&p.ownerUid==null&&
  (earlyHome?c.items[p.id]?.name==='简易通讯机':smallPhoneProducerGoal(o,c,d,c.items[p.id]))&&String(p.uid)!==process.env.TEMPO406_CONTROLLED_PAGER_UID);
 if(!held.length)return null;
 const policy=d.equipmentPolicy||equipmentPolicy(o,c,d,ctx.profile,ctx.options);
 for(const it of held){
  const item=c.items[it.id],estimate=quoteRecruitPhone(o,c,d,item,earlyHome?0:undefined);
  if(earlyHome?!estimate.pureHome:(!estimate.producerGoal||!(estimate.chance>0)))continue;
  const recipient=people(o).find(p=>p.uid===estimate.recipient);
  if(!recipient)continue;
  const risk=acquisitionRisk(o,c,d,{...item,uid:it.uid},recipient,decision.state,policy);
  if(!risk.safe)continue;
  const retain=wantedIds(o,c,d,ctx);for(const id of estimate.producerGoals??[estimate.producerGoal])if(id)retain.add(id);
  const result=use(o,c,it,recipient,decision,null,retain,{...estimate,unsafeChance:risk.unsafeChance},'search');
  if(result)return result;
 }
 return null;
}

export function recruitItemService(o,c,d,decision,ctx){
 const state=decision.state,policy=d.equipmentPolicy||equipmentPolicy(o,c,d,ctx.profile,ctx.options);
 const tx=state.recruitTransaction;
 if(tx){
  if(!goalAlive(o,tx.goal,d)||o.own.funds>=tx.goal.required){state.recruitTransaction=null;}
  else{
   const sell=tx.saleUids.map(uid=>people(o).find(p=>p.uid===uid)).find(p=>p&&d.economy.disposableUids.includes(p.uid)&&!p.items.length&&!tx.retainIds.includes(c.chess[p.id]?.baseId)&&(d.saleValues.find(v=>v.uid===p.uid)?.loss??Infinity)<=(tx.goal.lossLimit??d.search.goalUrgency??5));
   if(sell&&checkAction(o,{t:'g.sell',uid:sell.uid},c).plausible)return{action:{t:'g.sell',uid:sell.uid},reason:'随机招募未命中本次目标：兑现实际获得的闲人，再重算原支出',acquisitionIntent:{kind:'liquidate',uid:sell.uid,goal:tx.goal}};
   state.recruitTransaction=null;
  }
 }
 if(state.recruitPrepared&&(!goalAlive(o,state.recruitPrepared.goal,d)||state.recruitPrepared.shop!==signature(o)))state.recruitPrepared=null;
 const receiver=eligibleReceiver(o,d);if(!receiver)return null;
 const held=assets(o).filter(p=>p.kind==='item'&&names.has(c.items[p.id]?.name)&&String(p.uid)!==process.env.TEMPO406_CONTROLLED_PAGER_UID);
 const retain=wantedIds(o,c,d,ctx),goal=reservePurchases(o,c,d,state.recruitPrepared?.goal||fundingGoal(o,c,d,decision));
 for(const it of held){
  const rec=c.items[it.id],phone=rec.name!=='紧急调度券';
  const estimate=phone?quoteRecruitPhone(o,c,d,rec,process.env.STRONGHOLD_OPS552==='1'?0:undefined):null;
  const last=process.env.STRONGHOLD_OPS552==='1'?o.public.round>=(o.public.bossRound??14):process.env.STRONGHOLD_OPERATIONS545==='1'&&o.public.round>=(o.public.hiddenRound??15);
  if((process.env.STRONGHOLD_OPS552==='1'||!last)&&(estimate?.reserve||estimate?.producerGoal&&!estimate.chance))continue;
  const target=phone?people(o).find(p=>p.uid===estimate.recipient)||receiver:receiver;
  const risk=acquisitionRisk(o,c,d,{...rec,uid:it.uid},target,state,policy);
  if(!risk.safe){
   // A still-useful bridge must survive. Splitting is only a last-resort
   // preparation for an actual visible purchase while continuing at this tier.
   const plan=afterVisiblePurchases(o,c,d,ctx,state);
   if(!phone&&risk.hazards.length&&risk.room>=risk.count&&goal?.t==='g.buy'&&o.own.funds<goal.required&&liquidReserve(o,c,d)<goal.required&&!state.bridge&&plan.kind==='stay'){
    const selected=new Set(ctx.best.selectedUids),repeat=new Set(Object.entries(d.cardValues||{}).filter(([,v])=>v.production).map(([id])=>c.chess[id]?.canonicalFullName));
    const hazard=risk.hazards[0],group=normalGroups(o,c).get(hazard.id)||[];
    const candidate=group.find(p=>d.economy.disposableUids.includes(p.uid)&&!d.economy.protectedStructureUids?.includes(p.uid)&&!selected.has(p.uid)&&!p.items.length&&!repeat.has(c.chess[p.id].canonicalFullName)&&!state.retainedAcquisitions?.some(x=>x.uid===p.uid)&&(d.saleValues.find(v=>v.uid===p.uid)?.loss??Infinity)<=goal.lossLimit);
    if(candidate){
     const q=structuredClone(o);for(const zone of ['board','hand','temp'])q.own[zone]=q.own[zone].map(p=>p?.uid===candidate.uid?null:p).filter((p)=>zone==='board'?!!p:true);
     q.own.funds+=chessFinance(candidate.id,c)?.sale||0;
     const after=acquisitionRisk(q,c,d,{...rec,uid:it.uid},target,state,policy);
     const branches=after.safe?couponBranches(q,c,d,rec,after,retain,goal):[];
     if(branches.length&&branches.every(x=>x.canFinish))return{action:{t:'g.sell',uid:candidate.uid},reason:'仍需留本找其它key：先拆非核心对子避免券提前碰；其它筹资等券揭示后再做',acquisitionIntent:{kind:'prepare',itemUid:it.uid,goal,shop:signature(o),releasedUid:candidate.uid}};
    }
   }
   continue;
  }
  if(phone){
   if(estimate.producerGoal){
    return use(o,c,it,target,decision,null,[...new Set([...retain,...(estimate.producerGoals??[estimate.producerGoal])])],{...estimate,unsafeChance:risk.unsafeChance},'search');
   }
   // A pager exposes choices before the final gain. Requiring every possible
   // single choice to remain affordable is conservative; the actual reward
   // result is bound below, not the earlier equipment-use action.
   const canCash=phoneFundingSafe(o,c,d,rec.name==='寻呼模块'?{...risk,kind:'pool',count:1}:risk,retain,goal);
   const heldValue=process.env.STRONGHOLD_OPS552==='1'&&(pieceBonds(target,c).length===1||estimate.preferredReceiver)&&estimate.expectedValue>0&&estimate.outcomes?.length&&((decision.action?.t==='g.refresh'&&!o.own.shop.freeRefreshes)||!decision.action||last);
   if(canCash||!goal&&(heldValue||last||estimate.usefulChance>=policy.minimumUsefulChance&&estimate.expectedValue>=.65))
    return use(o,c,it,target,decision,goal,retain,{unsafeChance:risk.unsafeChance,...estimate},canCash?'funding':'search');
   continue;
  }
  const branches=couponBranches(o,c,d,rec,risk,retain,goal);
  const usefulChance=branches.filter(b=>b.retained.length).reduce((n,b)=>n+b.probability,0);
  // If buying the revealed shop, reserve the most expensive draws for the
  // coupon. The preceding purchases must be affordable without its proceeds.
  if(risk.rows.length>risk.count&&risk.rows.every(r=>retain.has(r.id))){
   const paid=[...risk.rows].sort((a,b)=>a.price-b.price||a.slot-b.slot).slice(0,risk.rows.length-risk.count);
   if(o.own.funds>=paid.reduce((s,r)=>s+r.price,0)+(d.repair?.reserve||0)){
    const r=paid[0],action={t:'g.buy',slot:r.slot};
    if(checkAction(o,action,c).plausible)return{action,reason:'已能自费完成便宜目标，留最贵目标给调度券；不预支券的随机收入',purchaseRequest:cardDemand(d,c,r.id)};
   }
  }
  const funding=goal&&branches.length&&branches.every(x=>x.canFinish);
  const search=!goal&&usefulChance>=policy.minimumUsefulChance&&decision.action?.t!=='g.levelUp';
  if(funding||search)return use(o,c,it,target,decision,goal,retain,{branches,usefulChance,unsafeChance:0,discountedReserve:policy.reserveDiscount*Math.min(risk.count,risk.rows.length)},funding?'funding':'search');
 }
 return null;
}

export function recruitSearchPurchase(o,c,d,decision,ctx){
 const action=decision.action,goal=reservePurchases(o,c,d,decision.acquisitionGoal||(action?.t==='g.buy'&&o.own.shop.slots[action.slot]?.kind==='chess'?{t:'g.buy',slot:action.slot,id:o.own.shop.slots[action.slot].id,required:o.own.shop.slots[action.slot].price}:null));
 if(!goal||goal.t!=='g.buy'||!cardDemand(d,c,goal.id)||assets(o).some(p=>p.kind==='item'&&c.items[p.id]?.name==='紧急调度券'))return null;
 const recipient=eligibleReceiver(o,d);if(!recipient)return null;
 const retain=wantedIds(o,c,d,ctx),policy=d.equipmentPolicy||equipmentPolicy(o,c,d,ctx.profile,ctx.options);
 for(const [slot,s]of o.own.shop.slots.entries()){
  const rec=c.items[s?.id];if(!s||s.sold||rec?.name!=='紧急调度券'||s.price>o.own.funds||!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  const q=structuredClone(o);q.own.funds-=s.price;q.own.shop.slots[slot]={...s,sold:true};
  const risk=acquisitionRisk(q,c,d,rec,recipient,decision.state,policy);if(!risk.safe)continue;
  const branches=couponBranches(q,c,d,rec,risk,retain,goal);
  const chance=branches.filter(x=>x.goalTaken).reduce((n,b)=>n+b.probability,0);
  const value=branches.reduce((n,b)=>n+b.probability*(b.cash+b.slots.reduce((v,i)=>v+(retain.has(c.chess[o.own.shop.slots[i].id].baseId)?o.own.shop.slots[i].price:0),0)),0)-s.price;
  if(branches.length&&branches.every(b=>b.canFinish)&&chance>=policy.minimumUsefulChance&&value>.05)
   return{action:{t:'g.buy',slot},reason:'为已揭示目标购买调度券：全部结果仍能兑现目标，且省钱期望为正；不把随机命中当作必得',itemPurchaseIntent:{purpose:'search',goal:frame(o,goal),chance,expectedSaving:value,policy}};
 }
 return null;
}

export function filterRecruitRequests(o,c,d,ctx,memory){
 const policy=d.equipmentPolicy||equipmentPolicy(o,c,d,ctx.profile,ctx.options);
 d.items=d.items.filter(req=>{
  if(policy.blockedPurchaseIds?.includes(req.id))return false;
  const rec=c.items[req.id];if(!['简易通讯机','寻呼模块'].includes(rec?.name))return true;
  const target=people(o).find(p=>p.uid===req.recipient);if(!target)return false;
  return acquisitionRisk(o,c,d,rec,target,memory,policy).safe;
 });
}

// Called only after the normal route has exhausted current executable actions.
// There is no sale to buy a bank, and no assumed future payout in affordability.
export function recruitStoragePurchase(o,c,d,decision,ctx){
 const policy=d.equipmentPolicy||equipmentPolicy(o,c,d,ctx.profile,ctx.options);
 if(!policy.bankRandomRecruit||decision.action||decision.requestedAction||o.public.round>=(o.public.bossRound||14)||!eligibleReceiver(o,d))return null;
 if(assets(o).some(p=>p.kind==='item'&&names.has(c.items[p.id]?.name)))return null;
 const cash=assets(o).filter(p=>p.kind==='item').reduce((s,p)=>s+(itemFinance(p.id,c)?.kind==='cash'?itemFinance(p.id,c).min:0),0);
 const visible=d.cards.some(r=>o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===r.id&&s.price<=o.own.funds+cash));
 if(visible)return null;
 for(const [slot,s]of o.own.shop.slots.entries()){
  const rec=c.items[s?.id];if(!s||s.sold||!rec||!['紧急调度券','简易通讯机'].includes(rec.name)||s.price>o.own.funds||s.price>2)continue;
  if(policy.blockedPurchaseIds?.includes(rec.id))continue;
  if(smallPhoneProducerGoal(o,c,d,rec))continue;
  if(rec.name==='简易通讯机'&&!policy.stayAtLowTier)continue;
  if(!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  // A normal body with the same stored cash also offers deployment and shop
  // replenishment. Only prefer the coupon when body storage is unavailable.
  const body=o.own.shop.slots.some(x=>x&&!x.sold&&x.kind==='chess'&&x.price<=s.price&&!c.chess[x.id]?.isGolden&&(normalGroups(o,c).get(c.chess[x.id]?.baseId)||[]).length<2&&chessFinance(x.id,c)?.sale>=1);
  if(body)continue;
  return{action:{t:'g.buy',slot},reason:'当前主线无法兑现，把会过期余钱存为折价随机招募资产；不是现金，也不要求立即使用',itemPurchaseIntent:{purpose:'reserve',discountedValue:policy.reserveDiscount,policy}};
 }
 return null;
}

export function recordRecruitResult(before,after,decision,memory,c){
 const intent=decision.acquisitionIntent;if(!intent)return;
 if(intent.kind==='prepare'){memory.recruitPrepared=intent;return;}
 if(intent.kind==='liquidate'){if(memory.recruitTransaction)memory.recruitTransaction.saleUids=memory.recruitTransaction.saleUids.filter(uid=>uid!==intent.uid);return;}
 if(intent.kind!=='redeem')return;
 if(decision.action?.t==='g.equip'&&c.items[intent.itemId]?.name==='寻呼模块'&&after.own.shop.rewardOffer){memory.recruitChoice=intent;return;}
 memory.recruitChoice=null;
 memory.recruitPrepared=null;
 const prior=new Set(intent.originalUids),gained=people(after).filter(p=>!prior.has(p.uid));
 const taken=intent.goal?.t==='g.buy'&&(!after.own.shop.slots[intent.goal.slot]||after.own.shop.slots[intent.goal.slot].sold);
 // A phone can supply the target without consuming its visible shop slot.
 const targetObtained=intent.goal?.t==='g.buy'&&gained.some(p=>c.chess[p.id]?.baseId===c.chess[intent.goal.id]?.baseId)||intent.goal?.t==='g.refresh'&&gained.some(p=>intent.retainIds.includes(c.chess[p.id]?.baseId));
 const saleUids=gained.filter(p=>!c.chess[p.id]?.isGolden&&!intent.retainIds.includes(c.chess[p.id]?.baseId)&&!p.items.length).map(p=>p.uid);
 // A requested key/counter remains a construction purchase even when a
 // coupon supplied it. Do not let a subsequent stock-return service erase it.
 const acquiredKeep=gained.filter(p=>intent.retainIds.includes(c.chess[p.id]?.baseId));
 const keepIds=new Set(acquiredKeep.map(p=>p.uid));
 memory.retainedAcquisitions=[...(memory.retainedAcquisitions||[]).filter(x=>!keepIds.has(x.uid)),...acquiredKeep.map(p=>({uid:p.uid,round:after.public.round,purpose:'random-recruit-target'}))];
 memory.recruitTransaction=intent.goal&&!taken&&!targetObtained?{goal:intent.goal,retainIds:intent.retainIds,saleUids}:null;
 if(intent.goal?.t==='g.levelUp')memory.accessFunding={round:after.public.round,fromLevel:after.own.shop.level,required:intent.goal.required,goalTier:intent.goal.goalTier};
 if(targetObtained&&intent.goal?.t==='g.buy')memory.recruitSatisfied={round:after.public.round,id:c.chess[intent.goal.id]?.baseId};
 memory.lastRecruitOutcome={round:after.public.round,source:intent.itemId,purpose:intent.purpose,gained:gained.map(p=>({uid:p.uid,id:p.id})),targetObtained:!!targetObtained,goalCompleted:!!taken||!!targetObtained};
}

