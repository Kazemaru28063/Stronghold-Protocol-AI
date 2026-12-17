import {ordinaryEquipmentValue,conversionSlotReserved,conversionChoices} from '../operations-alliance/capacity-v71.mjs';
import {bankingDecision} from './banking.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {specialEquipmentCandidates,copyCandidates} from '../operations-alliance/equipment-v71.mjs';
import {consumableCandidates} from '../operations-alliance/consumables-v21.mjs';
import {cardDemand} from './demand.mjs';
import {phoneTarget} from './item-demand.mjs';
import {surplusEquipment,storedGarmentUse} from './surplus-equipment.mjs';
import {equipmentRecovery,sideConversion} from './equipment-recovery.mjs';
import {releaseSurplusPairForPurchase} from './pair-pipeline.mjs';
import {recruitItemService,recruitStoragePurchase,recruitSearchPurchase} from './recruit-items.mjs';
import {randomRecruitNames,acquisitionRisk,equipmentPolicy} from './item-risk.mjs';

// Inventory services cannot refresh / level / change the route. The operations
// planner remains the sole owner of those actions and final freeze state.
export function nativeServices(o,c,d,decision,{best,evaluate,options,capacity,profile}) {
  // An inventory service replaces the proposed action. Its unexecuted buy /
  // sale metadata must not be committed as though the proposal happened.
  const wrap=(action,reason,extra={})=>({...decision,action,reason,requestedAction:undefined,unsupported:undefined,
    economic:undefined,purchaseRequest:undefined,funding:undefined,completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,...extra});
  if(decision.state.trade)return decision;
  if(o.own.personalChoice){const p=o.own.personalChoice;return wrap({t:'g.choice',idx:0,choiceId:p.id},'选择已揭示个人选项；专门效果尚未迁移，明确按展示首项降级',{degradation:'personal-choice-first-visible'});}
  if(o.own.shop.rewardOffer){
    const rewardTargets=new Set(d.search.rewardTargetIds||d.search.targetIds);
    const itemOutcomes=o.own.shop.rewardOffer.source==='item'?new Map((d.phoneOutcomes||[]).map(x=>[x.id,x.value])):null;
    const ranked=o.own.shop.rewardOffer.slots.flatMap((s,idx)=>{
      if(!s||s.sold)return[];let value=0;const r=c.chess[s.id],request=r&&cardDemand(d,c,s.id);
      if(r){const q=projectVisibleGain(o,{uid:-982000-idx,id:s.id,kind:'chess',items:[]},c).observation,after=evaluate(q);
        value=(itemOutcomes?(itemOutcomes.get(r.baseId)||0)*100:rewardTargets.has(r.baseId)?100:request?50+request.priority/10:0)+after.score-best.score;
      }else value=itemFinance(s.id,c)?8:1;
      return[{action:{t:'g.reward',idx},value}];
    }).sort((a,b)=>b.value-a.value);
    const top=ranked[0];if(top){if(checkAction(o,top.action,c).plausible)return wrap(top.action,'在已揭示奖励中先选当前 key，再比较名单提升',decision.state.recruitChoice?{acquisitionIntent:decision.state.recruitChoice}:{});
      const fix=capacity({incomingId:c.chess[o.own.shop.rewardOffer.slots[top.action.idx]?.id]?.baseId});if(fix)return wrap(fix.action,fix.reason);return wrap(null,'reward-capacity-unresolved',{requestedAction:top.action});}
  }
  if(decision.legality?.reason==='HAND_FULL'){
    const incoming=decision.requestedAction?.t==='g.buy'?o.own.shop.slots[decision.requestedAction.slot]:null;
    const fix=capacity({incomingId:c.chess[incoming?.id]?.baseId})||releaseSurplusPairForPurchase(o,c,d,decision,{best,profile});return fix?wrap(fix.action,fix.reason,{pairCapacity:fix.pairCapacity}):decision;
  }
  const recruit=recruitItemService(o,c,d,decision,{best,evaluate,options,profile});
  if(recruit)return wrap(recruit.action,recruit.reason,recruit);
  const recruitBuy=recruitSearchPurchase(o,c,d,decision,{best,evaluate,options,profile});
  if(recruitBuy)return wrap(recruitBuy.action,recruitBuy.reason,recruitBuy);
  const release=d.economy.releaseToTeamUids?.find(uid=>!best.selectedUids.includes(uid)&&!d.economy.deferredEconomyUids?.includes(uid));
  if(release!=null&&checkAction(o,{t:'g.sell',uid:release},c).plausible)return wrap({t:'g.sell',uid:release},'释放已无上场或主线用途、队友公开在玩的本家牌；保留核心、对策、副盟约与装备载体',{teamRelease:{uid:release,source:'public active teammate covenant'}});
  const all=assets(o),safe=all.filter(p=>p.kind==='chess'&&p.items.length<2),target=safe.find(p=>best.selectedUids.includes(p.uid))||safe[0];
  const recovery=equipmentRecovery(o,c,d,best,options);if(recovery)return wrap(recovery.action,recovery.reason);
  const conversion=conversionChoices(o,c,{best,options})[0];
  if(conversion){const action={t:'g.equip',itemUid:conversion.it.uid,targetUid:conversion.p.uid};if(checkAction(o,action,c).plausible)return wrap(action,'先完成已持有的本家转职组合，再分配普通装备');}
  const side=sideConversion(o,c,d,best,options);if(side)return wrap(side.action,side.reason);
  for(const it of all.filter(p=>p.kind==='item')){
    const f=itemFinance(it.id,c),receiver=safe.find(p=>!conversionSlotReserved(o,c,p,it,options));if(f&&f.kind!=='cash'&&receiver)return wrap({t:'g.equip',itemUid:it.uid,targetUid:receiver.uid},'启用已持有的收入玩偶；不占用当前购牌资金或转职槽位');
  }
  const xs=[...specialEquipmentCandidates(o,c,{best,options,evaluate}),...copyCandidates(o,c,{best,options,evaluate}),
    ...consumableCandidates(o,c,{best,options}).filter(x=>!['紧急调度券','简易通讯机','寻呼模块'].includes(x.consumableIntent?.name))];
  for(const it of all.filter(p=>p.kind==='item')){
    const r=c.items[it.id],p=r?.params||{};
    if(r?.itemType!=='EQUIP'||itemFinance(it.id,c)||r.requiresBondId||r.canGiveBond||r.giveBondId||p.damage>0||p.max_hp<0||/博士投影|灼燃维式重锤/.test(r.name))continue;
    if(!((p.atk||0)+(p.def||0)+(p.max_hp||0)+(p.attack_speed||0)+(p.sp_recovery_per_sec||0)>0))continue;
    const candidates=safe.map(piece=>({piece,value:ordinaryEquipmentValue(o,c,piece,it,{best})})).filter(x=>x.value>0&&!conversionSlotReserved(o,c,x.piece,it,options)).sort((a,b)=>b.value-a.value);
    if(candidates[0])xs.push({action:{t:'g.equip',itemUid:it.uid,targetUid:candidates[0].piece.uid},value:5+candidates[0].value,reason:'按实际技能、属性与预留转职槽分配已持有装备'});
  }
  const equip=xs.filter(x=>{
    if(!(x.value>0&&checkAction(o,x.action,c).plausible))return false;
    const it=all.find(p=>p.uid===x.action.itemUid),rec=c.items[it?.id],recipient=all.find(p=>p.uid===x.action.targetUid);
    return !rec||!randomRecruitNames.has(rec.name)||acquisitionRisk(o,c,d,{...rec,uid:it.uid},recipient,decision.state,d.equipmentPolicy||equipmentPolicy(o,c,d,profile,options)).safe;
  }).sort((a,b)=>b.value-a.value)[0];
  if(equip)return wrap(equip.action,equip.reason);
  const garment=storedGarmentUse(o,c,d,best,options);if(garment&&checkAction(o,garment.action,c).plausible)return wrap(garment.action,garment.reason);
  if(d.economy.kaz){
    const bank=bankingDecision(o,c,d,decision);if(bank)return wrap(bank.action,bank.reason,{economic:bank.economic});
    const reserve=recruitStoragePurchase(o,c,d,decision,{best,evaluate,options,profile});if(reserve)return wrap(reserve.action,reserve.reason,reserve);
    if(!decision.action&&!decision.requestedAction){const extra=surplusEquipment(o,c,d,best,options);if(extra)return wrap(extra.action,extra.reason);}
    return decision;
  }
  // Banking is considered when a meaningful purchase/search cannot execute.
  if(!decision.action||decision.action.t==='g.freeze'&&o.own.shop.frozen){
    const choices=o.own.shop.slots.flatMap((s,slot)=>{
      if(!s||s.sold||s.kind!=='item'||!checkAction(o,{t:'g.buy',slot},c).plausible)return[];
      const f=itemFinance(s.id,c);if(!f)return[];
      const good=f.kind==='cash'?f.min>=s.price:f.kind==='next-income'?f.count>=s.price:best.roles.length>=6&&!best.unmetNeeds.length&&(o.public.bossRound||14)-o.public.round>=3;
      return good?[{slot,value:f.kind==='cash'?2:1}]:[];
    }).sort((a,b)=>b.value-a.value);
    if(choices[0])return wrap({t:'g.buy',slot:choices[0].slot},'当前缺少可执行主线动作，将会过期的现金变成经济装备储备');
  }
  return decision;
}
