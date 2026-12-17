import {coinForSpace} from './bench-coins.mjs';
import {permitsRefresh} from './refresh-permission.mjs';
import {pendingStrategicOffers} from './contract-boundary.mjs';
// Shared execution policy. Version-specific semantics are supplied by each adapter.
export function createEconomicPlanner({nextPurchasePromotes,accessFinance,earlyThreeDecision,assets,normalGroups,chessFinance,checkAction,validateDemand,cardDemand,wantsCard,visibleTriples,remaining,rewardTier,economicDetour,fundingResource,commitmentFundingDemand,counterPreservingPurchaseFunding,accumulationReadiness,bankingDecision,purchaseAdmission,fundingTolerance,productionTransaction,cycleBeforeRoll,incomeDollPolicy,pageSettlement}) {
// Sole owner of buy / freeze / upgrade / refresh decisions for this candidate.
// Pure planning: no state mutation, native simulation, sampled offers or RNG.
function sharedDecision(o,c,d,memory={},dollSlot=-1) {
  validateDemand(d,c);
  const state=structuredClone(memory), log=[];
  if(state.accessSearchPlan&&(state.accessSearchPlan.round!==o.public.round||state.accessSearchPlan.destination!==o.own.shop.level)){log.push({event:'finish-access-search',reason:'round-or-level-changed'});state.accessSearchPlan=null;}
  if(d.constructionProgress)state.construction=structuredClone(d.constructionProgress);
  if(state.round!==o.public.round){delete state.exchangeQuote;state.round=o.public.round;state.refreshes=0;state.economyCycles=0;state.productionTransactions=0;state.transitionBuys=0;state.counterBuys=0;state.chiaveRoundTriggers=0;state.settling=false;}
  const finish=(action,reason,extra={})=>({action,reason,state,stageId:d.stageId,log,...extra});
  if(o.public.phase!=='PREP'||!o.own.alive||o.own.ready)return finish(null,'not-actionable');
  const issue=(action,reason,extra={})=>{
    // All branches share the same strategy consent checks. Never erase an
    // outstanding instance request through refresh or unfreezing.
    if(action.t==='g.refresh'||action.t==='g.freeze'&&o.own.shop.frozen){
      if(o.own.shop.frozen&&d.search.frozenThirdIds?.length)
        return finish(null,'保留已凑齐的第三张，升本后重新核对碰牌目标',{heldThirds:d.search.frozenThirdIds});
      const pending=pendingStrategicOffers(o,c,d);
      if(pending.length){
        return o.own.shop.frozen?finish(null,'保留尚未兑现的策略购牌需求',{retainedSlots:pending}):issue({t:'g.freeze'},'冻结尚未兑现的策略购牌需求',{retainedSlots:pending});
      }
      if(action.t==='g.refresh'&&!permitsRefresh(d))return finish(null,'策略禁止主动刷新');
    }
    if(action.t==='g.sell'&&(d.protectedUids||d.economy?.protectedStructureUids||[]).includes(action.uid))return finish(null,'策略未授权出售受保护角色',{requestedAction:action});
    if(action.t==='g.buy'){
      const id=o.own.shop.slots[action.slot]?.id,admission=purchaseAdmission(o,c,d,id,{investment:!extra.economic});
      if(!admission.allowed)return finish(null,'purchase-admission-rejected',{admission,requestedPurchase:action});
    }
    const legal=checkAction(o,action,c);
    if(!legal.plausible&&legal.reason==='HAND_FULL'&&action.t==='g.buy'){
      const cash=coinForSpace(o,c);
      if(cash)return issue(cash.action,cash.reason,{capacityCash:cash.capacityCash});
      // A policy with conditional slot offers must compare them against the cash list
      // in one place. Never turn a slot-only offer into upgrade or refresh funding.
      // Even with an empty fallback list, loose equipment may free a slot.
      // Delegate the blocked request before issuing an irreversible sale.
      const checkEquipment=Number(process.env.SP_REV560)>=24&&process.env.STRONGHOLD_OVERFLOW557==='1'&&
        o.own.hand.some(p=>p?.kind==='item');
      if(checkEquipment||d.economy?.slotFallback?.length)return finish(null,'needs-native-capacity-or-resource',{requestedAction:action,legality:legal,...extra});
      const protectedSet=new Set(d.protectedUids||d.economy?.protectedStructureUids||[]);
      const live=assets(o);
      // Making room must preserve the copies this purchase builds on, just as
      // purchase funding does. Selling the first copy to buy the second loses
      // cash and never advances the pair.
      const incomingBase=c.chess[o.own.shop.slots[action.slot]?.id]?.baseId;
      if(incomingBase)for(const p of live)if(p.kind==='chess'&&c.chess[p.id]?.baseId===incomingBase)protectedSet.add(p.uid);
      // Release only a strategy-authorized hand occupant, in its given order.
      // An attached item would refill the freed slot; leave that case untouched.
      for(const sale of d.saleValues||d.economy?.saleValues||[]){
        const p=live.find(p=>p.uid===sale.uid&&p.zone==='hand'&&p.kind==='chess');
        if(p&&!p.items?.length&&!protectedSet.has(p.uid)&&sale.canSell!==false&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)
          return issue({t:'g.sell',uid:p.uid},'按策略授权腾出购买位置');
      }
    }
    return legal.plausible?finish(action,reason,extra):finish(null,'needs-native-capacity-or-resource',{requestedAction:action,legality:legal,...extra});
  };
  // Binding by newly observed UID avoids selling a previous economic copy.
  if(state.trade){
    const t=state.trade,newPieces=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===t.baseId&&!t.originalUids.includes(p.uid));
    if(newPieces.length!==1||c.chess[newPieces[0].id]?.isGolden||d.protectedUids?.includes(newPieces[0].uid)){
      // Native promotion/extra acquisition invalidates only this resale, not
      // the entire PREP. The structural cache already re-inferred ownership;
      // cancel safely and continue with its actual values. Never guess a UID.
      log.push({event:'cancel-economic-return',reason:'native-acquisition-changed',baseId:t.baseId,newUids:newPieces.map(p=>p.uid)});state.trade=null;
    }else return issue({t:'g.sell',uid:newPieces[0].uid},'立即返池刚购买的经济牌',{completion:'economic-return'});
  }
  // Revealed choices are delegated to a shared native choice handler, never guessed.
  if(o.own.personalChoice||o.own.shop.rewardOffer)return finish(null,'needs-revealed-choice-handler',{unsupported:'choice-handler'});
  // The following round begins with the real sale and a new reward page.
  // No credit for that unrevealed choice is available to this transaction.
  if(d.economy?.pineWindow&&state.pineBank&&state.pineBank.round<o.public.round&&!o.own.temp.some(Boolean)){
    const copy=assets(o).find(p=>p.kind==='chess'&&p.id===state.pineBank.id&&!p.items?.length&&
      d.saleValues?.some(v=>v.uid===p.uid&&v.canSell!==false));
    if(copy&&checkAction(o,{t:'g.sell',uid:copy.uid},c).plausible)
      return issue({t:'g.sell',uid:copy.uid},'兑现上轮松果，按实际奖励重算购买与升级',{completion:'redeem-bank'});
  }
  if(!pageSettlement&&dollSlot>=0&&o.own.shop.slots[dollSlot].price<=o.own.funds)
    return issue({t:'g.buy',slot:dollSlot},'当前现金足够，先买收入玩偶',{incomeDoll:true});
  const all=assets(o),normals=normalGroups(o,c),requests=d.cards||[];
  const offers=o.own.shop.slots.flatMap((s,slot)=>{
    if(!s||s.sold||s.kind!=='chess'||!c.chess[s.id])return [];
    const request=cardDemand(d,c,s.id,slot);
    // A committed copy already on the shelf is obtainable even when the
    // remaining draw pool contains zero further copies.
    return request?.funding==='commitment'||remaining(o,c.chess[s.id].baseId)!==0?[{...s,slot,request}]:[];
  });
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
  const reviewed=Number(process.env.SP_REV560)>=27;
  // Don't mistake the last deployed bodies for cash in reserve. No private
  // fight results or future income enters this condition.
  const shortField=process.env.FIELD588==='1'&&reviewed&&o.own.shop.level>=3&&
    o.public.round<(o.public.bossRound??14)-4&&o.own.hand.every(p=>!p)&&!o.own.temp.some(Boolean)&&
    all.filter(p=>p.kind==='chess'&&p.ownerUid==null).length<=6;
  const preserveExpiringCash=(decision,excludedId=null)=>{
    if(reviewed&&!decision.action&&!decision.requestedAction&&o.own.shop.frozen){
      const bank=bankingDecision(o,c,d,decision);
      if(bank?.economic?.savings||bank?.economic?.pineBank)return issue(bank.action,bank.reason,{economic:bank.economic});
    }
    const saved=economize(decision);if(saved.action||saved.requestedAction)return saved;
    const itemBank=bankingDecision(o,c,d,saved);
    if(itemBank?.action)return issue(itemBank.action,itemBank.reason,{economic:itemBank.economic});
    // Only after the current committed action is unaffordable and all useful /
    // profitable alternatives have failed. Keep a slot for the frozen purchase.
    // A three-cost body returning one is still better than expired cash; never
    // liquidate existing assets for this fallback or trigger a wrong-tier merge.
    const freeSlots=o.own.hand.filter(p=>!p).length;
    const storeForBridge=reviewed&&excludedId&&o.own.shop.frozen&&!o.own.temp.some(Boolean)&&
      o.public.round<(o.public.bossRound??14)&&!decision.action&&!decision.requestedAction;
    if(nextPurchasePromotes(o)||o.own.funds<2||freeSlots<(storeForBridge?1:2))return saved;
    // A resale reward is a future option, not a liability at purchase or
    // guaranteed funding. Here we only bank the known sale price. Keep
    // the receiving slot, the frozen third and all existing assets intact.
    const bankable=f=>!f.specialOnSell||(Number(process.env.SP_REV560)>=14&&o.own.shop.frozen&&excludedId&&f.name==='松果');
    // A last-slot temporary bank must be liquid next turn without touching the frozen pair.
    // The identity of an equipment draw is unknown, but its slot cost is
    // bounded. Count only the unit's sale price. Keep one open receiving
    // slot for the frozen purchase and never speculate on a random recruit.
    const canBankGain=f=>{
      if(!f.randomOnGain)return true;
      if(!storeForBridge)return false;
      const gains=(c.chess[f.id].garrisonIds||[]).map(id=>c.garrisons?.[id]).filter(g=>g?.eventType==='SERVER_GAIN');
      return gains.length===1&&gains[0].effectType==='SERVER_POOL_EQUIP'&&
        Number(gains[0].bb?.count??1)===1&&freeSlots>=3;
    };
    const bank=offers.filter(s=>{
      const id=c.chess[s.id].baseId,count=normals.get(id)?.length??0;
      const merge=c.config.economy.mergeCountOverrides?.[id]??c.config.economy.mergeCount??3;
      return s.price<=o.own.funds&&s.price<=3&&!d.economy.completedPurchaseIds?.includes(id)&&
        id!==excludedId&&count+1<merge&&(freeSlots>1||(!count&&!s.request&&!d.cardValues?.[id]?.retain));
    }).map(s=>({s,f:chessFinance(s.id,c)})).filter(({f})=>f?.sale>0&&bankable(f)&&canBankGain(f)&&!f.nextOnSell&&
      (!f.gainItems?.length||storeForBridge&&freeSlots>=f.gainItems.length+2)).sort((a,b)=>Number(a.f.randomOnGain)-Number(b.f.randomOnGain)||Number(!!a.f.gainItems.length)-Number(!!b.f.gainItems.length)||Number(d.economy.holdBlockedIds?.includes(c.chess[a.s.id].baseId))-Number(d.economy.holdBlockedIds?.includes(c.chess[b.s.id].baseId))||b.f.sale/b.s.price-a.f.sale/a.s.price||a.s.price-b.s.price)[0];
    return bank?issue({t:'g.buy',slot:bank.s.slot},'本轮承诺动作无法兑现：保留冻结与购牌格，把会清空的余钱低损存成可出售角色',{economic:{mode:'hold',baseId:c.chess[bank.s.id].baseId,settlement:true},deferredIntent:decision.action}):saved;
  };
  if(reviewed&&state.bankedRound===o.public.round&&o.own.shop.frozen)
    return preserveExpiringCash(finish(null,'储蓄已存，保留冻结商品，下一轮再提现'),state.bridge?.id);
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
    const p=state.accessFunding,valid=d.search.allowUpgrade!==false&&!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&p.round===o.public.round&&p.fromLevel===o.own.shop.level&&p.goalTier===d.search.tier&&d.search.tier>o.own.shop.level;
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
    if(process.env.STRONGHOLD_NEEDS558==='1'&&s.price>o.own.funds&&s.request?.shopRole)
     return finish(null,'学生补充建议不得临时要求提现');
    if(s.price>o.own.funds){
      const base=c.chess[s.id]?.baseId,ownedSame=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===base).map(p=>p.uid);
      const q=s.request||cardDemand(d,c,s.id,s.slot);
      const core=q?.funding==='commitment'||d.cardValues?.[base]?.retain||d.explanation?.immediateHomeActivation?.candidates?.includes(base)||q?.purpose==='counter'&&q.urgency==='now';
      const firstKey=!ownedSame.length&&(q?.purpose==='key'||q?.currentCore||q?.urgency==='now');
      const promotion=q?.causesMerge||protect.length>=2;
      // One visible non-promoting copy cannot justify three field sales.
      // Freeze before the first sale, even for an otherwise urgent nomination.
      if(shortField&&s.kind==='chess'&&!promotion&&o.own.funds===0&&s.price>=3&&
         all.every(p=>p.kind!=='chess'||(c.chess[p.id]?.sellPrice??1)===1&&!p.items?.length)){
       return freeze('空备战席不拆三名在场干员换单人，保留目标',{retainedSlot:s.slot});
      }
      // A locked promotion can wait for the income tick. Do not liquidate
      // two active bodies on an empty bench just after paying for access.
      if(process.env.ROAD_RESERVE588==='1'&&o.own.lp<=15&&o.own.shop.frozen&&reviewed&&s.kind==='chess'&&
         o.own.shop.level>=3&&o.public.round<(o.public.bossRound??14)-1&&o.own.funds===0&&
         !firstKey&&ownedSame.length>=2&&s.price>=2&&o.own.hand.every(v=>!v)&&!o.own.temp.some(Boolean)&&
         o.own.board.filter(p=>p?.kind==='chess'&&p.ownerUid==null).every(p=>(c.chess[p.id]?.sellPrice??1)<s.price)){
        return finish(null,'升本后已冻住第三张，没有闲置资金，保留在场人数等下一笔收入',{retainedSlot:s.slot});
      }
      // A phone buys a choice, not a guaranteed field replacement. Check
      // the entire bill before the first sale, including when the page is frozen.
      const phone=s.kind==='item'&&['寻呼模块','简易通讯机'].includes(c.items[s.id]?.name);
      const limited=reviewed&&o.public.round<(o.public.bossRound??14)&&
        (phone||s.kind==='chess'&&!firstKey&&!promotion&&!q?.startsProduction&&!q?.completeCurrent&&q?.purpose!=='opening-asset');
      const quote={...(core?coreFundingDemand:d),fundingLimit:fundingTolerance({value:q?.strategicValue??5,urgency:q?.strategicUrgency??5}),fundingPurpose:'purchase'};
      // A completed incidental bridge has the same budget as a named
      // promotion. Do not cash out the first reserve of a multi-body bill.
      const incidental=d.unitValues?.some(v=>v.holding)&&q?.pipeline==='visible-completion'&&
        o.public.round<(o.public.bossRound??14);
      if(limited){
        const bodies=phone?all.filter(p=>p.kind==='chess'&&p.ownerUid==null&&p.zone!=='temp').length:0;
        const surplus=Math.max(0,bodies-(o.own.deployCap??8));
        quote.saleLimit=phone?Math.min(2,surplus+1):2;
        quote.keepPairs=true;
      }
      if(incidental){
        // At capacity, recycling an already cashed promotion also frees
        // the reward slot. No borrowing from another pair or a field anchor.
        const free=o.own.hand.filter(p=>!p).length;
        const recycle=free===0&&d.saleValues.some(v=>v.spentGold&&v.canSell);
        quote.keepPairs=true;quote.saleLimit=recycle?3:free<=1?2:1;
      }
      const f=funding(s.price,'可见目标出现后，按实际价格逐次筹资',[...protect,...ownedSame],quote);
      const goal={t:'g.buy',slot:s.slot,id:s.id,required:s.price};
      if(f)return {...f,acquisitionGoal:goal};
      const why=limited?'保留对子与库存，普通购买只用零钱和至多两名单张，余下需求冻结':'买不起当前明确需求，保留商店';
      return {...preserveExpiringCash(freeze(why,{retainedSlot:s.slot}),base),acquisitionGoal:goal};
    }
    return economize(issue({t:'g.buy',slot:s.slot},reason,{purchaseRequest:s.request||cardDemand(d,c,s.id)}),allowEconomy);
  };
  // Complete the quoted exchange before reinterpreting the proceeds as a
  // new purchase budget. A new commitment, blocked sale or changed shop wins.
  if(state.exchangeQuote&&cycleBeforeRoll){
   const q=state.exchangeQuote,s=o.own.shop.slots[q.slot];
   if(s&&!s.sold&&s.id===q.id&&s.price===q.required&&!state.bridge&&!state.trade&&
      !wanted.some(v=>v.request.urgency==='now'||v.request.causesMerge||v.request.currentCore)&&
      !d.items.some(v=>v.funding==='commitment')){
    const cycle=cycleBeforeRoll(o,c,d,state);
    if(cycle&&(cycle.action?.t==='g.buy'&&cycle.action.slot===q.slot||cycle.exchangeQuote?.slot===q.slot)){
      const {action,reason,...extra}=cycle;
      return issue(action,reason,extra);
    }
   }
   delete state.exchangeQuote;
  }
  const urgent=wanted.find(s=>s.request.urgency==='now');
  const page=pageSettlement?.(o,c,d,state,wanted);
  if(page){
    const {action,reason,...extra}=page;
    return action?issue(action,reason,extra):finish(null,reason,extra);
  }
  if(dollSlot>=0&&o.own.shop.slots[dollSlot].price<=o.own.funds)
    return issue({t:'g.buy',slot:dollSlot},'当前现金足够，先买收入玩偶',{incomeDoll:true});
  // A funded item being saved for later can precede a repeat purchase. An
  // attainable native promotion or a first urgent unit still takes priority.
  // Do not commit to a loss of bench space if one approved purchase can
  // instead collapse a pair now. Wait for the actual reward before replanning.
  if(reviewed&&!state.bridge&&!state.accessFunding&&!state.accessSearchPlan&&!state.pageSettlement&&
     !d.holdForStrength&&!d.search.suppressTriples&&!o.own.temp.some(Boolean)&&wanted.length&&
     !d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level)&&o.own.hand.filter(x=>!x).length<=1){
    const choices=visibleTriples(o,c,d).filter(t=>!t.bridge&&t.need===1&&t.heldUids.length>=2&&
      !d.search.investmentBlockedIds?.includes(t.id)&&purchaseAdmission(o,c,d,t.id).allowed&&!cardDemand(d,c,t.id)?.deferMerge);
    // A core promotion fulfils both goals. Only use one liquid single or
    // guaranteed coin for a shortfall; don't split another pair to force it.
    const preference=t=>wanted.find(s=>s.id===t.id)?.request?.priority??0;
    const t=choices.sort((a,b)=>preference(b)-preference(a)).find(t=>{
      if(t.cost<=o.own.funds)return true;
      if(t.cost!==o.own.funds+1||urgent&&urgent.id!==t.id&&urgent.request.acquire!=='repeat')return false;
      return fundingResource(o,c,{...d,keepPairs:true,saleLimit:1,fundingPurpose:'purchase',fundingLimit:0},t.cost,{protectedUids:t.heldUids});
    });
    if(t&&(wanted.some(s=>s.id!==t.id)||t.id===urgent?.id)){
      const pick=t.picks[0];
      if(t.cost>o.own.funds){
        const source={...d,keepPairs:true,saleLimit:1,fundingPurpose:'purchase',fundingLimit:0};
        const action=fundingResource(o,c,source,t.cost,{protectedUids:t.heldUids});
        if(action)return issue(action,'目标本整碰只差一元，先兑零损单张或金币，不拆其他对子',{funding:{required:t.cost,onlyNextAction:true},acquisitionGoal:{t:'g.buy',slot:pick.slot,id:pick.id,required:t.cost}});
      }
      return buy({...o.own.shop.slots[pick.slot],slot:pick.slot},{reason:'备战席紧张，先兑现目标本可见整碰，领奖后重算资金和空位',protect:t.heldUids,allowEconomy:false});
    }
  }
  if(!state.bridge&&(!urgent||urgent.request.acquire==='repeat'&&!urgent.request.causesMerge)){
    const slot=o.own.shop.slots.findIndex((s,i)=>s&&!s.sold&&s.kind==='item'&&s.price<=o.own.funds&&
      d.items?.some(r=>r.id===s.id&&(r.slot==null||r.slot===i)&&r.purchaseForLater&&r.funding==='commitment'&&!r.retain));
    if(slot>=0)return issue({t:'g.buy',slot},'先兑现买得起的储备装备，再追重复副本');
  }
  if(urgent){state.bridge=null;state.accessSearchPlan=null;return buy(urgent,{allowEconomy:false,reason:'玩法标注本轮不可延后的实际需求'});}
  const requiredItem=o.own.shop.slots.flatMap((s,slot)=>{
    const request=s&&!s.sold&&s.kind==='item'&&d.items?.find(r=>r.id===s.id&&r.retain&&r.funding==='commitment');
    return request?[{...s,slot,request}]:[];
  }).sort((a,b)=>a.price-b.price)[0];
  if(requiredItem)return buy(requiredItem,{reason:requiredItem.request.reason,allowEconomy:false});
  // A quoted, immediately usable third copy has priority over speculative rolls.
  // Test the whole price against authorised resources before the first sale.
  const exact=d.items?.find(r=>r.exactThird&&r.funding==='commitment');
  const vendor=exact&&o.own.shop.slots[exact.slot];
  if(vendor&&!vendor.sold&&vendor.id===exact.id&&!state.bridge&&!wanted.some(x=>x.request.currentCore)&&
     (o.own.funds>=vendor.price||fundingResource(o,c,{...d,fundingPurpose:'purchase'},vendor.price)))
   return buy({...vendor,slot:exact.slot,request:exact},{reason:exact.reason,allowEconomy:false});
  const currentCore=wanted.find(s=>s.request.currentCore&&!s.request.deferMerge);
  if(currentCore)return buy(currentCore,{reason:'先拿当前本尚未找齐的核心，再处理下一阶段的对子潜力'});
  // Strategy's concrete purchases precede further searching. Legacy urgency
  // labels rank funding tolerance; they never authorize skipping the request.
  // Deferred merges remain owned by the bridge planner below.
  const committed=wanted.find(s=>s.request.funding==='commitment'&&!s.request.deferMerge);
  if(committed&&!state.bridge)return buy(committed,{allowEconomy:false});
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
    const permitted=permitsRefresh(d);
    const spareProduction=wanted.find(s=>s.request.accessProduction&&o.own.funds-s.price>=fee+continuation?.cardPrice);
    if(continuation?.active&&permitted&&spareProduction)return buy(spareProduction,{allowEconomy:false,reason:'有效生产采购后仍完整保留本轮核心刷新与购牌本金'});
    if(!continuation?.active||!permitted||plan.reveals>=remaining){log.push({event:'finish-access-search',reason:!continuation?.active?'goal-no-longer-missing':!permitted?'strategy-forbids-refresh':'bounded-reveal-window-complete'});state.accessSearchPlan=null;}
    else if(o.own.funds>=fee+continuation.cardPrice){
      if(o.own.shop.frozen)return issue({t:'g.freeze'},'付费访问后先保留核心购牌本金，解除无承诺商店冻结');
      return issue({t:'g.refresh'},'升本已付访问成本：先定向揭示核心商店，不让普通重复户口吃掉购牌本金',{accessSearchReveal:true});
    }else{log.push({event:'finish-access-search',reason:'another-funded-reveal-impossible; return cash to ordinary search/settlement'});state.accessSearchPlan=null;}
  }
  const accessReserve=Math.max(d.repair?.reserve||0,d.search.purchaseReserve||0);
  const early=d.holdForStrength?undefined:earlyThreeDecision(o,c,d,state,fundingResource);
  if(early!==undefined)return early.action?issue(early.action,early.reason,{economic:early.economic,funding:early.funding,purchaseRequest:early.purchaseRequest,completion:early.completion}):finish(null,early.reason);
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.accessFirst&&o.own.funds>=o.own.shop.upgradePrice+accessReserve)return upgrade('当前本没有主key，保留补强及购牌预算后进入启动器卡池',{},accessReserve);

  // Cross-PREP intent survives cash expiry, but is invalidated by real changes.
  let bridge=state.bridge;
  if(bridge){
    const live=bridge.picks.filter(p=>{const s=o.own.shop.slots[p.slot];return s&&!s.sold&&s.id===p.id;});
    const n=(normals.get(bridge.id)||[]).length,need=(c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3)-n;
    const keysStillWanted=bridge.goalTier===(d.search.rewardTier||d.search.tier);
    const investmentStillAllowed=!d.search.investmentBlockedIds?.includes(bridge.id)&&purchaseAdmission(o,c,d,bridge.id).reason!=='completed-copy-target';
    // Stage labels may change during funding. Only a changed actual goal or
    // lost visible opportunity cancels the transaction, not its label alone.
    if(!keysStillWanted||!investmentStillAllowed||bridge.buyTier>(d.search.maxLevel??6)||need<1||live.length<need||!bridge.heldUids.every(uid=>all.some(p=>p.uid===uid))){
      log.push({event:'cancel-bridge',reason:investmentStillAllowed?'goal-completed-changed-or-visible-copies-lost':'strategy-no-longer-values-this-investment'});state.bridge=null;bridge=null;
    }else{bridge={...bridge,heldUids:(normals.get(bridge.id)||[]).map(p=>p.uid),picks:live,cost:live.slice(0,need).reduce((n,p)=>n+o.own.shop.slots[p.slot].price,0)};state.bridge=bridge;}
  }
  const triples=d.search.suppressTriples?[]:visibleTriples(o,c,d).filter(t=>{
    const reason=purchaseAdmission(o,c,d,t.id).reason;
    if(reason==='completed-copy-target'||process.env.STRONGHOLD_YAN550==='1'&&reason==='keep-two-separate-prep-end-copies')return false;
    return !(process.env.STRONGHOLD_OPERATIONS545==='1'&&d.search.investmentBlockedIds?.includes(t.id))&&
      (!d.holdForStrength||!t.bridge)&&(!t.bridge||t.buyTier<=(d.search.maxLevel??6));
  });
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
    const bridgeReserve=d.search.pairSearch ? Math.max(d.repair?.reserve||0,d.economy.reserveCash||0) : 0;
    const cost=o.own.shop.upgradePrice+bridge.cost+bridgeReserve;
    if(o.own.funds>=cost || d.search.allowDeferredBridgePurchase&&o.own.funds>=o.own.shop.upgradePrice)
      return upgrade('升一本兑现有明确目标的碰牌路径',{bridge},bridge.cost+bridgeReserve);
    const holdPairs=d.unitValues?.some(v=>v.holding)&&o.public.round<(o.public.bossRound??14);
    const bridgeFunding=commitmentFundingDemand(o,c,{...d,...(holdPairs?{fundingPurpose:'upgrade',keepPairs:true}:{}),economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...(d.economy.upgradeSaleUids||[])]}},{protectedUids:bridge.heldUids});
    const up=d.economy.upgradeOffer;
    if(up&&d.economy.upgradeSaleUids?.includes(up.uid)&&!bridge.heldUids.includes(up.uid)&&
        d.search.allowDeferredBridgePurchase&&o.own.funds+1===o.own.shop.upgradePrice){
      bridgeFunding.fundingPurpose='upgrade';
      bridgeFunding.saleValues=[...bridgeFunding.saleValues,up];
      bridgeFunding.economy.saleValues=bridgeFunding.saleValues;
    }
    const f=funding(d.search.allowDeferredBridgePurchase?o.own.shop.upgradePrice:cost,'为可见的升本碰牌路径逐次兑现储备',bridge.heldUids,bridgeFunding);if(f)return f;
    const mergeCount=c.config.economy.mergeCountOverrides?.[bridge.id]||c.config.economy.mergeCount||3;
    if((normals.get(bridge.id)||[]).length<mergeCount-1&&bridge.picks[0]?.price<=o.own.funds){
      const p=bridge.picks[0];return buy({...o.own.shop.slots[p.slot],slot:p.slot},{reason:'先买不会触发合成的前置副本；最后一张继续冻结，升本后才碰',allowEconomy:false,protect:bridge.heldUids});
    }
    // Cash will expire before this bridge becomes affordable. A different
    // requested useful copy can be bought without losing the frozen target;
    // do not merge it at the wrong tier or spend future/imagined income.
    const other=wanted.find(s=>s.price<=o.own.funds&&c.chess[s.id].baseId!==bridge.id&&(normals.get(c.chess[s.id].baseId)||[]).length<(c.config.economy.mergeCountOverrides?.[c.chess[s.id].baseId]||c.config.economy.mergeCount||3)-1);
    if(other)return buy(other,{reason:'冻结碰牌仍保留；升本本轮不可负担，先兑现另一张明确需要且不会合成的牌',allowEconomy:false,protect:bridge.heldUids});
    return preserveExpiringCash(finish(null,'跨回合保留碰牌，等待原生收入；不累加会清空的现金',{bridge}),bridge.id);
  }
  // Route-declared access deadline: handle an already visible useful triple
  // above, then enter the real key pool before buying more transition singles.
  // Sell only for the actual upgrade; otherwise bank expiring cash and retry
  // next round. No blind low-tier rolls or imaginary future purchase funding.
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.priorityAccess&&d.search.allowUpgrade&&d.search.tier>o.own.shop.level){
    const cost=o.own.shop.upgradePrice+accessReserve;
    if(o.own.funds>=cost)return upgrade(d.search.priorityAccess.reason,{priorityAccess:d.search.priorityAccess},accessReserve);
    const fa=fundingResource(o,c,commitmentFundingDemand(o,c,d),cost);if(fa)return commitUpgradeFunding(fa,cost,'核心搜索已到退出期限，仅筹本次升本所需资金');
    // A failed upgrade should not settle the shop before a required current-tier
    // reveal. Let the normal purchase, freeze and refresh checks below arbitrate.
    // No roll funding or unwinding an active freeze for this fallback.
    const owedReveal=Number(process.env.SP_REV560)>=10&&o.own.shop.level>1&&!o.own.shop.frozen&&
      d.refreshControl===1&&permitsRefresh(d)&&d.search.phase!=='done'&&!state.settling&&
      o.own.funds>0&&o.own.funds>=o.own.shop.refreshPrice+(d.repair?.reserve||0);
    if(!owedReveal)return preserveExpiringCash(finish(null,'本轮升本不可负担，储备资金；下轮优先进入核心卡池',{priorityAccess:d.search.priorityAccess}));
  }
  const now=wanted.find(s=>!s.request.deferMerge);
  if(now&&!(d.search.preferUpgradeOverReserve&&now.request.acquire==='pair'&&o.own.funds>=o.own.shop.upgradePrice))return buy(now);
  const neededItems=o.own.shop.slots.flatMap((s,slot)=>{const r=(d.items||[]).find(r=>r.id===s?.id);return s&&!s.sold&&s.kind==='item'&&r?[{...s,slot,request:r}]:[];}).sort((a,b)=>b.request.priority-a.request.priority||a.price-b.price);
  const item=neededItems.find(s=>s.price<=o.own.funds-(d.repair?.reserve||0));
  if(item)return buy(item,{reason:'玩法装备需求：'+item.request.reason,allowEconomy:false});
  // Only a real nomination may retain the page. Never freeze a tool on
  // the last playable round, or sacrifice units to finance a speculative copy.
  if(Number(process.env.SP_REV560)>=20&&o.public.round<(o.public.hiddenRound??15)&&!state.bridge){
    const tool=neededItems.find(s=>s.request.funding==='commitment'&&s.price>o.own.funds&&
      /拟态物质|博士投影/.test(c.items[s.id]?.name)&&!all.some(p=>p.id===s.id||p.items?.some(x=>x.id===s.id)));
    // A named purchase may use two authorised bench reserves. Check the entire
    // price before selling one, then request a fresh contract after the native sale.
    if(reviewed&&tool&&tool.price-o.own.funds<=2&&!o.own.temp.some(Boolean)){
      const target=d.equipment?.assignments?.find(q=>q.itemId===tool.id)?.targetUid;
      const spare=new Set(o.own.hand.filter(p=>p?.kind==='chess'&&!p.items?.length&&p.uid!==target&&
        (normals.get(c.chess[p.id]?.baseId)?.length??0)<2).map(p=>p.uid));
      const allowed=(d.economy.disposableUids??[]).filter(uid=>spare.has(uid)&&
        d.saleValues?.some(v=>v.uid===uid&&v.canSell!==false&&!v.counterReserveLoss));
      const quote={...d,keepPairs:true,saleLimit:2,fundingPurpose:'purchase',
        fundingLimit:d.search.goalUrgency??5,economy:{...d.economy,disposableUids:allowed}};
      const f=funding(tool.price,'已点名升级装备，先核对全额，再逐次兑现闲置备战牌',target?[target]:[],quote);
      if(f?.action)return {...f,acquisitionGoal:{t:'g.buy',slot:tool.slot,id:tool.id,required:tool.price}};
    }
    // A normal projection only procs on the *next* prep. Freezing it on the
    // penultimate turn makes the purchase worthless. Try a small, funded buy
    // against the existing authorised reserves, otherwise release the page.
    if(tool&&(reviewed||process.env.SP_BOSS589==='1')&&o.public.round+1===(o.public.hiddenRound??15)&&
       tool.request.purpose==='terminal-promotion'&&!c.items[tool.id].isGolden){
     const assignment=d.equipment?.assignments?.find(q=>q.itemId===tool.id&&q.targetUid);
     if(assignment&&tool.price-o.own.funds<=2){
      const quote={...d,keepPairs:true,saleLimit:2,fundingPurpose:'purchase',fundingLimit:0};
      const f=funding(tool.price,'普通投影须本轮装上才能生效，只兑闲置储备',[assignment.targetUid],quote);
      if(f)return {...f,acquisitionGoal:{t:'g.buy',slot:tool.slot,id:tool.id,required:tool.price}};
     }
    }else if(tool)return freeze('已点名的稀有升级装备本轮资金不足，冻结留待下轮',{retainedSlot:tool.slot});
  }
  const retainItem=neededItems.find(s=>s.request.retain);
  if(retainItem)return buy(retainItem,{reason:'保留当前关键装备，按实际缺口筹资或冻结',allowEconomy:false});
  // Completed side conversion: funds on hand alone are not the purchase budget.
  if(reviewed&&o.public.round===(o.public.hiddenRound??15)&&!state.bridge){
    const material=neededItems.find(q=>q.request.purpose==='side-conversion'&&q.price>o.own.funds);
    if(material){
      const plan={...d,fundingPurpose:'purchase',keepPairs:!d.closeout,saleLimit:2,fundingLimit:0};
      const f=funding(material.price,'已核实转职承接者，按材料实际差价筹资',[],plan);
      if(f)return {...f,acquisitionGoal:{t:'g.buy',slot:material.slot,id:material.id,required:material.price}};
    }
  }
  const cycle=cycleBeforeRoll?.(o,c,d,state);
  if(cycle){
    const {action,reason,...details}=cycle;
    return issue(action,reason,details);
  }
  const production=productionTransaction(o,c,d,state);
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
  // A visible commitment at tier one has already been handled above. While
  // saving for tier two, optional fallback offers do not authorize blind rolls.
  const savingForTwo=o.own.shop.level===1&&d.search.tier===2&&!d.holdForStrength&&d.refreshControl!==1;
  const refreshAllowed=!savingForTwo&&permitsRefresh(d)&&!state.settling&&d.search.phase!=='done';
  const directAccess=!!d.search.currentAccess;
  const rewardAccess=(!d.stageId?.startsWith('kazimierz:')||(d.search.rewardTier||d.search.tier)>=5)&&(d.search.rewardTier||d.search.tier)===rewardTier(c,o.own.shop.level)&&(d.search.bridgeIds||[]).some(id=>remaining(o,id)!==0&&(normals.get(id)||[]).length>0);
  const fallbackAccess=!!d.search.fallbackAccess;
  const accessible=directAccess||rewardAccess||d.search.pairSearch||fallbackAccess||d.refreshControl===1;
  const obtainable=d.search.phase!=='done';
  // Explicit "must refresh" can value the refresh event itself (a strategy
  // may grant a card), so it need not reserve a hypothetical shop purchase.
  // Still pay the real fee and honour an explicit current repair reserve.
  // Ordinary optional searching retains the stronger purchase-capacity gate.
  if(d.refreshControl===1&&refreshAllowed&&!(d.search.pairSearch!==undefined&&d.search.allowUpgrade&&o.own.funds>=o.own.shop.upgradePrice+accessReserve)&&o.own.funds-o.own.shop.refreshPrice>=repairReserve){
    if(o.own.shop.frozen)return issue({t:'g.freeze'},'策略要求继续刷新：当前购买目标已处理，解除冻结');
    return economize(issue({t:'g.refresh'},'执行策略的必须刷新指令；仍保留购牌资金和实际容量'));
  }
  if(!d.holdForStrength&&o.own.shop.level<(d.search.maxLevel??6)&&d.search.tier>o.own.shop.level&&d.search.allowUpgrade&&obtainable){
    const cost=o.own.shop.upgradePrice;
    // An already funded first upgrade needs no liquidation for an unseen future card.
    const reserve=savingForTwo&&d.stageId==='kazimierz:gravel-indom'&&o.own.funds>=cost?0:Math.max(repairReserve,d.search.purchaseReserve||0);
    // No flat reward for tier: the route must request a genuine access path.
    if(o.own.funds>=cost+reserve)return upgrade('当前阶段 key 需要更高商店等级，保留已声明购牌资金',{},reserve);
    const fa=fundingResource(o,c,d,cost+reserve);if(fa)return commitUpgradeFunding(fa,cost+reserve,'为明确的升本找 key 路径兑现储备，并保留购牌资金');
    if(d.economy.upgradeSaleUids?.length){
      const upgradeDemand={...d,economy:{...d.economy,disposableUids:[...d.economy.disposableUids,...d.economy.upgradeSaleUids]}};
      const action=fundingResource(o,c,upgradeDemand,cost+reserve);
      if(action)return commitUpgradeFunding(action,cost+reserve,'保留可用阵容结构，仅兑现完成本次升本所需的已替换角色');
    }
  }
  if(savingForTwo)return preserveExpiringCash(finish(null,'目标二本，先把会清空的现金存到下轮'));
  if(refreshAllowed&&accessible&&canSpendForSearch(o.own.shop.refreshPrice)){
    if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前无需要保留的牌，解除冻结后继续定向找当前 key');
    return economize(issue({t:'g.refresh'},!directAccess&&!rewardAccess&&fallbackAccess?'当前本不能直接取得目标奖励，刷新寻找本层可取得的备选牌':d.search.pairPipeline?'维持有效对子循环，刷新找可见碰与本家生产者':'继续找当前 key；不为无关对子分流预算'));
  }
  if(refreshAllowed&&accessible&&o.own.funds<o.own.shop.refreshPrice){
    // Check that a plausible subsequent purchase remains fundable, but redeem
    // only the refresh fee now. Existing cash may still be spent on a final
    // reveal-and-freeze; this gate prevents prematurely liquidating the last bank.
    const searchFunding=process.env.STRONGHOLD_OPS558==='1'?
      {...(directAccess?coreFundingDemand:d),fundingPurpose:'refresh'}:directAccess?coreFundingDemand:d;
    const lowTierSearch=o.own.shop.level<=3&&d.search.tier===o.own.shop.level;
    const afterQuote=d.closeout?(d.closeout.rescue?4:d.closeout.spendProducer?0:1):Math.max(d.search.minUsefulPurchasePrice||0,lowTierSearch||process.env.STRONGHOLD_NEEDS558==='1'?3:0);
    // The revealed buy can redeem a bank that cannot pay for a blind roll.
    const followupFunding=process.env.STRONGHOLD_NEEDS558==='1'&&o.own.bandId==='band_duyaoy'?
      {...searchFunding,fundingPurpose:'purchase'}:searchFunding;
    const canStillBuy=afterQuote===0||fundingResource(o,c,followupFunding,o.own.shop.refreshPrice+afterQuote);
    // The band's extra reveals are exhausted. Do not liquidate a unit
    // solely for another regular roll while building the Yan portfolio.
    const normalRoll=Number(process.env.SP_REV560)>=20&&o.own.bandId==='band_duyaoy'&&
      state.refreshes>=2&&o.public.round<(o.public.bossRound??14);
    if(canStillBuy){
      const f=funding(o.own.shop.refreshPrice,d.closeout?.rescue?'主战前缺终端，保留四元购牌能力后兑现闲置库存':d.closeout?'末轮按已确认名单逐次兑现，刷新后复查关键牌与装备':'只筹刷新费，揭示新商店后再决定是否卖人买牌',[],searchFunding);
      // Once production is running, don't liquidate more of the bench for an
      // unknown page if even the cheapest useful follow-up is no longer funded.
      const preserveBench=process.env.STRONGHOLD_OPS556==='1'&&o.own.shop.level>=5&&
       o.public.round<(o.public.bossRound??14)&&f?.action?.t==='g.sell'&&
       !fundingResource(o,c,followupFunding,o.own.shop.refreshPrice+Math.max(3,afterQuote));
      if(f&&!preserveBench&&!(normalRoll&&f.action?.t==='g.sell'))return {...f,refreshFunding:true};
    }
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
     o.own.funds-o.own.shop.refreshPrice>=residualReserve&&permitsRefresh(d))
    return issue({t:'g.refresh'},'理财已无可执行方案：仅花会过期余钱付费看一店，不消耗储备免费刷新、不出售角色',{residualCashRefresh:true});
  if(o.own.shop.frozen)return issue({t:'g.freeze'},'当前没有保留目标，恢复回合间自动刷新');
  return finish(null,'本轮共享运营完成',{unmetSearch:{...d.search},unmetRepair:!!d.repair});
}

