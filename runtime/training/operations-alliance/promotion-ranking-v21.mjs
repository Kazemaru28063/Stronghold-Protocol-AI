// Compare complete visible-copy options. Reobserve after the first real
// action: never grant an elite, reward or next-round funds in the live state.
export function rankPromotionOptions(variants,candidates,o,{objectives,best}={}){
 const upgrade=candidates.find(x=>x.action?.t==='g.levelUp'&&!x.upgradeMerge),out=[];
 const utility=tier=>objectives.rewardAccess[tier-1]?.value||0;
 for(const x of variants.upgrades){
  const m=x.upgradeMerge,base=candidates.find(y=>y.combo?.id===m.id);
  if(!base?.tempo||!upgrade?.tempo)continue;
  const t=base.tempo,old=base.combo.rewardTier,delta=2*(utility(m.rewardTier)-utility(old))*t.opportunity;
  out.push({...x,value:base.value+upgrade.value+delta,
   tempo:{...t,category:'upgrade-before-visible-merge',current:t.current,
    future:t.future+upgrade.tempo.future+delta,cost:t.cost+upgrade.tempo.cost,risk:t.risk+upgrade.tempo.risk,
    knownRewardTier:m.rewardTier,oldRewardTier:old,rewardContents:'unseen'},
   evaluation:{comboValue:base.value,upgradeValue:upgrade.value,rewardGoalDelta:delta,execute:'one-native-level-up-then-reobserve'}});
 }
 for(const x of variants.deferred){
  const m=x.deferredMerge,base=candidates.find(y=>y.combo?.id===m.id);if(!base?.tempo&&!candidates.some(y=>y.tempo))continue;
  const t=base?.tempo||candidates.find(y=>y.tempo).tempo,current=0,rewardDelta=2*(utility(m.newRewardTier)-utility(m.rewardTier))*t.opportunity;
  const future=(rewardDelta+(m.familyDiscipline?Math.max(0,base?.tempo?.future||0):0))/Math.max(1,m.waitRounds||1);
  const cost=.5*m.automaticShopCost*t.opportunity+(m.familyDiscipline?t.cost+m.upgradePriceUpper*.2*t.now:0);
  const risk=(m.familyDiscipline?1:.5)*Math.max(0,m.currentMargin||0)*3*t.now+t.danger*t.now;
  out.push({...x,value:current+future-cost-risk,tempo:{...t,category:'hold-merge-for-higher-reward-tier',current,future,cost,risk,
   knownRewardTier:m.newRewardTier,oldRewardTier:m.rewardTier,rewardContents:'unseen',notGuaranteedNextCombatSafe:true,
   ...(m.familyDiscipline?{deferredEliteOptionIncluded:true,foregoneCurrentMargin:m.currentMargin||0}:{}),rewardGoalDelta:rewardDelta}});
 }
 return out.sort((a,b)=>b.value-a.value);
}
