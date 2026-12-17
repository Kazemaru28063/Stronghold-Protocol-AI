// Last-mile veto after all planner/equipment services. No hidden engine state.
// A rejected action is logged and stops this PREP; never replace it by resource edits.
export function strategyGuard(o,d,decision) {
  const a=decision.action;
  if(!a)return decision;
  let reason;
  if(a.t==='g.refresh'&&d.search.specialRefresh==='save')reason='策略保留特殊刷新：拒绝会消耗该次数的手动刷新';
  if(a.t==='g.levelUp'&&o.own.shop.level>=(d.search.maxLevel??6))reason='当前必需启动结构未齐：拒绝越过玩法声明的找牌等级';
  if(!reason)return decision;
  return {...decision,action:null,reason:'strategy-veto',veto:{reason,action:a,stageId:d.stageId},unsupported:'strategy-veto',log:[...(decision.log||[]),{event:'strategy-veto',reason,action:a}]};
}
