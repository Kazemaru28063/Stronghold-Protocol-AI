import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

// Future gold and refresh entitlements are not current spendable cash.
export function economicDetour(o,c,d,next,{economyCycles:cycles=0}={}) {
  if (nextPurchasePromotes(o) || cycles >= 4 || d.economy?.allow === false || o.own.shop.rewardOffer) return null;
  if (next && !['g.buy','g.refresh','g.levelUp'].includes(next.t)) return null;
  const groups=normalGroups(o,c), contested=new Set(d.economy?.holdBlockedIds||[]);
  const cost=!next?0:next.t==='g.buy'?o.own.shop.slots[next.slot]?.price:next.t==='g.levelUp'?o.own.shop.upgradePrice:o.own.shop.refreshPrice;
  if (!Number.isFinite(cost)) return null;
  const choices=[];
  for (const [slot,s] of o.own.shop.slots.entries()) {
    const r=c.chess[s?.id], f=r&&chessFinance(s.id,c);
    if (!s || s.sold || s.kind!=='chess' || !r || r.isGolden || next?.t==='g.buy'&&slot===next.slot || !f) continue;
    if (!checkAction(o,{t:'g.buy',slot},c).plausible) continue;
    const count=(groups.get(r.baseId)||[]).length, mergeN=c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3;
    // Immediate resale must return the NEW copy, not accidentally merge an owned pair.
    if (count+1>=mergeN || f.randomOnGain || f.specialOnSell || f.gainItems.length) continue;
    const free=f.freeOnGain+f.freeOnSell, replaceFee=next?.t==='g.refresh'&&!o.own.shop.freeRefreshes&&free>0?cost:0;
    const delta=f.sale-s.price, future=d.economy?.allowDeferredReturn&&o.public.round<(o.public.bossRound||14)?f.nextOnSell:0;
    const liquidAfter=o.own.funds+delta-(cost-replaceFee);
    // Liquidity is useful throughout a search, not only for the next roll.
    // A delayed-income conversion is banking, never a zero-cost search detour.
    const settling=!next,exactSpend=next&&next.t!=='g.refresh'&&liquidAfter===0;
    if(f.nextOnSell>0&&!settling&&!exactSpend)continue;
    // A sell-trigger refresh voucher is only worth buying if we will use it
    // now, or deliberately bank expiring money after search/access has ended.
    if(free>0&&delta<0&&!settling&&!replaceFee&&!exactSpend)continue;
    if (liquidAfter<0 || delta+replaceFee+future<0 || liquidAfter<(d.economy?.reserveCash||0)) continue;
    const quote=d.search.minUsefulPurchasePrice||0;
    if(next?.t==='g.refresh'&&delta<0&&o.own.funds-cost>=quote&&liquidAfter<quote)continue;
    // A deferred benefit is accepted only when the route permits banking.
    if (delta+replaceFee<0&&!d.economy?.allowDeferredReturn) continue;
    // After the starter milestone, a lossless bank is also a cheap future
    // pair. Keep it while searching for a bridge, provided this refresh stays
    // affordable. An immediately returned economy card still bypasses contention.
    const bridgeBank=d.economy?.reservePolicy?.retainEconomicPairs&&d.search?.phase==='build-bridge';
    const gainVoucherHold=process.env.STRONGHOLD_OPS552==='1'&&d.economy?.allowHolding!==false&&f.freeOnGain>0&&f.freeOnSell===0&&o.own.hand.filter(p=>!p).length>=2&&o.own.funds-s.price>=cost-replaceFee;
    // Buying a refresh voucher can also leave an ordinary body for a
    // future pair. Don't assume that selling this new body is mandatory.
    const keepVoucher=process.env.STRONGHOLD_NEEDS558==='1'&&free>0&&f.nextOnSell===0&&
     o.public.round<(o.public.bossRound??14)&&d.economy?.allowHolding!==false&&
     (count>0||o.own.hand.filter(x=>!x).length>=2)&&
     o.own.funds-s.price>=cost-(f.freeOnGain?replaceFee:0)+(d.economy?.reserveCash||0);
    const hold=keepVoucher||gainVoucherHold||f.nextOnSell===0&&(delta>=0&&!contested.has(r.baseId)||free>0&&settling&&o.own.funds-s.price>=cost)&&d.economy?.allowHolding!==false&&(next?.t!=='g.refresh'||bridgeBank||process.env.STRONGHOLD_OPERATIONS545==='1'&&replaceFee>0&&f.freeOnGain>0&&o.own.hand.filter(p=>!p).length>=2);
    // A profitable buy/sell cycle is still a sale. If strategy values this
    // identity, do not initiate a transaction whose second half would require
    // selling the newly protected copy. Holding it remains a legal bank choice.
    if(!hold&&(d.cardValues?.[r.baseId]?.useValue>0||d.cardValues?.[r.baseId]?.retain||d.cards.some(x=>x.id===r.baseId)))continue;
    if (!hold && delta===0 && !free && !future) continue;
    if (hold && o.own.funds-s.price<cost-replaceFee) continue;
    if(process.env.STRONGHOLD_NEEDS558==='1'&&!hold&&free>0&&next?.t==='g.refresh'&&
       (f.freeOnGain||count>0||o.own.hand.filter(x=>!x).length>=2))continue;
    if (hold && next?.t==='g.buy' && o.own.hand.filter(p=>!p).length<2) continue;
    choices.push({slot,id:s.id,baseId:r.baseId,mode:hold?'hold':'return-immediately',
      value:delta+replaceFee+future,knownReturn:{sale:f.sale,free,nextIncome:f.nextOnSell},
      originalUids:assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r.baseId).map(p=>p.uid),
      reason:hold?'结算余钱或保留无损经济身体；不挤占当前找牌本金':future?'当前找牌结束或已知支出恰好花完钱：立即返售，将差额留给下一轮':'本次确实需要刷新券或结算余钱：返售新买副本，不预支未来金币'});
  }
  return choices.sort((a,b)=>b.value-a.value||a.slot-b.slot)[0]||null;
}

