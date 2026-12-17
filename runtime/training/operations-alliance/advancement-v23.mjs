// Public-state option values. These are explicit teacher priors, not a zero-leak certificate.
const critical = new Set(['opening-holder','recovery','anti-air']);
export function advancementEvidence(o,best,plan,options={}) {
 const k=options.tempoK??0,round=o.public.round,early=round<=5;
 const gaps=(best.unmetNeeds||[]).filter(x=>critical.has(x.id)).map(x=>x.id);
 const previous=Number.isFinite(options.previousOwnLeaks)?options.previousOwnLeaks:null;
 const previousBudget=options.previousLeakBudget||0;
 const adequateBodies=(best.roles?.length||best.selectedUids?.length||0)>=Math.min(6,round+1);
 const selfSettled=round>1&&previous!==null&&previous<=previousBudget&&gaps.length===0&&adequateBodies;
 const atTarget=plan.level>=plan.targetLevel;
 const goals=plan.objectives?.top||[];
 const repairHere=goals.some(g=>g.tier<=plan.level&&/^(need:|counter:)/.test(g.group));
 const unlocks=goals.filter(g=>g.tier>plan.level&&g.tier<=plan.targetLevel&&!g.group.startsWith('opening:'));
 const ledger=options.searchLedger?.[plan.level]||{rolls:0,rounds:[]};
 return {k,round,early,gaps,previousOwnLeaks:previous,previousBudget,adequateBodies,selfSettled,atTarget,repairHere,
  unlocks:unlocks.map(g=>({name:g.name,tier:g.tier,group:g.group})),searchAtTier:ledger,
  currentClear:'unknown; role checks and past own leaks are evidence only',
  objective: k>0&&early?'own survival then route development':'own survival and later cover'};
}
export function upgradeDevelopment(o,best,plan,options,tempo,availableFunds=o.own.funds) {
 const e=advancementEvidence(o,best,plan,options),left=availableFunds-o.own.shop.upgradePrice;
 const quote=plan.objectives?.reserveByLevel?.[plan.level]?.priceUpper||3;
 const purchaseReserve=Math.max(3,quote),refreshCost=o.own.shop.freeRefreshes>0?0:o.own.shop.refreshPrice;
 const fundedSearch=left>=purchaseReserve+refreshCost;
 const fundedVisible=left>=purchaseReserve;
 const relevant=e.k>0&&!e.atTarget&&e.unlocks.length>0;
 // An upgrade is retained across rounds, unlike one refresh. Bound and discount
 // its additional access rather than paying the whole upgrade for one draw.
 const windows=relevant?Math.min(3,tempo.remaining):0;
 const horizonMultiplier=1+windows*(.35+.25*e.k);
 // Keeping every current unit and a purchase reserve is less risky than
 // spending the last coin upgrading. Unseen fallback quality is still unknown.
 const riskScale=relevant&&fundedSearch?.4:relevant&&fundedVisible?.7:1;
 return {...e,left,purchaseReserve,refreshCost,fundedSearch,fundedVisible,relevant,windows,horizonMultiplier,riskScale,
  searchSequence:fundedSearch&&relevant?{kind:'upgrade-then-search-and-reobserve',budget:{upgrade:o.own.shop.upgradePrice,refresh:refreshCost,purchase:purchaseReserve},
   steps:['native upgrade','buy an already visible route/urgent card if better, otherwise one native refresh','reobserve; choose revealed core, fallback, freeze or stop'],
   fallbackGuaranteed:false,futureShopRead:false}:null};
}
export function adjustDevelopmentPurchases(xs,o,best,plan,options={}) {
 const e=advancementEvidence(o,best,plan,options);
 if(!(e.k>0)||!e.selfSettled||e.atTarget)return;
 for(const x of xs){const f=x.offer;if(!f||!x.tempo||x.action?.t!=='g.buy'||f.key||f.core||f.promotion||f.usefulPair||f.counter?.gain>0||f.routeIntent?.value>0||f.longTerm)continue;
  const removed=Math.max(0,x.tempo.current)*(.55+.25*e.k);
  x.value-=removed;x.developmentOpportunity={removed,evidence:e,reason:'Past own outcome and visible roles are adequate; a generic sidegrade competes with reaching the route tier. Not a safety guarantee.'};
 }
}
export function prioritizeYanMerge(variants,candidates,o,best,plan,options={}) {
 if(!(options.tempoK>0)||plan.route!=='yan'||plan.level!==3||(plan.objectives?.homeCount||0)>=6)return;
 const e=advancementEvidence(o,best,plan,options);
 // Several triples can spend one on an immediate emergency without exhausting
 // the next-tier option. A single visible rescue also remains an override.
 const rescue=candidates.some(x=>x.offer&&(x.offer.counter?.gain>0||e.gaps.length)&&(x.offer.currentMargin||0)>2);
 if(rescue)return;
 const choices=candidates.filter(x=>x.upgradeMerge||x.deferredMerge);
 for(const x of choices){const m=x.upgradeMerge||x.deferredMerge;if((m.newRewardTier||m.rewardTier)!==5)continue;
  const prior=5+5*options.tempoK;
  x.value+=prior;x.yanTierBridge={prior,exception:'Visible urgent rescue can override; bounded deferred goal revalidates every action',evidence:e,
   reason:'Tier 3 to 4 visible triple opens tier 5 Yan identities; reward contents remain unknown'};
 }
}
