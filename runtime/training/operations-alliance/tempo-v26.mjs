import {advancementEvidence} from './advancement-v23.mjs';
import {upgradeRouteValue} from './key-access-v26.mjs';
// Optional operations-only tempo control. All values are public-state proxies,
// never a prediction/certificate of zero leaks or unseen promotion contents.
import {continuousTempo,preferenceWeights} from './tempo-preferences-v21.mjs';
import {upgradeOpportunity} from './access-values.mjs';
import {purchaseLiquidity} from './purchase-liquidity.mjs';
import {pricedUpgradeAccess} from './upgrade-price.mjs';
export function tempoContext(o,best,options={}){
 const k=options.tempoK;if(k===undefined)return null;
 if(!Number.isFinite(k)||k<0||k>1)throw Error('tempoK must be in [0,1]');
 const round=o.public.round,remaining=Math.max(0,(o.public.bossRound||14)-round);
 const hp=(k>0?[o.own.lp]:[o.own.lp,...o.public.players.filter(p=>p.alive!==false).map(p=>p.lp)]).filter(Number.isFinite);
 const fragile=hp.length?Math.max(0,(10-Math.min(...hp))/10):0;
 const deficits=best.unmetNeeds.filter(x=>['opening-holder','recovery','anti-air'].includes(x.id)).length;
 const recent=Math.min(1,Math.max(0,(options.previousOwnLeaks||0)-(options.previousLeakBudget||0))/8);
 const danger=Math.min(3,deficits+fragile+recent);
 // Key access/elite rewards can help BOSS even at round13; recurrent income
 // cannot be credited for rounds which are no longer available.
 const w=continuousTempo(options)?preferenceWeights(k):null;
 const now=(w?.now??1.35-.5*k)+danger*.18,opportunity=w?.opportunity??.4+1.6*k+.12*Math.max(0,round-6);
 return{k,round,remaining,danger,deficits,recent,fragile,now,opportunity,
  recurrent:opportunity*Math.min(1,remaining/4),pressure:'visible-deficits-and-past-outcomes; exact safety unknown'};
}

