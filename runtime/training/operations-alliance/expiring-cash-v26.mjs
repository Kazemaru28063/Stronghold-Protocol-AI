// A hypothetical better tier cannot be the opportunity cost of doing nothing.
// Only relax that counterfactual when no actual purchase, banking, retention or
// advancement action is worthwhile. Never redeem stored cards in this fallback.
export function reconcileExpiringCash(xs,o,plan){
 if(o.own.funds<2||o.own.shop.frozen||plan.reserveSpecial||plan.directedRefresh)return;
 if(xs.some(x=>x.action&&x.value>0))return;
 if(!(plan.objectives?.current?.value>0))return;
 for(const x of xs){
  if(x.action?.t!=='g.refresh'||!(x.higherTierSearchCost>0))continue;
  const removed=x.higherTierSearchCost;
  x.value+=removed;if(x.tempo)x.tempo.risk-=removed;
  x.expiringCash={removedUnavailableAlternative:removed,funds:o.own.funds,
   reason:'No valued executable upgrade/banking/purchase competes; expiring cash can still find current-tier goals. Saved assets are untouched.'};
 }
 xs.sort((a,b)=>b.value-a.value);
}
