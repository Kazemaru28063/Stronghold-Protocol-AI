export function purchaseLiquidity(o,plan,{availableFunds=o.own.funds,upgradePrice=0,level=plan.level}={}){
 const quote=plan.objectives?.reserveByLevel?.find(x=>x.level===level)?.priceUpper;
 const reserve=Math.min(4,Math.max(1,quote||plan.objectives?.reservePrice||2)),fee=o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice;
 const left=Math.max(0,availableFunds-upgradePrice),coverage=Math.min(1,left/Math.max(1,fee+reserve));
 const remaining=Math.max(0,(o.public.bossRound||14)-o.public.round),deferred=remaining/(remaining+3);
 return{factor:coverage+(1-coverage)*deferred,coverage,left,reserve,quoteLevel:level,refreshFee:fee,deferred,
  scope:'Current purchase/roll liquidity plus discounted future opportunity; future income is not current funds'};
}
