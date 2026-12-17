// Explain how this already-scored request is treated; no strategy inference.
export function requestDispositions(o,c,d,decision){
 const a=decision.action,bridge=decision.state?.bridge;
 return d.cards.filter(r=>r.strategicValue!=null).flatMap(r=>{
  const slot=o.own.shop.slots.findIndex(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===r.id);
  if(slot<0)return[];
  let treatment='pending',reason='尚未到本轮序列中的兑现位置';
  if(a?.t==='g.buy'&&a.slot===slot){treatment='buy';reason='执行已评分购买';}
  else if((a?.t==='g.sell'||a?.t==='g.equip')&&decision.acquisitionGoal?.slot===slot){treatment='fund';reason='先兑现当前真实缺口';}
  else if(r.deferMerge&&(a?.t==='g.refresh'||a?.t==='g.freeze'&&o.own.shop.frozen)){
   treatment='skip-merge-option';reason='当前阶段仍需寻找启动牌或积累生产者；不为该第三张提前结束搜索，也不在错误等级碰';
  }else if(a?.t==='g.refresh'&&r.urgency==='after-search'){
   treatment='replaceable-search';reason='策略标为搜索结束后补强；保留购牌预算，允许下次商店替代';
  }else if((bridge?.id===r.id||decision.retainedSlot===slot)&&(o.own.shop.frozen||a?.t==='g.freeze')){
   treatment='freeze';reason=bridge?'保留跨本奖励机会':'本轮资金不足，冻结明确需求';
  }else if(a?.t==='g.refresh'){
   treatment='unresolved-skip';reason='刷新将丢弃已评分需求，需要审查';
  }
  return[{id:r.id,slot,value:r.strategicValue,urgency:r.strategicUrgency,treatment,reason}];
 });
}

