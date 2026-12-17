// Redeem only for the next known action: one refresh fee, never an unseen
// card's purchase price. No future shop is generated. Live resources change only
// through the attached, individually checked native actions.
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {rankTempoCandidates} from './tempo-v26.mjs';
const without=(o,uid)=>({...o,own:{...o.own,board:o.own.board.filter(p=>p.uid!==uid),hand:o.own.hand.map(p=>p?.uid===uid?null:p),temp:o.own.temp.map(p=>p?.uid===uid?null:p)}});
export function liquidityPlans(o,c,{ctx,best,plan,evaluate,retention=0,visibleAlternatives=()=>[]}={}){
 if(!ctx.tuning?.liquidityPlanning||o.public.phase!=='PREP'||o.own.ready||o.own.shop.rewardOffer||o.own.shop.frozen||retention||plan.reserveSpecial||(ctx.redeemCycles||0)>=4||(ctx.fundedRefreshes||0)>=1)return[];
 if((ctx.refreshes||0)>=Math.min(6,o.public.round+1)||!plan.objectives)return[];
 const goals=plan.objectives.top,priority=Math.max(...goals.map(g=>g.value),0),reachable=goals.some(g=>g.tier<=plan.level&&g.value>=priority*.7);
 if(!reachable&&!plan.urgentCounter)return[];
 const fee=o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice;
 if(o.own.funds>=fee)return[];
 const all=assets(o),selected=new Set(best.selectedUids),recipient=all.find(p=>p.kind==='chess'&&selected.has(p.uid));if(!recipient)return[];
 const groups=normalGroups(o,c),cash=all.filter(p=>p.kind==='item'&&itemFinance(p.id,c)?.kind==='cash'&&checkAction(o,{t:'g.equip',itemUid:p.uid,targetUid:recipient.uid},c).plausible);
 const saleRows=all.filter(p=>p.kind==='chess'&&!selected.has(p.uid)&&!p.items.length&&(groups.get(c.chess[p.id]?.baseId)?.length||0)<2&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)
  .map(p=>{const q=without(o,p.uid),after=evaluate(q);return{p,loss:Math.max(0,best.score-after.score),yield:chessFinance(p.id,c)?.sale||0};})
  .filter(x=>x.yield>0).sort((a,b)=>a.loss/Math.max(1,a.yield)-b.loss/Math.max(1,b.yield));
 const singles=saleRows.map(x=>x.p),purchaseQuote=plan.keyAccess?.targetLevel===plan.level?plan.keyAccess.price:plan.objectives.reserveByLevel?.[plan.level-1]?.priceUpper||3;
 const liquidValue=cash.reduce((n,p)=>n+itemFinance(p.id,c).min,0)+saleRows.filter(x=>x.loss<=1).reduce((n,x)=>n+x.yield,0);
 // Check affordability without redeeming the reserve in advance. A fee-only
 // sale is pointless if even all disposable assets cannot buy the sought key.
 if(o.own.funds+liquidValue-fee<purchaseQuote)return[];
 const budget=q=>(q.own.shop.freeRefreshes?0:q.own.shop.refreshPrice),out=[],seen=new Set();
 for(const order of [[...cash,...singles],[...singles,...cash],...singles.map(p=>[p,...cash])]){
  let q=structuredClone(o),steps=[];for(const p of order.slice(0,6)){
   if(q.own.funds>=budget(q)||steps.length+1>=(ctx.actionsLeft??56))break;
   if(p.kind==='item'){
    const f=itemFinance(p.id,c),a={t:'g.equip',itemUid:p.uid,targetUid:recipient.uid};if(!checkAction(q,a,c).plausible)continue;
    q=without(q,p.uid);q.own.funds+=f.min;steps.push({action:a});
   }else{
    const a={t:'g.sell',uid:p.uid},f=chessFinance(p.id,c);if(!checkAction(q,a,c).plausible)continue;
    q=without(q,p.uid);q.own.funds+=f.sale;q.own.shop.freeRefreshes+=f.freeOnSell;if(q.own.shop.freeRefreshes)q.own.shop.refreshPrice=0;steps.push({action:a});
   }
  }
  if(!steps.length||q.own.funds<budget(q)||!checkAction(q,{t:'g.refresh'},c).plausible)continue;
  const key=JSON.stringify(steps);if(seen.has(key))continue;seen.add(key);
  // A funding plan cannot bypass the visible-shop option cost simply by
  // ranking refresh in isolation. Reprice displayed cards on the funded
  // roster before committing the first sale/redemption.
  const after=evaluate(q),xs=[{action:{t:'g.refresh'},value:0},...visibleAlternatives(q,after)];
  rankTempoCandidates(xs,q,{best:after,plan,options:ctx.tuning,refreshes:ctx.refreshes||0,retention});
  const search=xs.find(x=>x.action?.t==='g.refresh');if(!search||search.value<=0)continue;
  const t=search.tempo,currentLoss=Math.max(0,best.currentScore-after.currentScore)*3*t.now,futureLoss=Math.max(0,best.futureScore-after.futureScore)*3*t.opportunity,cost=.15*steps.length;
  out.push({action:steps[0].action,value:search.value-currentLoss-futureLoss-cost,
   reason:'仅兑现本次刷新费；刷新后重新观察，再决定是否为可见关键牌卖人，保留其余储备与对子',finance:true,
   tempo:{...t,category:'redeem-savings-for-search',current:t.current-currentLoss,future:t.future-futureLoss,cost:t.cost+cost},
   plan:{kind:'access-redeem-search',steps:[steps[0]],expected:{reservedPurchaseFunds:0,purchaseSolvency:{quote:purchaseQuote,publicLiquidValue:liquidValue,notRedeemedInAdvance:true},foregoneVisibleOpportunity:search.tempo.foregoneVisibleOpportunity||0,unknownNextShop:true,minimumFundsBeforeRefresh:fee,notFutureIncome:true,verifyEveryNativeStep:true,reobserveAfterEveryRedemption:true}}});
 }
 return out.sort((a,b)=>b.value-a.value).slice(0,3);
}

