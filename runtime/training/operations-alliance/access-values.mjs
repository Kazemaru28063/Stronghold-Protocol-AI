// Expected opportunities, not future offers. One current counter target must
// not erase the value of unlocking a different higher-tier family key.
export function upgradeOpportunity(plan){
 const g=plan.objectives,next=plan.level+1;
 if(!g)return null;
 const unlocks=(g.top||[]).filter(x=>x.tier>plan.level).map(x=>({name:x.name,tier:x.tier,
  merit:x.accessMerit/Math.sqrt(Math.max(1,x.tier-plan.level))})).sort((a,b)=>b.merit-a.merit);
 const access=.3+2.5*(unlocks[0]?.merit||0);
 const dilution=2*(g.next.value-g.current.value);
 const directedNext=g.directedLevels.find(x=>x.level===next)?.value||0;
 const savedTokenUnlock=2*Math.min(2,plan.specialRefreshes)*Math.max(0,directedNext-g.directed.value);
 const grantsToken=plan.route==='sargon'&&[2,4,6].includes(next);
 const newToken=grantsToken?(.35+2*Math.max(...g.directedLevels.filter(x=>x.level>=next).map(x=>x.value/Math.sqrt(Math.max(1,x.level-next))),0))/(1+plan.specialRefreshes):0;
 return{value:access+dilution+savedTokenUnlock+newToken,access,dilution,savedTokenUnlock,newToken,
  unlocks:unlocks.slice(0,3),scope:'Public copy-weighted access; saved tokens must still pay native refresh and purchase prices'};
}
