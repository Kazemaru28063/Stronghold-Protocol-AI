import {assets} from './identity.mjs';
import {normalGroups,itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
export function retainMergeGoal(o,c,decision){
 const m=decision?.deferredMerge;if(!m)return null;
 const offers=(m.plan?.steps||[]).filter(x=>x.action?.t==='g.buy').map(x=>({slot:x.action.slot,id:o.own.shop.slots[x.action.slot]?.id}));
 if(!offers.length)return null;
 return{kind:'freeze-upgrade-merge',id:m.id,name:m.name,startRound:o.public.round,expiresRound:Math.min((o.public.bossRound||14)-1,o.public.round+3),targetLevel:o.own.shop.level+1,rewardTier:m.newRewardTier,offers,reservedUids:(normalGroups(o,c).get(m.id)||[]).map(p=>p.uid),reason:decision.reason};
}
export function inspectMergeGoal(goal,o,c){
 if(!goal)return{active:false,reason:'none'};
 if(o.public.round>goal.expiresRound)return{active:false,reason:'bounded-wait-expired'};
 const normals=normalGroups(o,c).get(goal.id)||[],need=(c.config.economy.mergeCountOverrides?.[goal.id]||c.config.economy.mergeCount||3)-normals.length;
 const live=goal.offers.filter(x=>{const s=o.own.shop.slots[x.slot];return s&&!s.sold&&s.id===x.id;});
 const elite=assets(o).some(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===goal.id&&c.chess[p.id]?.isGolden&&!goal.reservedUids.includes(p.uid));
 if(live.length<need)return{active:false,reason:elite?'merge-completed':'target-or-reserved-copy-lost'};
 if(goal.reservedUids.some(uid=>!normals.some(p=>p.uid===uid)))return{active:false,reason:'reserved-copy-lost'};
 const cost=live.slice(0,need).reduce((n,x)=>n+o.own.shop.slots[x.slot].price,0);
 return{active:true,goal,live,need,cost,stage:o.own.shop.level>=goal.targetLevel?'merge':'upgrade'};
}
export function followMergeGoal(state,o,c,decision){
 const x=inspectMergeGoal(state.longPlan,o,c);if(!x.active){if(state.longPlan){state.longPlanLog={round:o.public.round,reason:x.reason};state.longPlan=null;}return decision;}
 const emergency=decision.assessment?.unmetNeeds?.some(n=>['anti-air','recovery','opening-holder'].includes(n.id));
 if(emergency&&(decision.offer?.currentMargin||0)>2){state.longPlanLog={round:o.public.round,reason:'cancel-for-visible-urgent-role'};state.longPlan=null;return{...decision,longPlanStatus:state.longPlanLog};}
 const wrap=(action,reason)=>({...decision,action,reason,longPlanStatus:{...x,goal:x.goal},plan:undefined,deferredMerge:undefined,offer:undefined,tempo:{...decision.tempo,category:'long-plan-'+x.stage}});
 if(x.stage==='merge'){
  const action={t:'g.buy',slot:x.live[0].slot};if(checkAction(o,action,c).plausible)return wrap(action,'兑现跨轮计划：升本已完成，购买保留副本后由原生自动合成');
 }else{
  const income=c.config.economy.income?.[o.public.round+1]??Math.min(12,4+o.public.round);
  if(o.own.funds>=o.own.shop.upgradePrice+x.cost||o.public.round>x.goal.startRound&&o.own.funds>=o.own.shop.upgradePrice&&income>=x.cost){const action={t:'g.levelUp'};if(checkAction(o,action,c).plausible)return wrap(action,'兑现跨轮计划：先升本；当轮买不起时继续冻结到下轮，不累加会清空的余钱');}
 }
 const a=decision.action,p=a?.t==='g.equip'?assets(o).find(p=>p.uid===a.itemUid):null,finance=p&&itemFinance(p.id,c);
 const sellsReserved=a?.t==='g.sell'&&x.goal.reservedUids.includes(a.uid)||(decision.plan?.steps||[]).some(s=>s.action?.t==='g.sell'&&x.goal.reservedUids.includes(s.action.uid));
 const economy=!sellsReserved&&(finance||decision.plan?.kind?.startsWith('economic-')||decision.plan?.kind?.startsWith('access-bank-'));
 if(a?.t==='g.choice'||a?.t==='g.reward'||economy&&!(a?.t==='g.buy'&&x.live.some(v=>v.slot===a.slot)))return{...decision,longPlanStatus:x};
 if(!o.own.shop.frozen)return wrap({t:'g.freeze'},'跨轮留碰：保留指定商店副本和升本意图');
 return wrap(null,'跨轮留碰：本轮储备完成，维持冻结等待下一整备');
}
