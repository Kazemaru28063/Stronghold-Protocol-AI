import {bankingDecision} from './banking.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {specialEquipmentCandidates,copyCandidates} from '../operations-alliance/equipment-v26.mjs';
import {consumableCandidates} from '../operations-alliance/consumables-v21.mjs';
import {cardDemand} from './demand.mjs';
import {phoneTarget} from './item-demand.mjs';

// Inventory services cannot refresh / level / change the route. The operations
// planner remains the sole owner of those actions and final freeze state.
export function nativeServices(o,c,d,decision,{best,evaluate,options,capacity}) {
  // An inventory service replaces the proposed action. Its unexecuted buy /
  // sale metadata must not be committed as though the proposal happened.
  const wrap=(action,reason,extra={})=>({...decision,action,reason,requestedAction:undefined,unsupported:undefined,
    economic:undefined,purchaseRequest:undefined,funding:undefined,completion:undefined,deferredIntent:undefined,...extra});
  if(decision.state.trade)return decision;
  if(o.own.personalChoice){const p=o.own.personalChoice;return wrap({t:'g.choice',idx:0,choiceId:p.id},'选择已揭示个人选项；专门效果尚未迁移，明确按展示首项降级',{degradation:'personal-choice-first-visible'});}
  if(o.own.shop.rewardOffer){
    const ranked=o.own.shop.rewardOffer.slots.flatMap((s,idx)=>{
      if(!s||s.sold)return[];let value=0;const r=c.chess[s.id],request=r&&cardDemand(d,c,s.id);
      if(r){const q=projectVisibleGain(o,{uid:-982000-idx,id:s.id,kind:'chess',items:[]},c).observation,after=evaluate(q);
        value=(d.search.targetIds.includes(r.baseId)?100:request?50+request.priority/10:0)+after.score-best.score;
      }else value=itemFinance(s.id,c)?8:1;
      return[{action:{t:'g.reward',idx},value}];
    }).sort((a,b)=>b.value-a.value);
    const top=ranked[0];if(top){if(checkAction(o,top.action,c).plausible)return wrap(top.action,'在已揭示奖励中先选当前 key，再比较名单提升');
      const fix=capacity();if(fix)return wrap(fix.action,fix.reason);return wrap(null,'reward-capacity-unresolved',{requestedAction:top.action});}
  }
  if(decision.legality?.reason==='HAND_FULL'){
    const fix=capacity();return fix?wrap(fix.action,fix.reason):decision;
  }
  const release=d.economy.releaseToTeamUids?.find(uid=>!best.selectedUids.includes(uid));
  if(release!=null&&checkAction(o,{t:'g.sell',uid:release},c).plausible)return wrap({t:'g.sell',uid:release},'释放已无上场或主线用途、队友公开在玩的本家牌；保留核心、对策、副盟约与装备载体',{teamRelease:{uid:release,source:'public active teammate covenant'}});
  const all=assets(o),safe=all.filter(p=>p.kind==='chess'&&p.items.length<2),target=safe.find(p=>best.selectedUids.includes(p.uid))||safe[0];
  for(const it of all.filter(p=>p.kind==='item')){
    const f=itemFinance(it.id,c);if(f&&f.kind!=='cash'&&target)return wrap({t:'g.equip',itemUid:it.uid,targetUid:target.uid},'启用已持有的收入玩偶；不占用当前购牌资金');
  }
  for(const it of all.filter(p=>p.kind==='item'&&['简易通讯机','寻呼模块'].includes(c.items[p.id]?.name))){
    const t=phoneTarget(o,c,c.items[it.id],d.search.targetIds);
    if(t.recipient&&t.chance>0){const action={t:'g.equip',itemUid:it.uid,targetUid:t.recipient};if(checkAction(o,action,c).plausible)return wrap(action,'以当前目标牌的公开可达概率选择电话使用者',{consumableIntent:t});}
  }
  const xs=[...specialEquipmentCandidates(o,c,{best,options,evaluate}),...copyCandidates(o,c,{best,options,evaluate}),
    ...consumableCandidates(o,c,{best,options}).filter(x=>!['简易通讯机','寻呼模块'].includes(x.consumableIntent?.name))];
  for(const it of all.filter(p=>p.kind==='item')){
    const r=c.items[it.id],p=r?.params||{};
    if(r?.itemType!=='EQUIP'||itemFinance(it.id,c)||r.requiresBondId||r.canGiveBond||r.giveBondId||p.damage>0||p.max_hp<0||/博士投影|灼燃维式重锤/.test(r.name))continue;
    if(!((p.atk||0)+(p.def||0)+(p.max_hp||0)+(p.attack_speed||0)+(p.sp_recovery_per_sec||0)>0))continue;
    const candidates=best.roles.filter(r=>safe.some(p=>p.uid===r.uid)).sort((a,b)=>((p.atk?b.ground:0)+(p.def||p.max_hp?b.tank:0)+(p.sp_recovery_per_sec?b.direct+b.ground:0))-((p.atk?a.ground:0)+(p.def||p.max_hp?a.tank:0)+(p.sp_recovery_per_sec?a.direct+a.ground:0)));
    if(candidates[0])xs.push({action:{t:'g.equip',itemUid:it.uid,targetUid:candidates[0].uid},value:5,reason:'分配已持有的无负面装备；不覆盖当前买牌与冻结需求'});
  }
  const equip=xs.filter(x=>x.value>0&&checkAction(o,x.action,c).plausible).sort((a,b)=>b.value-a.value)[0];
  if(equip)return wrap(equip.action,equip.reason);
  if(d.economy.kaz){const bank=bankingDecision(o,c,d,decision);return bank?wrap(bank.action,bank.reason):decision;}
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