export function rankTempoCandidates(candidates,o,{best,plan,options,refreshes=0,retention=0}){
 const t=tempoContext(o,best,options);if(!t)return;
 const funds=o.own.funds,price=o.own.shop.upgradePrice;
 const continuous=continuousTempo(options),margins=r=>({current:r.currentMargin??r.margin,future:r.futureMargin??0});
 const saleCurrent=x=>continuous?(x.saleCurrent||0)*3*t.now+(x.salePremium||0): (x.saleCost||0)*3*t.now;
 const saleFuture=x=>continuous?(x.saleFuture||0)*3*t.opportunity:0;
 const upgradeTerms=(availableFunds=funds,context=t)=>{
  const next=plan.level+1,access=next<=plan.targetLevel?3:0,grant=plan.route==='sargon'&&[2,4,6].includes(next)?2:0;
  if(plan.objectives){
   if(plan.keyAccess){
    const routeAccess=upgradeRouteValue(o,plan,{availableFunds});
    return{future:routeAccess.value*t.opportunity,cost:price*.35*t.now,liquidity:routeAccess,
     risk:(context.deficits+context.fragile+context.recent*.25)*3*t.now*(1-.7*t.k)+Math.max(0,2-(availableFunds-price))*2*(1-t.k)};
   }
   const access=upgradeOpportunity(plan);
   const liquidity=options.liquidityPlanning?purchaseLiquidity(o,plan,{availableFunds,upgradePrice:price,level:options.liquidityMode==='tokens'?next:plan.level}):null;
   const priced=pricedUpgradeAccess(access,liquidity,{tokensOnly:options.liquidityMode==='tokens'});
   return{future:priced.value*t.opportunity,cost:price*.35*t.now,liquidity:liquidity?{...liquidity,pricing:priced}:null,
    risk:context.danger*3*t.now*(1-.7*t.k)+Math.max(0,2-(availableFunds-price))*2*(1-t.k)};
  }
  return{future:(5+access+grant)*t.opportunity,cost:price*.35*t.now,
   risk:context.danger*3*t.now+Math.max(0,2-(availableFunds-price))*2*(1-t.k)};
 };
 for(const x of candidates){
  const a=x.action,offer=x.offer;let current=0,future=0,cost=0,risk=0,liquidity=null,category=a.t;
  if(offer){
   current=margins(offer).current*3*t.now+(offer.counter?.gain>0?offer.counter.gain*3:0);
   future=(continuous?margins(offer).future*3+(offer.copies||0):((offer.copies||0)+(offer.qualityOption||0)+(offer.key?2.5:0)+(offer.starterProgress||0)))*t.opportunity;
   if(options.rewardPlanning&&offer.promotion)future+=2*(plan.objectives?.rewardAccess[Math.min(6,plan.level+1)-1]?.value||0)*t.opportunity;
   cost=offer.price*.25+(offer.contest||0)+(offer.acquisitionLoss||0);
   // A revealed free reward is compared against other revealed rewards.
   // Do not assume a future promotion contains any particular core card.
   if(a.t==='g.reward'){cost=0;current+=3;}
   category=a.t==='g.reward'?'revealed-reward':offer.key?'visible-key':'visible-improvement';
  }else if(x.combo){
   current=margins(x.combo).current*3*t.now;
   future=(continuous?margins(x.combo).future*3:0)*t.opportunity;
   if(options.rewardPlanning)future+=2*(plan.objectives?.rewardAccess[x.combo.rewardTier-1]?.value||0)*t.opportunity;
   cost=x.combo.cost*.25;
   risk=t.danger*Math.max(0,2-(funds-x.combo.cost))*.6*(1-t.k);
   category='visible-merge-sequence';
  }else if(a.t==='g.levelUp'){
   ({future,cost,risk,liquidity}=upgradeTerms());
   category='upgrade-access';
  }else if(x.fundingUpgrade){
   const after=x.fundingNeeds?tempoContext(o,{unmetNeeds:x.fundingNeeds},options):t;
   ({future,cost,risk,liquidity}=upgradeTerms(funds+(x.fundingAmount||0),after));
   current=-saleCurrent(x);future-=saleFuture(x);cost+=.2;
   category=a.t==='g.sell'?'sell-for-upgrade':'redeem-for-upgrade';
  }else if(x.replacementOffer){
   const r=x.replacementOffer;
   current=margins(r).current*3*t.now-(x.replacementJoint?(x.salePremium||0):saleCurrent(x))+Math.max(0,r.counter?.gain||0)*3;
   future=(continuous?margins(r).future*3+(r.copies||0):((r.copies||0)+(r.qualityOption||0)+(r.key?2.5:0)))*t.opportunity-(x.replacementJoint?0:saleFuture(x));
   cost=r.price*.25+(r.contest||0)+.5;category='fund-visible-replacement';
  }else if(a.t==='g.refresh'){
   const directed=plan.directedRefresh===true;
   const evidence=advancementEvidence(o,best,plan,options);
   current=evidence.repairHere?t.danger*.5*t.now:0;
   x.searchEvidence=evidence;
   const reachable=continuous?(plan.searchableMissing||plan.missing).length:plan.missing.length;
   future=(directed?5:reachable?2.7:.7)*t.opportunity;
   if(plan.objectives)future=(.35+2*(directed?plan.objectives.directed.value:plan.objectives.current.value))*t.opportunity;
   if(options.liquidityPlanning){liquidity=purchaseLiquidity(o,plan);future*=liquidity.factor;}
   cost=(o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice)*.35;
   // Public stock/budget already bounds useful search. A round-local roll count
   // is not evidence that the next draw is worse; it caused idle expiring funds.
   // Spending a token below its intended key tier is possible, but consumes
   // a real future option. A public acute counter gap can outweigh this.
   const savedOption=plan.objectives?(.5+2*(plan.objectives.directedReserve?.discountedValue||0)):7;
   const tokenHold=directed&&plan.accessDiscipline?plan.accessDiscipline.tokenOpportunityCost:plan.reserveSpecial?savedOption:0;
   risk=tokenHold*t.opportunity+Math.max(0,2-(funds-o.own.shop.refreshPrice))*(1-t.k)+retention*t.opportunity;
   if(directed&&plan.accessDiscipline)x.tokenAccess={...plan.accessDiscipline,opportunityCostApplied:tokenHold*t.opportunity,emergencyDoesNotEraseFutureCost:true};
   const searchTarget=plan.accessDiscipline?.targetLevel??plan.objectives?.targetLevel;
   if(plan.objectives&&plan.level<searchTarget&&!directed){
    const bestAccess=Math.max(...plan.objectives.levels.filter(x=>x.level<=searchTarget).map(x=>x.value),0);
    const higherTierCost=(1+Math.max(0,bestAccess-plan.objectives.current.value))*t.opportunity;
    risk+=higherTierCost;x.higherTierSearchCost=higherTierCost;
   }
   category=directed?'directed-search':'ordinary-search';
  }else if(a.t==='g.freeze'){
   const v=o.own.shop.frozen?x.value:Math.max(x.value,retention-1);
   current=v*(1-.5*t.k);future=v*t.k;
   category=o.own.shop.frozen?'release-shop':'retain-visible-opportunity';
  }else{
   // Equipment execution, native choices and funding an already displayed
   // replacement retain their original legal ranking in this first version.
   current=x.value;
  }
  x.tempo={...t,category,current,future,cost,risk,legacyValue:x.value,
   ...(liquidity?{liquidity}:{}),
   ...(plan.objectives&&(a.t==='g.levelUp'||x.fundingUpgrade)?{accessEstimate:upgradeOpportunity(plan)}:{})};
  x.value=current+future-cost-risk;
 }
 // A refresh removes the currently displayed, executable opportunities.
 // The old one-step proxy compared an unseen shop's entire potential with
 // only the marginal gain of buying an already revealed card. Repeatedly
 // rolling past an affordable route key was therefore artificially cheap.
 // Charge a soft option cost; a sufficiently better search can still win.
 const visibleOption=Math.max(0,...candidates.filter(x=>x.action?.t==='g.buy'&&x.offer).map(x=>x.value));
 for(const x of candidates.filter(x=>x.action?.t==='g.refresh')){
  x.tempo.foregoneVisibleOpportunity=visibleOption;
  x.tempo.risk+=visibleOption;x.value-=visibleOption;
 }
 candidates.sort((a,b)=>b.value-a.value);
 // Stopping is a real option. Nonpositive proposals stay in the trace.
 candidates.push({action:null,value:0,reason:'当前可见操作的机会收益不足以支付战力／资金代价，结束整备搜索',tempo:{...t,category:'stop',current:0,future:0,cost:0,risk:0}});
 candidates.sort((a,b)=>b.value-a.value);
}