function recordSharedResult(decision,result) {
  const state=structuredClone(decision.state);
  if(!result?.ok||result.uncertainCommit)return state;
  if(decision.exchangeQuote&&decision.action?.t==='g.sell'){
    state.exchangeQuote=decision.exchangeQuote;
  }else if(!['g.move','g.equip'].includes(decision.action?.t))delete state.exchangeQuote;
  if(decision.pageOrder){
    state.pageSettlement={...decision.pageOrder};
    if(decision.action.t==='g.freeze')state.pageSettlement.frozen=true;
    const paid=decision.settledPageRow;
    if(paid&&decision.action.t==='g.buy'&&paid.slot===decision.action.slot)
      state.pageSettlement.rows=state.pageSettlement.rows.filter(r=>r.id!==paid.id||
       (r.kind==='item'?r.offset!==paid.offset:r.slot!==paid.slot));
  }
  if(decision.action?.t==='g.freeze'&&!decision.pageOrder&&state.pageSettlement)delete state.pageSettlement;
  if(decision.action?.t==='g.refresh'||decision.action?.t==='g.reward'||decision.action?.t==='g.choice')delete state.pageSettlement;
  if(decision.dollAfterFunding)state.dollAfterFunding=decision.dollAfterFunding;
  else if(state.dollAfterFunding&&['g.buy','g.refresh','g.levelUp'].includes(decision.action?.t))delete state.dollAfterFunding;
  if(decision.action?.t==='g.refresh')state.refreshes=(state.refreshes||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='transition')state.transitionBuys=(state.transitionBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.purchaseRequest?.purpose==='counter')state.counterBuys=(state.counterBuys||0)+1;
  if(decision.action?.t==='g.buy'&&decision.economic?.savings)state.bankedRound=state.round;
  if(decision.action?.t==='g.buy'&&decision.economic?.pineBank)
    state.pineBank={round:state.round,id:decision.economic.id};
  if(decision.action?.t==='g.sell'&&decision.completion==='redeem-bank')delete state.pineBank;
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



function planWithIncomeDolls(o,c,d,memory={}){
  if(incomeDollPolicy.allowedShop){
    o=incomeDollPolicy.allowedShop(o,c);
    if(o.public.round>9)d={...d,items:(d.items??[]).filter(q=>!incomeDollPolicy.isDoll(c,q))};
  }
  if(o.public.phase!=='PREP'||!o.own.alive||o.own.ready||o.own.personalChoice||o.own.shop.rewardOffer||memory.trade)
    return sharedDecision(o,c,d,memory);
  if(d.stageId?.startsWith('kazimierz:')){
    const slots=o.own.shop.slots;
    // A doll on its own never creates a freeze or funding obligation.
    const eligible=slots.findIndex(s=>s&&!s.sold&&s.kind==='item'&&incomeDollPolicy.isDoll(c,s)&&
      s.price<=o.own.funds&&(s.price<3||o.public.round<=9));
    const clean={...d,items:(d.items??[]).filter(q=>!incomeDollPolicy.isDoll(c,q))};
    const ordinary=sharedDecision(o,c,clean,memory);
    const closing=incomeDollPolicy.closingPurchase?.(o,c,clean,ordinary);
    if(closing)return closing;
    if(ordinary.refreshFunding){
      const slot=slots.findIndex(s=>s&&!s.sold&&s.price===1&&s.kind==='item'&&incomeDollPolicy.isDoll(c,s));
      if(slot>=0)return {...ordinary,dollAfterFunding:{round:o.public.round,tier:o.own.shop.level,slot,id:slots[slot].id}};
    }
    if(eligible<0)return ordinary;
    const held=memory.dollAfterFunding;
    if(slots[eligible].price===1&&held?.round===o.public.round&&held.tier===o.own.shop.level&&
       held.slot===eligible&&held.id===slots[eligible].id&&o.own.funds<=o.own.shop.refreshPrice)return ordinary;
    if(slots[eligible].price<3&&(ordinary.action&&!['g.refresh'].includes(ordinary.action.t)||
      ordinary.acquisitionGoal||ordinary.retainedSlots?.length||ordinary.state.bridge||pendingStrategicOffers(o,c,clean).length))return ordinary;
    return sharedDecision(o,c,clean,memory,eligible);
  }
  let slot=incomeDollPolicy.findSlot(o,c);
  if(incomeDollPolicy.allowedShop&&o.public.round===9&&slot>=0&&o.own.shop.slots[slot].price>o.own.funds)slot=-1;
  const decision=sharedDecision(o,c,d,memory,slot);
  if(decision.pageOrder)return decision;
  if(slot<0||o.own.shop.slots[slot].price<=o.own.funds)return decision;
  return incomeDollPolicy.shortfall(o,c,d,decision);
}
return {sharedDecision:incomeDollPolicy?planWithIncomeDolls:sharedDecision,recordSharedResult};
}