// One public, exact liquidity quote for ALL economic services, including
// random-item worst-case checks. A service may not assume funds from a unit
// that the final executor is forbidden (or unwilling at this urgency) to sell.
export function authorizedLiquidity(o,c,d,{protectedUids=[]}={}) {
  const all=assets(o),target=all.find(p=>p.kind==='chess'&&(p.items||[]).length<2);
  const protectedSet=new Set([...protectedUids,...(d.protectedUids||[]),...(d.economy?.protectedStructureUids||[])]),allowed=new Set(d.economy?.disposableUids||[]);
  const finalCash=new Set((d.saleValues||[]).filter(v=>v.finalCash).map(v=>v.uid));
  for(const ps of normalGroups(o,c).values())if(ps.length>=2)ps.filter(p=>!finalCash.has(p.uid)&&(d.keepPairs||!d.economy?.releasePairUids?.includes(p.uid))).forEach(p=>protectedSet.add(p.uid));
  const coins=target?all.filter(p=>p.kind==='item'&&!protectedSet.has(p.uid)&&itemFinance(p.id,c)?.kind==='cash'&&itemFinance(p.id,c).min>0&&checkAction(o,{t:'g.equip',itemUid:p.uid,targetUid:target.uid},c).plausible):[];
  if(d.fundingPurpose!=='purchase'&&d.fundingPurpose!=='upgrade')for(const uid of d.economy.pairKeepUids||[])if(!finalCash.has(uid))protectedSet.add(uid);
  const values=new Map((d.saleValues||[]).map(x=>[x.uid,x])),limit=d.fundingLimit??d.search.goalUrgency??5;
  let loss=0;const sales=[];
  for(const p of all.filter(p=>p.kind==='chess'&&allowed.has(p.uid)&&!protectedSet.has(p.uid)&&(!p.items?.length||values.get(p.uid)?.recoverEquipment&&(d.fundingPurpose==='purchase'||d.closeout&&!d.closeout.rescue&&values.get(p.uid)?.finalCash))&&values.has(p.uid)&&values.get(p.uid).canSell!==false&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible).sort((a,b)=>values.get(a.uid).order-values.get(b.uid).order)){
   if(process.env.STRONGHOLD_NEEDS558==='1'&&d.fundingPurpose==='refresh'&&!finalCash.has(p.uid)){
    if(values.get(p.uid)?.holding&&(values.get(p.uid).holding!=='flex'||
       all.some(q=>q.uid!==p.uid&&q.kind==='chess'&&q.id===p.id)))continue;
    const asset=chessFinance(p.id,c),v=d.cardValues?.[c.chess[p.id].baseId];
    if(values.get(p.uid)?.fieldFiller||values.get(p.uid)?.reserveForPair||values.get(p.uid)?.temporaryStacker||asset?.freeOnGain||asset?.freeOnSell||asset?.nextOnSell||v?.pairBasis||v?.production)continue;
    // A sale to reveal an unknown page is not a sale for a known purchase.
    // Keep both ordinary copies even when the late pair heuristic retired them.
    if(o.own.bandId==='band_duyaoy'&&(v?.homeMember||v?.constructionDemand||v?.retain||v?.finalMember||
       v?.useValue>0||values.get(p.uid)?.selected||p.zone!=='hand'||
       all.some(q=>q.uid!==p.uid&&q.kind==='chess'&&q.id===p.id)))continue;
   }
    if(d.saleLimit!=null&&sales.length>=d.saleLimit)break;
    const cost=values.get(p.uid).loss,sale=chessFinance(p.id,c)?.sale||0;
   // Suggested order is not a compulsory liquidation prefix. A later,
   // cheaper authorized body remains available when this one is too useful.
   if(loss+cost>limit)continue;
   if(sale>0){loss+=cost;sales.push({p,sale,value:values.get(p.uid)});}
  }
  return{target,coins,sales,loss,limit,capacity:o.own.funds+coins.reduce((n,p)=>n+itemFinance(p.id,c).min,0)+sales.reduce((n,x)=>n+x.sale,0)};
}
export function fundingSale(o,c,d,required,options={}) {
 if(o.own.funds>=required)return null;
 const q=authorizedLiquidity(o,c,d,options);
 return o.own.funds+q.sales.reduce((n,x)=>n+x.sale,0)>=required?q.sales[0]?.p||null:null;
}
import {openSavings} from '../operations-common/bench-coins.mjs';
export function fundingResource(o,c,d,required,options={}) {
  if(o.own.funds>=required)return null;
  const {target,coins,sales,capacity}=authorizedLiquidity(o,c,d,options);
  const savings=openSavings(o,c);
  if(savings)return savings.action;
  if(capacity<required)return null;
  if(target){const deficit=required-o.own.funds,coin=coins.filter(p=>itemFinance(p.id,c).min>0).sort((a,b)=>{const av=itemFinance(a.id,c).min,bv=itemFinance(b.id,c).min;return Math.max(0,av-deficit)-Math.max(0,bv-deficit)||bv-av;})[0];
    if(coin){const action={t:'g.equip',itemUid:coin.uid,targetUid:target.uid};if(checkAction(o,action,c).plausible)return action;}}
  const p=sales[0]?.p;return p?{t:'g.sell',uid:p.uid}:null;
}

