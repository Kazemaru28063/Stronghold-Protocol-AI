import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {accessFinance,earlyThreeDecision} from './access-finance.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {validateDemand,cardDemand,wantsCard} from './demand.mjs';
import {visibleTriples,remaining,rewardTier} from './opportunities.mjs';
import {economicDetour,fundingResource,commitmentFundingDemand,counterPreservingPurchaseFunding} from './economy.mjs';
import {accumulationReadiness} from './accumulation.mjs';
import {bankingDecision} from './banking.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';
import {fundingTolerance} from './contract.mjs';
import {productionTransaction} from './production-economy.mjs';

// Sole owner of buy / freeze / upgrade / refresh decisions for this candidate.
// Pure planning: no state mutation, native simulation, sampled offers or RNG.
export function sharedDecision(o,c,d,memory={}) {
  validateDemand(d,c);
  const state=structuredClone(memory), log=[];
  if(state.accessSearchPlan&&(state.accessSearchPlan.round!==o.public.round||state.accessSearchPlan.destination!==o.own.shop.level)){log.push({event:'finish-access-search',reason:'round-or-level-changed'});state.accessSearchPlan=null;}
  if(d.constructionProgress)state.construction=structuredClone(d.constructionProgress);
  if(state.round!==o.public.round){state.round=o.public.round;state.refreshes=0;state.economyCycles=0;state.productionTransactions=0;state.transitionBuys=0;state.counterBuys=0;state.chiaveRoundTriggers=0;state.settling=false;}
  const finish=(action,reason,extra={})=>({action,reason,state,stageId:d.stageId,log,...extra});
  if(o.public.phase!=='PREP'||!o.own.alive||o.own.ready)return finish(null,'not-actionable');
  const issue=(action,reason,extra={})=>{
    if(action.t==='g.buy'){
      const id=o.own.shop.slots[action.slot]?.id,admission=purchaseAdmission(o,c,d,id,{investment:!extra.economic});
      if(!admission.allowed)return finish(null,'purchase-admission-rejected',{admission,requestedPurchase:action});
    }
    const legal=checkAction(o,action,c);
    return legal.plausible?finish(action,reason,extra):finish(null,'needs-native-capacity-or-resource',{requestedAction:action,legality:legal,...extra});
  };
  // Binding by newly observed UID avoids selling a previous economic copy.
  if(state.trade){
    const t=state.trade,newPieces=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===t.baseId&&!t.originalUids.includes(p.uid));
    if(newPieces.length!==1||c.chess[newPieces[0].id]?.isGolden){
      // Native promotion/extra acquisition invalidates only this resale, not
      // the entire PREP. The structural cache already re-inferred ownership;
      // cancel safely and continue with its actual values. Never guess a UID.
      log.push({event:'cancel-economic-return',reason:'native-acquisition-changed',baseId:t.baseId,newUids:newPieces.map(p=>p.uid)});state.trade=null;
    }else return issue({t:'g.sell',uid:newPieces[0].uid},'立即返池刚购买的经济牌',{completion:'economic-return'});
  }
  // Revealed choices are delegated to a shared native choice handler, never guessed.
  if(o.own.personalChoice||o.own.shop.rewardOffer)return finish(null,'needs-revealed-choice-handler',{unsupported:'choice-handler'});
  const all=assets(o),normals=normalGroups(o,c),requests=d.cards||[];
  const release=assets(o).find(p=>p.kind==='chess'&&(d.economy.releaseToTeamUids||[]).includes(p.uid)&&!d.selectedUids?.includes(p.uid)&&!p.items?.length&&(d.saleValues||[]).some(x=>x.uid===p.uid)&&assets(o).filter(x=>x.kind==='chess').length>1);
  if(release)return issue({t:'g.sell',uid:release.uid},'返还未上场且非自身需求的队友关键牌');
  const offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&remaining(o,c.chess[s.id].baseId)!==0?[{...s,slot,request:cardDemand(d,c,s.id,slot)}]:[]);
  let wanted=offers.filter(s=>wantsCard(d,c,s.id,s.slot)&&purchaseAdmission(o,c,d,s.id).allowed).sort((a,b)=>
    (a.request.suggestedOrder??1e6)-(b.request.suggestedOrder??1e6)||
    (b.request.strategicUrgency??5)-(a.request.strategicUrgency??5)||
    (b.request.strategicValue??(b.request.priority||0)/10)-(a.request.strategicValue??(a.request.priority||0)/10)||
    (b.request.pairRank||0)-(a.request.pairRank||0)||a.price-b.price||a.slot-b.slot);
  const funding=(required,reason,protectedUids=[],demand=d)=>{
    const source=counterPreservingPurchaseFunding(o,c,demand,required,{protectedUids:[...protectedUids,...(state.bridge?.heldUids||[])]});
      const action=fundingResource(o,c,source,required,{protectedUids});
    return action?issue(action,reason,{funding:{required,onlyNextAction:true,pairReleaseReason:source.economy?.pairReleaseReason}}):null;
  };
  const freeze=(reason,extra={})=>o.own.shop.frozen?finish(null,reason,extra):issue({t:'g.freeze'},reason,extra);
  const economize=(decision,allow=true)=>{
    if(!allow||decision.requestedAction)return decision;
    // When the actionable search/repair has ended, unspent cash expires. A
    // role-proxy warning must not forbid a known next-round return at this
    // point; it is still forbidden to count that return as spendable now.
    const economyDemand=!decision.action?{...d,economy:{...d.economy,allowDeferredReturn:true}}:d;
    const e=economicDetour(o,c,economyDemand,decision.action,state);
    if(!e)return decision;
    // A route-requested card must not be sold as an economy detour.
    if([...requests,...(d.purchaseSequence||[])].some(r=>(c.chess[r.id]?.baseId||r.id)===e.baseId))return decision;
    return issue({t:'g.buy',slot:e.slot},e.reason,{economic:e,deferredIntent:decision.action});
  };
  const preserveExpiringCash=(decision,excludedId=null)=>{
    const saved=economize(decision);if(saved.action||saved.requestedAction)return saved;
    const itemBank=bankingDecision(o,c,d,saved);
    if(itemBank?.action)return issue(itemBank.action,itemBank.reason,{economic:itemBank.economic});
    // Only after the current committed action is unaffordable and all useful /
    // profitable alternatives have failed. Keep a slot for the frozen purchase.
    // A three-cost body returning one is still better than expired cash; never
    // liquidate existing assets for this fallback or trigger a wrong-tier merge.
    if(nextPurchasePromotes(o)||o.own.funds<2||o.own.hand.filter(p=>!p).length<2)return saved;
    const bank=offers.filter(s=>s.price<=o.own.funds&&s.price<=3&&c.chess[s.id].baseId!==excludedId&&(normals.get(c.chess[s.id].baseId)||[]).length<2).map(s=>({s,f:chessFinance(s.id,c)})).filter(x=>x.f?.sale>0&&!x.f.specialOnSell&&!x.f.randomOnGain&&!x.f.gainItems?.length&&!x.f.nextOnSell).sort((a,b)=>Number(d.economy.holdBlockedIds?.includes(c.chess[a.s.id].baseId))-Number(d.economy.holdBlockedIds?.includes(c.chess[b.s.id].baseId))||b.f.sale/b.s.price-a.f.sale/a.s.price||a.s.price-b.s.price)[0];
    return bank?issue({t:'g.buy',slot:bank.s.slot},'本轮承诺动作无法兑现：保留冻结与购牌格，把会清空的余钱低损存成可出售角色',{economic:{mode:'hold',baseId:c.chess[bank.s.id].baseId,settlement:true},deferredIntent:decision.action}):saved;
  };
  const upgrade=(reason,extra={},reserve=0)=>{
    // Banking must not consume a known purchase immediately after access.
    // This only limits optional financial detours; a deliberate cross-round
    // upgrade is still allowed when no complete current-round budget exists.
    const nextReward=rewardTier(c,o.own.shop.level+1);
    const declaredTiers=[d.search.tier,d.search.rewardTier,d.search.nextCoreTier];
    const visibleAfter=declaredTiers.includes(nextReward)?visibleTriples(o,c,{...d,search:{...d.search,rewardTier:nextReward}}).filter(t=>t.bridge).map(t=>t.cost):[];
    const financeReserve=Math.max(reserve,d.search.purchaseReserve||0,visibleAfter.length?Math.min(...visibleAfter):0);
    const detour=accessFinance(o,c,d,o.own.shop.upgradePrice+financeReserve,state);
    return detour?issue(detour.action,detour.reason,{economic:detour.economic,funding:detour.funding,deferredIntent:{t:'g.levelUp'}}):issue({t:'g.levelUp'},reason,{...extra,...(!state.bridge&&!extra.bridge&&d.search.accessBudget?.followThrough&&d.search.accessBudget.destination===o.own.shop.level+1?{startAccessSearch:{round:o.public.round,destination:o.own.shop.level+1,cardPrice:d.search.accessBudget.purchase,maxReveals:d.search.accessBudget.maxReveals||2,reveals:0}}:{})});
  };
  const commitUpgradeFunding=(action,required,reason)=>{
    state.accessFunding={round:o.public.round,fromLevel:o.own.shop.level,required,goalTier:d.search.tier};
    return issue(action,reason,{funding:{required,onlyNextAction:true,purpose:'upgrade-access'},accessFunding:state.accessFunding});
  };
  // A sale approved to finance a specific level-up must not be followed by
  // an unrelated purchase merely because removing the sold piece changed
  // roster ranking. Recheck the public goal and exact quote, then finish the
  // transaction. Never carry this spending commitment into another round.
  if(state.accessFunding){
    const p=state.accessFunding,valid=!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&p.round===o.public.round&&p.fromLevel===o.own.shop.level&&p.goalTier===d.search.tier&&d.search.tier>o.own.shop.level;
    if(valid){
      const reserve=Math.max(d.repair?.reserve||0,d.search.purchaseReserve||0),required=o.own.shop.upgradePrice+reserve;
      if(o.own.funds>=required)return upgrade('兑现已经筹资的升本计划；本轮不再插入无关购牌',{accessFunding:p},reserve);
      const q=commitmentFundingDemand(o,c,{...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...(d.economy.upgradeSaleUids||[])]}}),action=fundingResource(o,c,q,required);
      if(action)return commitUpgradeFunding(action,required,'继续按实际缺口筹资，完成已选定的核心访问路径');
    }
    log.push({event:'cancel-access-funding',reason:valid?'resources-no-longer-sufficient':'public-goal-or-round-changed'});state.accessFunding=null;
  }
  const coreFundingDemand=commitmentFundingDemand(o,c,{...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...(d.economy.coreSaleUids||[])]}});
  const buy=(s,{reason='购买玩法明确需要的牌',allowEconomy=true,protect=[]}={})=>{
    // A repeated purchase cannot fund itself by selling existing same-base copies.
    if(s.price>o.own.funds){const base=c.chess[s.id]?.baseId,ownedSame=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===base).map(p=>p.uid);const core=s.request?.funding==='commitment'||d.cardValues?.[base]?.retain||d.explanation?.immediateHomeActivation?.candidates?.includes(base)||s.request?.purpose==='counter'&&s.request.urgency==='now';const f=funding(s.price,'可见目标出现后，按实际价格逐次筹资',[...protect,...ownedSame],{...(core?coreFundingDemand:d),fundingLimit:fundingTolerance({value:s.request?.strategicValue??5,urgency:s.request?.strategicUrgency??5}),fundingPurpose:'purchase'});const goal={t:'g.buy',slot:s.slot,id:s.id,required:s.price};if(f)return {...f,acquisitionGoal:goal};return {...preserveExpiringCash(freeze('买不起当前明确需求，保留商店',{retainedSlot:s.slot}),base),acquisitionGoal:goal};}
    return economize(issue({t:'g.buy',slot:s.slot},reason,{purchaseRequest:s.request||cardDemand(d,c,s.id,s.slot)}),allowEconomy);
  };
  const urgent=wanted.find(s=>s.request.urgency==='now');
  if(urgent){state.bridge=null;state.accessSearchPlan=null;return buy(urgent,{allowEconomy:false,reason:'玩法标注本轮不可延后的实际需求'});}
  const currentCore=wanted.find(s=>s.request.currentCore&&!s.request.deferMerge);
  if(currentCore)return buy(currentCore,{reason:'先拿当前本尚未找齐的核心，再处理下一阶段的对子潜力'});
  // The funded route survives the level-up structural event. Strategy marks
  // actual goal purchases / immediate safety / completing the home threshold;
  // economics protects cash only for a bounded first search, never forever.
  if(state.accessSearchPlan&&state.bridge){log.push({event:'finish-access-search',reason:'committed-merge-has-priority'});state.accessSearchPlan=null;}
  if(state.accessSearchPlan){
    const continuation=d.search.accessContinuation,plan=state.accessSearchPlan;
    const goal=wanted.find(s=>s.request.accessGoal&&!s.request.deferMerge);
    if(goal)return buy(goal,{reason:'先兑现已经付费进入的核心卡池：保留的购买本金用于明确目标'});
    const override=wanted.find(s=>s.request.accessOverride);
    if(override){log.push({event:'finish-access-search',reason:override.request.accessOverride});state.accessSearchPlan=null;return buy(override,{reason:'策略允许以即时安全、必要对策储备或六本家成形替代本轮访问目标'});}
    const fee=o.own.shop.freeRefreshes>0?0:o.own.shop.refreshPrice,remaining=continuation?.maxReveals??plan.maxReveals;
    const permitted=d.refreshControl!==-1&&d.search.specialRefresh!=='save'&&d.search.allowPaidRefresh!==false;
    const spareProduction=wanted.find(s=>s.request.accessProduction&&o.own.funds-s.price>=fee+continuation?.cardPrice);
    if(continuation?.active&&permitted&&spareProduction)return buy(spareProduction,{allowEconomy:false,reason:'有效生产采购后仍完整保留本轮核心刷新与购牌本金'});
    if(!continuation?.active||!permitted||plan.reveals>=remaining){log.push({event:'finish-access-search',reason:!continuation?.active?'goal-no-longer-missing':!permitted?'strategy-forbids-refresh':'bounded-reveal-window-complete'});state.accessSearchPlan=null;}
    else if(o.own.funds>=fee+continuation.cardPrice){
      if(o.own.shop.frozen)return issue({t:'g.freeze'},'付费访问后先保留核心购牌本金，解除无承诺商店冻结');
      return issue({t:'g.refresh'},'升本已付访问成本：先定向揭示核心商店，不让普通重复户口吃掉购牌本金',{accessSearchReveal:true});
    }else{log.push({event:'finish-access-search',reason:'another-funded-reveal-impossible; return cash to ordinary search/settlement'});state.accessSearchPlan=null;}
  }
  const early=d.holdForStrength?undefined:earlyThreeDecision(o,c,d,state,fundingResource);
  if(early!==undefined)return early.action?issue(early.action,early.reason,{economic:early.economic,funding:early.funding,purchaseRequest:early.purchaseRequest,completion:early.completion}):finish(null,early.reason);
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.accessFirst&&o.own.funds>=o.own.shop.upgradePrice)return upgrade('当前本没有主key，优先进入启动器卡池；不先买非必要过渡');

  // Cross-PREP intent survives cash expiry, but is invalidated by real changes.
  let bridge=state.bridge;
  if(bridge){
    const live=bridge.picks.filter(p=>{const s=o.own.shop.slots[p.slot];return s&&!s.sold&&s.id===p.id;});
    const n=(normals.get(bridge.id)||[]).length,need=(c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3)-n;
    const keysStillWanted=bridge.goalTier===(d.search.rewardTier||d.search.tier);
    const investmentStillAllowed=!d.search.investmentBlockedIds?.includes(bridge.id);
    // Stage labels may change during funding. Only a changed actual goal or
    // lost visible opportunity cancels the transaction, not its label alone.
    if(!keysStillWanted||!investmentStillAllowed||bridge.buyTier>(d.search.maxLevel??6)||need<1||live.length<need||!bridge.heldUids.every(uid=>all.some(p=>p.uid===uid))){
      log.push({event:'cancel-bridge',reason:investmentStillAllowed?'goal-completed-changed-or-visible-copies-lost':'strategy-no-longer-values-this-investment'});state.bridge=null;bridge=null;
    }else{bridge={...bridge,heldUids:(normals.get(bridge.id)||[]).map(p=>p.uid),picks:live,cost:live.slice(0,need).reduce((n,p)=>n+o.own.shop.slots[p.slot].price,0)};state.bridge=bridge;}
  }
  const triples=d.search.suppressTriples?[]:visibleTriples(o,c,d).filter(t=>(!d.holdForStrength||!t.bridge)&&(!t.bridge||t.buyTier<=(d.search.maxLevel??6)));
  const readiness=d.search.currentCorePending?{enabled:true,commit:false,reason:'current-core-still-missing'}:accumulationReadiness(o,c,d,triples.filter(t=>t.bridge));
  if(readiness.enabled)log.push({event:'accumulation-readiness',...readiness});
  const deferredTriples=!bridge&&!readiness.commit?triples.filter(t=>t.bridge):[];
  // A growth purchase may precede exercising a new bridge, but cannot silently
  // consume its third copy at the wrong tier. An already committed bridge stays.
  if(!bridge&&readiness.enabled&&!readiness.commit){
    wanted=wanted.filter(s=>!deferredTriples.some(t=>t.id===c.chess[s.id].baseId&&t.need===1));
    const growth=wanted.find(s=>d.search.growthIds?.includes(c.chess[s.id].baseId)&&s.price<=o.own.funds);
    if(growth)return buy(growth,{reason:'先补可立即叠层的生产者；碰升机会保留为选项',allowEconomy:false});
  }
  if(!bridge){
    const executable=triples.filter(t=>!t.bridge&&(t.cost<=o.own.funds||fundingResource(o,c,d,t.cost,{protectedUids:t.heldUids})));
    if(executable.length){const t=executable[0];return buy({...o.own.shop.slots[t.picks[0].slot],slot:t.picks[0].slot},{reason:'当前奖励等级有需要的 key：按实际缺张数完成最便宜的可见碰',protect:t.heldUids});}
    // Only a visible third-copy opportunity creates a freeze-upgrade intent.
    const t=readiness.commit&&triples.find(t=>t.bridge);
    if(t){bridge={...t,stageId:d.stageId};state.bridge=bridge;}
  }
  if(bridge){
    if(d.holdForStrength&&o.own.shop.level<bridge.buyTier)return preserveExpiringCash(freeze('策略要求本轮补强：保留跨本碰牌，暂不兑现升本'),bridge.id);
    if(o.own.shop.level>=bridge.buyTier){const p=bridge.picks[0];return buy({...o.own.shop.slots[p.slot],slot:p.slot},{reason:'跨本计划到位，购买保留副本；原生结算合成与奖励',allowEconomy:false,protect:bridge.heldUids});}
    if(!o.own.shop.frozen)return freeze('先保留可见碰牌机会，再考虑升本',{bridge});
    const cost=o.own.shop.upgradePrice+bridge.cost;
    if(o.own.funds>=cost || d.search.allowDeferredBridgePurchase&&o.own.funds>=o.own.shop.upgradePrice)
      return upgrade('升一本兑现有明确目标的碰牌路径',{bridge},bridge.cost);
    const bridgeFunding=commitmentFundingDemand(o,c,{...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...(d.economy.upgradeSaleUids||[])]}},{protectedUids:bridge.heldUids});
    const f=funding(d.search.allowDeferredBridgePurchase?o.own.shop.upgradePrice:cost,'为可见的升本碰牌路径逐次兑现储备',bridge.heldUids,bridgeFunding);if(f)return f;
    const mergeCount=c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3;
    if((normals.get(bridge.id)||[]).length<mergeCount-1&&bridge.picks[0]?.price<=o.own.funds){
      const p=bridge.picks[0];return buy({...o.own.shop.slots[p.slot],slot:p.slot},{reason:'先买不会触发合成的前置副本；最后一张继续冻结，升本后才碰',allowEconomy:false,protect:bridge.heldUids});
    }
    // Cash will expire before this bridge becomes affordable. A different
    // requested useful copy can be bought without losing the frozen target;
    // do not merge it at the wrong tier or spend future/imagined income.
    const other=wanted.find(s=>s.price<=o.own.funds&&s.request.urgency!=='after-search'&&['use','repeat','pair'].includes(s.request.acquire)&&['key','home-member','side-member','side-layer','field-upgrade','bridge-reserve'].includes(s.request.purpose)&&c.chess[s.id].baseId!==bridge.id&&(normals.get(c.chess[s.id].baseId)||[]).length<(c.config.economy.mergeCountOverrides?.[c.chess[s.id].baseId]||c.config.economy.mergeCount||3)-1);
    if(other)return buy(other,{reason:'冻结碰牌仍保留；升本本轮不可负担，先兑现另一张明确需要且不会合成的牌',allowEconomy:false,protect:bridge.heldUids});
    return preserveExpiringCash(finish(null,'跨回合保留碰牌，等待原生收入；不累加会清空的现金',{bridge}),bridge.id);
  }
  // Route-declared access deadline: handle an already visible useful triple
  // above, then enter the real key pool before buying more transition singles.
  // Sell only for the actual upgrade; otherwise bank expiring cash and retry
  // next round. No blind low-tier rolls or imaginary future purchase funding.
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.priorityAccess&&d.search.allowUpgrade&&d.search.tier>o.own.shop.level){
    const cost=o.own.shop.upgradePrice;
    if(o.own.funds>=cost)return upgrade(d.search.priorityAccess.reason,{priorityAccess:d.search.priorityAccess});
    const fa=fundingResource(o,c,commitmentFundingDemand(o,c,d),cost);if(fa)return commitUpgradeFunding(fa,cost,'核心搜索已到退出期限，仅筹本次升本所需资金');
    return preserveExpiringCash(finish(null,'本轮升本不可负担，储备资金；下轮优先进入核心卡池',{priorityAccess:d.search.priorityAccess}));
  }
  // Route-declared directed access competes with optional duplicates, using
  // the FULL upgrade + reveal + purchase quote. If it is not fundable, keep
  // buying useful home copies / merging at the current shop instead of waiting.
  if(!d.holdForStrength&&d.search.accessBudget&&o.own.shop.level===4&&d.search.allowUpgrade&&d.search.tier>=5){
    const reserve=Math.max(d.repair?.reserve||0,d.search.purchaseReserve||0),required=o.own.shop.upgradePrice+reserve;
    if(o.own.funds>=required)return upgrade('完整预算已足：先进入五本定向找望/夕，保留刷新与购牌本金',{accessBudget:d.search.accessBudget},reserve);
    const source=commitmentFundingDemand(o,c,d),fa=fundingResource(o,c,{...source,fundingPurpose:'upgrade'},required);
    if(fa)return commitUpgradeFunding(fa,required,'已有可兑现低损储备覆盖升五、刷新与购牌，先完成整条访问路径');
  }
  const now=wanted.find(s=>s.request.urgency!=='after-search');
  if(now&&!(d.search.preferUpgradeOverReserve&&now.request.acquire==='pair'&&o.own.funds>=o.own.shop.upgradePrice))return buy(now);
  const neededItems=o.own.shop.slots.flatMap((s,slot)=>{const r=(d.items||[]).find(r=>r.id===s?.id);return s&&!s.sold&&s.kind==='item'&&r?[{...s,slot,request:r}]:[];}).sort((a,b)=>b.request.priority-a.request.priority||a.price-b.price);
  const item=neededItems.find(s=>s.price<=o.own.funds-(d.repair?.reserve||0));
  if(item)return buy(item,{reason:'玩法装备需求：'+item.request.reason,allowEconomy:false});
  const retainItem=neededItems.find(s=>s.request.retain);
  if(retainItem)return buy(retainItem,{reason:'保留当前关键装备，按实际缺口筹资或冻结',allowEconomy:false});
  const delayed=wanted.find(s=>s.request.urgency==='after-search');
  const production=!delayed&&productionTransaction(o,c,d,state);
  if(production)return issue({t:'g.buy',slot:production.slot},production.reason,{economic:production});
  const repairReserve=d.repair?.delayable?d.repair.reserve:0;
  // Preserve ongoing search while there is unspent cash. Stop a free reveal
  // at zero cash only when no authorized reserve can buy a useful card after
  // it. Known purchases / frozen bridges are handled above; repair money is
  // not spare money. Never count future income as current purchasing power.
  const canSpendForSearch=cost=>{
    if(o.own.funds-cost<repairReserve)return false;
    if(o.own.funds>0)return true;
    return !!fundingResource(o,c,d,Math.max(1,d.search.minUsefulPurchasePrice||0));
  };
  const refreshAllowed=d.refreshControl!==-1&&!state.settling&&d.search.phase!=='done'&&d.search.specialRefresh!=='save'&&d.search.allowPaidRefresh!==false;
  const directAccess=!!d.search.currentAccess;
  const rewardAccess=(d.search.rewardTier||d.search.tier)===rewardTier(c,o.own.shop.level)&&(d.search.bridgeIds||[]).some(id=>remaining(o,id)!==0&&(normals.get(id)||[]).length>0);
  const fallbackAccess=!!d.search.fallbackAccess;
  const accessible=directAccess||rewardAccess||fallbackAccess||d.refreshControl===1;
  const obtainable=d.search.phase!=='done';
  // Explicit "must refresh" can value the refresh event itself (a strategy
  // may grant a card), so it need not reserve a hypothetical shop purchase.
  // Still pay the real fee and honour an explicit current repair reserve.
  // Ordinary optional searching retains the stronger purchase-capacity gate.
  if(d.refreshControl===1&&refreshAllowed&&o.own.funds-o.own.shop.refreshPrice>=repairReserve){
    if(o.own.shop.frozen)return issue({t:'g.freeze'},'策略要求继续刷新：当前购买目标已处理，解除冻结');
    return economize(issue({t:'g.refresh'},'执行策略的必须刷新指令；仍保留购牌资金和实际容量'));
  }
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.tier>o.own.shop.level&&d.search.allowUpgrade&&obtainable){
    const cost=o.own.shop.upgradePrice;
    const reserve=Math.max(repairReserve,d.search.purchaseReserve||0);
    // No flat reward for tier: the route must request a genuine access path.
    if(o.own.funds>=cost+reserve)return upgrade('当前阶段 key 需要更高商店等级，保留已声明购牌资金',{},reserve);
    const fa=fundingResource(o,c,d,cost+reserve);if(fa)return commitUpgradeFunding(fa,cost+reserve,'为明确的升本找 key 路径兑现储备，并保留购牌资金');
    if(d.economy.upgradeSaleUids?.length){
      const upgradeDemand={...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...d.economy.upgradeSaleUids]}};
      const action=fundingResource(o,c,upgradeDemand,cost+reserve);
      if(action)return commitUpgradeFunding(action,cost+reserve,'保留可用阵容结构，仅兑现完成本次升本所需的已替换角色');
    }
  }
  if(refreshAllowed&&accessible&&canSpendForSearch(o.own.shop.refreshPrice)){
    if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前无需要保留的牌，解除冻结后继续定向找当前 key');
    return economize(issue({t:'g.refresh'},!directAccess&&!rewardAccess&&fallbackAccess?'升本暂时不可负担，利用会过期的资金寻找当前本仍需要的关键牌':d.search.pairPipeline?'维持有效对子循环，刷新找可见碰与本家生产者':'继续找当前 key；不为无关对子分流预算'));
  }
  if(delayed)return buy(delayed,{reason:'找牌预算已到购牌保留线，兑现可替代的补战力需求'});
  if(refreshAllowed&&accessible&&o.own.funds<o.own.shop.refreshPrice){
    // Check that a plausible subsequent purchase remains fundable, but redeem
    // only the refresh fee now. Existing cash may still be spent on a final
    // reveal-and-freeze; this gate prevents prematurely liquidating the last bank.
    const searchFunding=directAccess&&d.search.phase==='seek-key'?coreFundingDemand:d;
    const afterQuote=d.search.minUsefulPurchasePrice||0,canStillBuy=afterQuote===0||fundingResource(o,c,searchFunding,o.own.shop.refreshPrice+afterQuote);
    if(canStillBuy){const f=funding(o.own.shop.refreshPrice,'只筹刷新费，揭示新商店后再决定是否卖人买牌',[],searchFunding);if(f)return f;}
  }
  // All shop tiers can settle expiring cash. Once a lossy bank is bought,
  // do not sell it back to resume the same round of blind refreshing.
  const saved=preserveExpiringCash(finish(null,'本轮可执行找牌结束，结算会过期的资金'));
  if(saved.action||saved.requestedAction)return saved;
  if(deferredTriples.length)return freeze('本轮积累结束，保留可见碰机会；下轮重评生产者、对子和时间',{accumulation:readiness});
  // Separate from key search: after ALL viable storage has been tried, spend
  // only residual cash that would expire. Refresh consumes free charges first,
  // so never use this fallback while any are stored. No sales, no economic
  // detour, no frozen shop, and no override of Pepe / route refresh consent.
  const residualReserve=Math.max(d.repair?.reserve||0,d.economy.reserveCash||0);
  if(!o.own.shop.frozen&&!(o.own.shop.freeRefreshes>0)&&o.own.shop.refreshPrice>0&&
     o.own.funds-o.own.shop.refreshPrice>=residualReserve&&d.refreshControl!==-1&&
     d.search.specialRefresh!=='save'&&d.search.allowPaidRefresh!==false)
    return issue({t:'g.refresh'},'理财已无可执行方案：仅花会过期余钱付费看一店，不消耗储备免费刷新、不出售角色',{residualCashRefresh:true});
  if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前没有保留目标，恢复回合间自动刷新');
  return finish(null,'本轮共享运营完成',{unmetSearch:{...d.search},unmetRepair:!!d.repair});
}

