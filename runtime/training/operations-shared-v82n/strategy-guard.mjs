// Last-mile veto after all planner/equipment services. No hidden engine state.
// A rejected action is logged and stops this PREP; never replace it by resource edits.
export function strategyGuard(o,d,decision) {
  const a=decision.action;
  if(!a)return decision;
  let reason;
  if(a.t==='g.refresh'&&(d.refreshControl===-1||d.search.specialRefresh==='save'))reason='策略禁止本次刷新';
  if(a.t==='g.levelUp'&&o.own.shop.level>=(d.search.maxLevel??6))reason='当前必需启动结构未齐：拒绝越过玩法声明的找牌等级';
  if(a.t==='g.levelUp'&&d.holdForStrength)reason='策略要求本轮留钱补战力，不能以升本花掉预算';
  if(a.t==='g.sell'&&!d.economy.disposableUids.includes(a.uid))reason='策略没有授权出售该角色';
  if(a.t==='g.sell'&&d.economy.protectedStructureUids.includes(a.uid))reason='该角色属于策略明确保留名单';
  if(!reason)return decision;
  return {...decision,action:null,reason:'strategy-veto',veto:{reason,action:a,stageId:d.stageId},unsupported:'strategy-veto',log:[...(decision.log||[]),{event:'strategy-veto',reason,action:a}]};
}