// Pair protection serves acquisition; it must not veto a concrete key or
// committed access expense after the route already marked a BENCH copy
// disposable. Keep the current bridge, roster structure and useful buffer.
// The caller must still run fundingResource's whole-expense feasibility check.
export function commitmentFundingDemand(o,c,d,{protectedUids=[]}={}){
 if(d.fundingPurpose==='upgrade'&&d.unitValues?.some(v=>v.holding)&&o.public.round<(o.public.bossRound??14)){
  const pairs=new Set([...normalGroups(o,c).values()].filter(xs=>xs.length>=2).flatMap(xs=>xs.map(p=>p.uid)));
  return {...d,economy:{...d.economy,releasePairUids:(d.economy.releasePairUids??[]).filter(u=>!pairs.has(u))}};
 }
 const all=assets(o),groups=normalGroups(o,c),allowed=new Set(d.economy.disposableUids||[]);
 const protectedSet=new Set([...(d.economy.protectedStructureUids||[]),...protectedUids]);
  const targets=new Set([...Object.entries(d.cardValues||{}).filter(([,v])=>v.retain).map(([id])=>id),...(d.search.growthIds||[])]);
 const useful=new Set((d.search.bridgeIds||[]).filter(id=>c.chess[id]?.tier<=o.own.shop.level&&(groups.get(id)||[]).length>=2));
 const minimum=d.search.pairPipeline?.desiredPairs??2,released=[...(d.economy.releasePairUids||[])];
 const quality=new Map((d.economy.pairQuality||[]).map(x=>[x.id,x.qualityScore??x.completionChance??1]));
 const retired=new Set((d.economy.pairQuality||[]).filter(x=>x.retirePair).map(x=>x.id));
 const candidates=all.filter(p=>p.kind==='chess'&&p.zone!=='board'&&allowed.has(p.uid)&&!protectedSet.has(p.uid)&&!p.items?.length&&!targets.has(c.chess[p.id]?.baseId)&&(groups.get(c.chess[p.id]?.baseId)||[]).length>=2)
  .sort((a,b)=>(quality.get(c.chess[a.id].baseId)??1)-(quality.get(c.chess[b.id].baseId)??1)||a.uid-b.uid);
 for(const p of candidates){const id=c.chess[p.id].baseId;const credit=[...useful].reduce((n,x)=>n+Math.min(1,(quality.get(x)??.35)/.35),0);if(!retired.has(id)&&useful.has(id)&&credit<=minimum)continue;released.push(p.uid);useful.delete(id);}
 return {...d,economy:{...d.economy,releasePairUids:[...new Set(released)]}};
}


