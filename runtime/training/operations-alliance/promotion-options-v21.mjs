// Known visible copies only. The next reward's TIER is known; its contents are
// never generated or read. A level-up cannot change an already queued reward.
import {visibleMergePlans} from './visible-combos-v21.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
export function promotionOptions(o,c,{best,merges,evaluate,objectives,competition=()=>0,actionsLeft=56,familyDiscipline=false,flexibleMerges=false}={}){
 const level=o.own.shop.level,price=o.own.shop.upgradePrice,max=o.own.shop.maxLevel;
 if(level>=max||!objectives||!merges.some(m=>m.action||m.hold))return{upgrades:[],deferred:[]};
 const upgrades=[],deferred=[],funds=o.own.funds;
 if(funds>=price&&checkAction(o,{t:'g.levelUp'},c).plausible){
  const q={...o,own:{...o.own,funds:funds-price,shop:{...o.own.shop,level:level+1}}};
  const possible=visibleMergePlans(q,c,{evaluate,best,route:objectives.route,competition,actionsLeft:actionsLeft-1,includeForeign:true,flexibleMerges});
  for(const m of possible.filter(m=>m.action&&merges.some(old=>old.id===m.id&&old.action)))upgrades.push({
   action:{t:'g.levelUp'},value:0,reason:`比较先升本再碰${m.name}：已知合成精锐，奖励从${Math.min(6,level+1)}本变为${m.rewardTier}本；不预知奖励内容`,
   upgradeMerge:{...m,combinedCost:price+m.cost},rewardContentKnown:false,
   plan:{kind:'upgrade-then-visible-merge',steps:[{action:{t:'g.levelUp'}},...m.plan.steps],
    expected:{id:m.id,cost:price+m.cost,merge:true,rewardTier:m.rewardTier,unseenRewardValue:0,verifyEveryNativeStep:true}}});
 }
 const income=c.config.economy.income?.[o.public.round+1]??Math.min(12,4+o.public.round);
 const guaranteedCash=familyDiscipline?assets(o).filter(p=>p.kind==='item').reduce((n,p)=>{const f=itemFinance(p.id,c);return n+(f?.kind==='cash'?f.min:0);},0):0;
 if(o.public.round<(o.public.bossRound||14)-1)for(const m of merges.filter(m=>(m.action||m.hold)&&m.plan)){
  const tier=Math.min(6,level+2),oldValue=objectives.rewardAccess[m.rewardTier-1]?.value||0,newValue=objectives.rewardAccess[tier-1]?.value||0;
  const laterIncome=c.config.economy.income?.[o.public.round+2]??Math.min(12,5+o.public.round),splitWindow=income+guaranteedCash>=price&&laterIncome>=m.cost;
  if(tier<=m.rewardTier||newValue-oldValue<(familyDiscipline?.05:.3)||funds>=price+m.cost||income+guaranteedCash<price+m.cost&&!splitWindow)continue;
  if(!o.own.shop.frozen&&!checkAction(o,{t:'g.freeze'},c).plausible)continue;
  deferred.push({action:o.own.shop.frozen?null:{t:'g.freeze'},value:0,
   reason:`比较保留${m.name}的可见碰牌，下一整备先升本再买；已计本轮放弃精锐战力与自动刷新机会`,
   deferredMerge:{...m,newRewardTier:tier,rewardValue:newValue,knownNextBaseIncome:income,waitRounds:income+guaranteedCash>=price+m.cost?1:2,guaranteedOwnedCash:guaranteedCash,upgradePriceUpper:price,automaticShopCost:objectives.current.value,familyDiscipline},
   rewardContentKnown:false});
 }
 return{upgrades:upgrades.slice(0,3),deferred:deferred.slice(0,3)};
}
