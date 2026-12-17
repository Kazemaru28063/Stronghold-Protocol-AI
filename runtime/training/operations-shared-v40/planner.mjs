import {assets} from '../operations-cover/identity.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {validateDemand,cardDemand,wantsCard} from './demand.mjs';
import {visibleTriples,remaining,rewardTier} from './opportunities.mjs';
import {economicDetour,fundingResource} from './economy.mjs';
import {accumulationReadiness} from './accumulation.mjs';

// Sole owner of buy / freeze / upgrade / refresh decisions for this candidate.
// Pure planning: no state mutation, native simulation, sampled offers or RNG.
export function sharedDecision(o,c,d,memory={}) {
  validateDemand(d,c);
  const state=structuredClone(memory), log=[];
  if(state.round!==o.public.round){state.round=o.public.round;state.refreshes=0;state.economyCycles=0;state.transitionBuys=0;state.counterBuys=0;state.chiaveRoundTriggers=0;}
  const finish=(action,reason,extra={})=>({action,reason,state,stageId:d.stageId,log,...extra});
  if(o.public.phase!=='PREP'||!o.own.alive||o.own.ready)return finish(null,'not-actionable');
  const issue=(action,reason,extra={})=>{
    const legal=checkAction(o,action,c);
    return legal.plausible?finish(action,reason,extra):finish(null,'needs-native-capacity-or-resource',{requestedAction:action,legality:legal,...extra});
  };
  // Binding by newly observed UID avoids selling a previous economic copy.
  if(state.trade){
    const t=state.trade,newPieces=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===t.baseId&&!t.originalUids.includes(p.uid));
    if(newPieces.length!==1||c.chess[newPieces[0].id]?.isGolden){state.trade=null;return finish(null,'economic-return-binding-failed');}
    return issue({t:'g.sell',uid:newPieces[0].uid},'立即返池刚购买的经济牌',{completion:'economic-return'});
  }
  // Revealed choices are delegated to a shared native choice handler, never guessed.
  if(o.own.personalChoice||o.own.shop.rewardOffer)return finish(null,'needs-revealed-choice-handler',{unsupported:'choice-handler'});
  const all=assets(o),normals=normalGroups(o,c),requests=d.cards||[];
  const offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&remaining(o,c.chess[s.id].baseId)!==0?[{...s,slot,request:cardDemand(d,c,s.id)}]:[]);
  let wanted=offers.filter(s=>wantsCard(d,c,s.id)).sort((a,b)=>(b.request.priority||0)-(a.request.priority||0)||a.price-b.price||a.slot-b.slot);
  const funding=(required,reason,protectedUids=[])=>{
    const action=fundingResource(o,c,d,required,{protectedUids});
    return action?issue(action,reason,{funding:{required,onlyNextAction:true}}):null;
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
    if(requests.some(r=>(c.chess[r.id]?.baseId||r.id)===e.baseId))return decision;
    return issue({t:'g.buy',slot:e.slot},e.reason,{economic:e,deferredIntent:decision.action});
  };
  const buy=(s,{reason='购买玩法明确需要的牌',allowEconomy=true,protect=[]}={})=>{
    if(s.price>o.own.funds){const f=funding(s.price,'可见目标出现后，按实际价格逐次筹资',protect);if(f)return f;return freeze('买不起当前明确需求，保留商店',{retainedSlot:s.slot});}
    return economize(issue({t:'g.buy',slot:s.slot},reason,{purchaseRequest:s.request||cardDemand(d,c,s.id)}),allowEconomy);
  };
  if(d.search.accessFirst&&o.own.funds>=o.own.shop.upgradePrice)return economize(issue({t:'g.levelUp'},'当前本没有主key，优先进入启动器卡池；不先买非必要过渡'));
  const urgent=wanted.find(s=>s.request.urgency==='now');
  if(urgent){state.bridge=null;return buy(urgent,{allowEconomy:false,reason:'玩法标注本轮不可延后的实际需求'});}

  // Cross-PREP intent survives cash expiry, but is invalidated by real changes.
  let bridge=state.bridge;
  if(bridge){
    const live=bridge.picks.filter(p=>{const s=o.own.shop.slots[p.slot];return s&&!s.sold&&s.id===p.id;});
    const n=(normals.get(bridge.id)||[]).length,need=(c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3)-n;
    const keysStillWanted=bridge.targetIds.some(id=>d.search.targetIds.includes(id)&&remaining(o,id)!==0);
    if(bridge.stageId!==d.stageId||!keysStillWanted||need<1||live.length<need||!bridge.heldUids.every(uid=>all.some(p=>p.uid===uid))){
      log.push({event:'cancel-bridge',reason:'goal-completed-changed-or-visible-copies-lost'});state.bridge=null;bridge=null;
    }else{bridge={...bridge,heldUids:(normals.get(bridge.id)||[]).map(p=>p.uid),picks:live,cost:live.slice(0,need).reduce((n,p)=>n+o.own.shop.slots[p.slot].price,0)};state.bridge=bridge;}
  }
  const triples=visibleTriples(o,c,d);
  const readiness=accumulationReadiness(o,c,d,triples.filter(t=>t.bridge));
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
    if(o.own.shop.level>=bridge.buyTier){const p=bridge.picks[0];return buy({...o.own.shop.slots[p.slot],slot:p.slot},{reason:'跨本计划到位，购买保留副本；原生结算合成与奖励',allowEconomy:false,protect:bridge.heldUids});}
    if(!o.own.shop.frozen)return freeze('先保留可见碰牌机会，再考虑升本',{bridge});
    const cost=o.own.shop.upgradePrice+bridge.cost;
    if(o.own.funds>=cost || d.search.allowDeferredBridgePurchase&&o.own.funds>=o.own.shop.upgradePrice)
      return issue({t:'g.levelUp'},'升一本兑现有明确目标的碰牌路径',{bridge});
    const f=funding(d.search.allowDeferredBridgePurchase?o.own.shop.upgradePrice:cost,'为可见的升本碰牌路径逐次兑现储备',bridge.heldUids);if(f)return f;
    const mergeCount=c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3;
    if((normals.get(bridge.id)||[]).length<mergeCount-1&&bridge.picks[0]?.price<=o.own.funds){
      const p=bridge.picks[0];return buy({...o.own.shop.slots[p.slot],slot:p.slot},{reason:'先买不会触发合成的前置副本；最后一张继续冻结，升本后才碰',allowEconomy:false,protect:bridge.heldUids});
    }
    // Cash will expire before this bridge becomes affordable. A different
    // requested useful copy can be bought without losing the frozen target;
    // do not merge it at the wrong tier or spend future/imagined income.
    const other=wanted.find(s=>s.price<=o.own.funds&&s.request.urgency!=='after-search'&&s.request.acquire==='use'&&['key','home-member'].includes(s.request.purpose)&&c.chess[s.id].baseId!==bridge.id&&(normals.get(c.chess[s.id].baseId)||[]).length<(c.config.economy.mergeCountOverrides?.[c.chess[s.id].baseId]||c.config.economy.mergeCount||3)-1);
    if(other)return buy(other,{reason:'冻结碰牌仍保留；升本本轮不可负担，先兑现另一张明确需要且不会合成的牌',allowEconomy:false,protect:bridge.heldUids});
    return economize(finish(null,'跨回合保留碰牌，等待原生收入；不累加会清空的现金',{bridge}));
  }
  const now=wanted.find(s=>s.request.urgency!=='after-search');
  if(now&&!(d.search.preferUpgradeOverReserve&&now.request.acquire==='pair'&&o.own.funds>=o.own.shop.upgradePrice))return buy(now);
  const neededItems=o.own.shop.slots.flatMap((s,slot)=>{const r=(d.items||[]).find(r=>r.id===s?.id);return s&&!s.sold&&s.kind==='item'&&r?[{...s,slot,request:r}]:[];}).sort((a,b)=>b.request.priority-a.request.priority||a.price-b.price);
  const item=neededItems.find(s=>s.price<=o.own.funds-(d.repair?.reserve||0));
  if(item)return buy(item,{reason:'玩法装备需求：'+item.request.reason});
  const delayed=wanted.find(s=>s.request.urgency==='after-search');
  const repairReserve=d.repair?.delayable?d.repair.reserve:0;
  const canSpendForSearch=cost=>o.own.funds-cost>=repairReserve;
  const refreshAllowed=d.search.phase!=='done'&&d.search.specialRefresh!=='save'&&d.search.allowPaidRefresh!==false&&(state.refreshes||0)<(d.search.maxRefreshesPerPrep??12);
  const searchIds=d.search.phase==='build-bridge'?[...d.search.targetIds,...(d.search.bridgeIds||[])]:d.search.targetIds;
  const directAccess=searchIds.some(id=>c.chess[id]?.tier<=o.own.shop.level&&remaining(o,id)!==0);
  const rewardAccess=d.search.targetIds.some(id=>c.chess[id]?.tier===rewardTier(c,o.own.shop.level)&&remaining(o,id)!==0)&&(d.search.bridgeIds||[]).some(id=>remaining(o,id)!==0&&(normals.get(id)||[]).length>0);
  // A native Chiave grant is itself a public, rule-based card access path. It
  // may supply family cards even when this shop tier's ordinary sample misses.
  const chiaveAccess=d.search.refreshPriority==='chiave-family-access'&&(state.chiaveRoundTriggers||0)<2;
  const fallbackAccess=(d.search.fallbackTargetIds||[]).some(id=>c.chess[id]?.tier<=o.own.shop.level&&remaining(o,id)!==0);
  const accessible=directAccess||rewardAccess||chiaveAccess||fallbackAccess;
  const obtainable=d.search.targetIds.some(id=>c.chess[id].tier<=d.search.tier&&remaining(o,id)!==0);
  if(d.search.tier>o.own.shop.level&&d.search.allowUpgrade&&obtainable){
    const cost=o.own.shop.upgradePrice;
    const reserve=Math.max(repairReserve,d.search.purchaseReserve||0);
    // No flat reward for tier: the route must request a genuine access path.
    if(o.own.funds>=cost+reserve)return economize(issue({t:'g.levelUp'},'当前阶段 key 需要更高商店等级，保留已声明购牌资金'));
    const f=funding(cost+reserve,'为明确的升本找 key 路径兑现储备，并保留购牌资金');if(f)return f;
    if(d.economy.upgradeSaleUids?.length){
      const upgradeDemand={...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...d.economy.upgradeSaleUids]}};
      const action=fundingResource(o,c,upgradeDemand,cost+reserve);
      if(action)return issue(action,'高K：仅兑现完成本次升本所需的过渡角色，提前进入目标卡池',{funding:{required:cost+reserve,onlyNextAction:true,purpose:'upgrade-access'}});
    }
  }
  if(refreshAllowed&&accessible&&canSpendForSearch(o.own.shop.refreshPrice)){
    if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前无需要保留的牌，解除冻结后继续定向找当前 key');
    return economize(issue({t:'g.refresh'},!directAccess&&!rewardAccess&&!chiaveAccess&&fallbackAccess?'升本暂时不可负担，利用会过期的资金寻找当前本仍需要的关键牌':'继续找当前 key；不为无关对子分流预算'));
  }
  if(delayed)return buy(delayed,{reason:'找牌预算已到购牌保留线，兑现可替代的补战力需求'});
  if(refreshAllowed&&accessible&&o.own.funds<o.own.shop.refreshPrice){
    // Check that a plausible subsequent purchase remains fundable, but redeem
    // only the refresh fee now. Existing cash may still be spent on a final
    // reveal-and-freeze; this gate prevents prematurely liquidating the last bank.
    const afterQuote=d.search.minUsefulPurchasePrice||0,canStillBuy=afterQuote===0||fundingResource(o,c,d,o.own.shop.refreshPrice+afterQuote);
    if(canStillBuy){const f=funding(o.own.shop.refreshPrice,'只筹刷新费，揭示新商店后再决定是否卖人买牌');if(f)return f;}
  }
  // Real savings are allowed; obsolete one-gold bodies receive no purchase demand.
  const saved=economize(finish(null,'本轮找牌预算不足或等待目标等级，尝试合法储备'));
  if(saved.action)return saved;
  if(deferredTriples.length)return freeze('本轮积累结束，保留可见碰机会；下轮重评生产者、对子和时间',{accumulation:readiness});
  if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前没有保留目标，恢复回合间自动刷新');
  return finish(null,'本轮共享运营完成',{unmetSearch:{...d.search},unmetRepair:!!d.repair});
}

export function recordSharedResult(decision,result) {
  const state=structuredClone(decision.state);
  if(!result?.ok||result.uncertainCommit)return state;
  if(decision.action?.t==='g.refresh')state.refreshes=(state.refreshes||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='transition')state.transitionBuys=(state.transitionBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='counter')state.counterBuys=(state.counterBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.economic){state.economyCycles=(state.economyCycles||0)+1;if(decision.economic.mode==='return-immediately')state.trade=decision.economic;}
  if(decision.action?.t==='g.sell'&&decision.completion==='economic-return')state.trade=null;
  return state;
}