export function recordSharedResult(decision,result) {
  const state=structuredClone(decision.state);
  if(!result?.ok||result.uncertainCommit)return state;
  if(decision.action?.t==='g.refresh')state.refreshes=(state.refreshes||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='transition')state.transitionBuys=(state.transitionBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='counter')state.counterBuys=(state.counterBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.economic?.settlement)state.settling=true;
  if(decision.action?.t==='g.buy'&&decision.economic){state.economyCycles=(state.economyCycles||0)+1;if(decision.economic.mode==='return-immediately')state.trade=decision.economic;}
  if(decision.action?.t==='g.buy'&&decision.economic?.production)state.productionTransactions=(state.productionTransactions||0)+1;
  if(decision.action?.t==='g.sell'&&decision.completion==='economic-return')state.trade=null;
  if(decision.action?.t==='g.buy'&&decision.completion==='access-swap')state.accessSwap=null;
  if(decision.action?.t==='g.levelUp'){state.accessFunding=null;if(decision.startAccessSearch)state.accessSearchPlan=structuredClone(decision.startAccessSearch);}
  if(decision.action?.t==='g.refresh'&&decision.accessSearchReveal&&state.accessSearchPlan)state.accessSearchPlan.reveals++;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.accessGoal)state.accessSearchPlan=null;
  return state;
}