// A speculative pair is an economic option, not permission to sacrifice a
// more important unique counter. Only a visible, strategy-approved purchase
// may compare these alternatives; refresh/access speculation keeps old rules.
export function counterPreservingPurchaseFunding(o,c,d,required,{protectedUids=[]}={}){
 if(d.fundingPurpose!=='purchase'||o.own.funds>=required)return d;
 const before=authorizedLiquidity(o,c,d,{protectedUids});
 if(before.capacity<required)return d;
 const counters=before.sales.filter(x=>(x.value.counterReserveLoss||0)>0);
 if(!counters.length)return d;
 const safeCapacity=o.own.funds+before.coins.reduce((n,p)=>n+itemFinance(p.id,c).min,0)+before.sales.filter(x=>!(x.value.counterReserveLoss>0)).reduce((n,x)=>n+x.sale,0);
 if(safeCapacity>=required)return d;
 const all=assets(o),groups=normalGroups(o,c),allowed=new Set(d.economy.disposableUids||[]),protectedSet=new Set([...protectedUids,...(d.economy.protectedStructureUids||[])]);
 const values=new Map((d.saleValues||[]).map(x=>[x.uid,x])),quality=new Map((d.economy.pairQuality||[]).map(x=>[x.id,x]));
 const limit=Math.min(...counters.map(x=>x.value.loss)),released=[...(d.economy.releasePairUids||[])],alternatives=[];
 for(const p of all){
  const id=c.chess[p.id]?.baseId,v=values.get(p.uid),q=quality.get(id);
  if(p.kind!=='chess'||p.zone==='board'||!allowed.has(p.uid)||protectedSet.has(p.uid)||p.items?.length||!v||v.selected||v.counterReserveLoss>0||(groups.get(id)||[]).length<2)continue;
  // Preserve a known completion, even if another unrelated slot is wanted.
  if(q?.visibleCompletion||o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===id))continue;
  // Same ordinal strategic loss, plus a conservative option buffer. This is
  // not a coin valuation or a new fabricated probability model.
  const optionBuffer=1+Math.max(0,q?.qualityScore||0)+Math.max(0,q?.protectionValue||0);
  if(v.loss+optionBuffer>=limit)continue;
  alternatives.push({p,value:v.loss+optionBuffer});
 }
 for(const {p} of alternatives.sort((a,b)=>a.value-b.value||a.p.uid-b.p.uid)){
  released.push(p.uid);
  const q={...d,economy:{...d.economy,releasePairUids:[...new Set(released)]}};
  const liquidity=authorizedLiquidity(o,c,q,{protectedUids});
  const safe=o.own.funds+liquidity.coins.reduce((n,x)=>n+itemFinance(x.id,c).min,0)+liquidity.sales.filter(x=>!(x.value.counterReserveLoss>0)).reduce((n,x)=>n+x.sale,0);
  if(safe>=required)return {...q,economy:{...q.economy,pairReleaseReason:'visible-purchase: lower-loss authorized bench pair instead of unique counter'}};
 }
 return d;
}

