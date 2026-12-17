// Last-mile veto after all planner/equipment services. No hidden engine state.
// A rejected action is logged and stops this PREP; never replace it by resource edits.
import {siracusaFiveUpgradeEvidence} from './siracusa-five-gate.mjs';
import {capacityFromContract} from './native-services-linear.mjs';
export function strategyGuard(o,d,decision,c=null) {
  const a=decision.action;
  if(!a)return decision;
  let reason;
  if(a.t==='g.refresh'&&(d.refreshControl===-1||d.search.specialRefresh==='save'))reason='策略禁止本次刷新';
  if(a.t==='g.levelUp'&&o.own.shop.level>=(d.search.maxLevel??6))reason='当前必需启动结构未齐：拒绝越过玩法声明的找牌等级';
  if(a.t==='g.levelUp'&&d.holdForStrength)reason='策略要求本轮留钱补战力，不能以升本花掉预算';
  if(a.t==='g.levelUp'&&o.own.shop.level===4&&d.search.siracusaFiveGate?.enabled){
    const evidence=c?siracusaFiveUpgradeEvidence(o,c,d):{allowed:false,reason:'missing-catalog-for-native-merge-check'};
    if(!reason&&evidence.reason==='merge-purchase-capacity-pending'){
      const fix=capacityFromContract(o,c,d,{incomingId:evidence.opportunity.id,allowBoard:true});
      if(fix)return {...decision,...fix,reason:'升五碰六前先按已有授权腾出购牌空位：'+fix.reason,economic:undefined,funding:undefined,purchaseRequest:undefined,startAccessSearch:undefined};
    }
    if(!evidence.allowed)reason='叙拉古K0.6升五门槛未满足：'+evidence.reason;
  }
  if(a.t==='g.sell'&&!d.economy.disposableUids.includes(a.uid))reason='策略没有授权出售该角色';
  if(a.t==='g.sell'&&d.economy.protectedStructureUids.includes(a.uid))reason='该角色属于策略明确保留名单';
  if(!reason)return decision;
  return {...decision,action:null,reason:'strategy-veto',veto:{reason,action:a,stageId:d.stageId},unsupported:'strategy-veto',log:[...(decision.log||[]),{event:'strategy-veto',reason,action:a}]};
}

