import {permitsRefresh} from '../operations-common/refresh-permission.mjs';
import {shopAccess} from './shop-access.mjs';
// Last-mile veto after all planner/equipment services. No hidden engine state.
// A rejected action is logged and stops this PREP; never replace it by resource edits.
export function strategyGuard(o,d,decision) {
  const a=decision.action;
  if(!a)return decision;
  let reason;
  if(a.t==='g.refresh'&&!permitsRefresh(d))reason='策略禁止本次刷新';
  const scheduled=decision.pageOrder,postAccess=scheduled&&scheduled.fromLevel===o.own.shop.level&&
    (scheduled.round===o.public.round||!scheduled.advance&&scheduled.round+1===o.public.round)&&
    d.afterPurchases?.kind==='access'&&shopAccess(o.own.shop.level,d.afterPurchases.targetTier,d.stageId,o.own.bandId).canAdvance;
  if(a.t==='g.levelUp'&&o.own.shop.level>=(d.search.maxLevel??6)&&!postAccess)reason='当前必需启动结构未齐：拒绝越过玩法声明的找牌等级';
  const swap=decision.state?.openingExchange, visible=swap&&o.own.shop.slots[swap.slot];
  const namedSwap=a.t==='g.sell'&&d.economy.openingSwapUids?.includes(a.uid)&&
    swap?.round===o.public.round&&swap.outgoing===a.uid&&visible?.id===swap.id&&visible.kind==='chess'&&!visible.sold;
  const consent=decision.capacityConsent,req=consent?.request;
  const slot=req?.t==='g.buy'?o.own.shop.slots[req.slot]:req?.t==='g.reward'?o.own.shop.rewardOffer?.slots?.[req.idx]:null;
  // A conversion transfer is never a general permission to sell the carry.
  const move=d.equipment?.transfer;
  let relocate=false;
  if(move?.sameCarry&&a.t==='g.sell'&&move.from===a.uid&&decision.state?.movingConversion?.to===move.to&&
     o.public.round>=(o.public.hiddenRound??15)&&!o.own.temp.some(Boolean)){
    const roster=[...o.own.hand,...o.own.board].filter(Boolean);
    const from=roster.find(u=>u.uid===move.from&&u.id===move.fromId),to=roster.find(u=>u.uid===move.to&&u.id===move.toId);
    relocate=from?.items?.length===2&&to?.items?.length===0&&move.items.length===2&&
      from.items.every(it=>move.items.includes(it.uid))&&o.own.hand.filter(x=>!x||x.uid===move.from).length+o.own.temp.length>=2;
  }
  if(move?.parked&&a.t==='g.sell'&&a.uid===move.from&&decision.state?.movingConversion?.to===move.to&&
     o.public.round>=(o.public.bossRound??14)&&!o.own.temp.some(Boolean)&&move.items?.length===1){
    const donor=o.own.hand.find(q=>q?.uid===move.from&&q.id===move.fromId);
    const carry=[...o.own.hand,...o.own.board].find(q=>q?.uid===move.to&&q.id===move.toId);
    relocate=donor?.items?.length===1&&donor.items[0].uid===move.items[0]&&carry?.items?.length===1&&
      carry.items[0].uid===move.converter&&!move.roster.includes(move.from)&&move.roster.includes(move.to);
  }
  if(move?.finalPackage&&a.t==='g.sell'&&a.uid===move.from&&decision.state?.movingConversion?.to===move.to&&
     o.public.round>=(o.public.hiddenRound??15)&&!o.own.temp.some(Boolean)&&move.items.length===2){
    const confirmed=move.confirmed&&d.closeout?.field?.includes(move.to)&&!d.closeout.field.includes(move.from);
    const donor=(confirmed?[...o.own.board,...o.own.hand]:o.own.hand).find(p=>p?.uid===move.from&&p.id===move.fromId);
    const carry=[...o.own.board,...o.own.hand].find(p=>p?.uid===move.to&&p.id===move.toId);
    relocate=donor?.items?.length>0&&donor.items.length<=o.own.hand.filter(p=>!p||p.uid===donor.uid).length&&
      donor.items.every(i=>move.items.includes(i.uid))&&
      carry?.items.some(i=>i.uid===move.replace)&&!move.roster.includes(move.from)&&move.roster.includes(move.to)&&
      move.items.every(id=>[...donor.items,...carry.items,...o.own.hand].some(it=>it?.uid===id));
  }
  const release=process.env.STRONGHOLD_OVERFLOW557==='1'&&a.t==='g.sell'&&consent?.uid===a.uid&&slot&&!slot.sold&&slot.price<=o.own.funds&&
    consent.round===o.public.round&&consent.offerId===slot.id&&consent.price===slot.price&&
    o.own.hand.every(Boolean)&&d.economy.slotFallback?.some(v=>v.uid===a.uid&&(!v.onlyFor||req.t==='g.buy'&&v.onlyFor.includes(slot.id))&&(
     o.own.hand.some(p=>p?.uid===a.uid&&!p.items?.length)||
     v.replaceOnBoard&&o.own.board.some(p=>p?.uid===a.uid&&!p.items?.length)&&o.own.hand.some(p=>p?.kind==='chess')));
  // A single, scoped upgrade authorization is NOT a generic disposable card.
  // Revalidate the exact public quote, owned pair and reserved slot at execution.
  const offer=d.economy.upgradeOffer,bridge=decision.state?.bridge,shop=o.own.shop;
  const upgrade=Number(process.env.SP_REV560)>=13&&a.t==='g.sell'&&offer?.uid===a.uid&&
    d.economy.upgradeSaleUids?.includes(a.uid)&&decision.funding?.onlyNextAction&&
    decision.funding.required===shop.upgradePrice&&o.own.funds+1===shop.upgradePrice&&
    shop.level===3&&shop.frozen&&d.search.allowDeferredBridgePurchase&&d.search.tier>=5&&
    bridge?.bridge&&bridge.buyTier===4&&bridge.rewardTier===5&&bridge.need===1&&
    bridge.heldUids.length===2&&new Set(bridge.heldUids).size===2&&!bridge.heldUids.includes(a.uid)&&
    bridge.picks.some(q=>q.id===bridge.id&&shop.slots[q.slot]?.id===q.id&&!shop.slots[q.slot].sold)&&
    bridge.heldUids.every(uid=>[...o.own.board,...o.own.hand].some(p=>p?.uid===uid&&p.id===bridge.id))&&
    [...o.own.board,...o.own.hand].some(p=>p?.uid===offer.uid&&p.id===offer.id&&!p.items?.length);
  if(a.t==='g.sell'&&!namedSwap&&!release&&!relocate&&!upgrade&&!d.economy.disposableUids.includes(a.uid))reason='策略没有授权出售该角色';
  if(a.t==='g.sell'&&!namedSwap&&!release&&!relocate&&d.economy.protectedStructureUids.includes(a.uid))reason='该角色属于策略明确保留名单';
  if(!reason)return decision;
  return {...decision,action:null,reason:'strategy-veto',veto:{reason,action:a,stageId:d.stageId},unsupported:'strategy-veto',log:[...(decision.log||[]),{event:'strategy-veto',reason,action:a}]};
}

