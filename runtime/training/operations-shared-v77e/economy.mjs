import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

// Future gold and refresh entitlements are not current spendable cash.
export function economicDetour(o,c,d,next,{economyCycles:cycles=0}={}) {
  if (cycles >= 4 || d.economy?.allow === false || o.own.shop.rewardOffer) return null;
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
    if (liquidAfter<0 || delta+replaceFee+future<0 || liquidAfter<(d.economy?.reserveCash||0)) continue;
    const quote=d.search.minUsefulPurchasePrice||0;
    if(next?.t==='g.refresh'&&delta<0&&o.own.funds-cost>=quote&&liquidAfter<quote)continue;
    // A deferred benefit is accepted only when the route permits banking.
    if (delta+replaceFee<0&&!d.economy?.allowDeferredReturn) continue;
    // After the starter milestone, a lossless bank is also a cheap future
    // pair. Keep it while searching for a bridge, provided this refresh stays
    // affordable. An immediately returned economy card still bypasses contention.
    const bridgeBank=d.economy?.kaz&&d.search?.phase==='build-bridge';
    const hold=(delta>=0&&!contested.has(r.baseId)||free>0&&o.own.funds-s.price>=cost+(next?.t==='g.refresh'?quote:0))&&d.economy?.allowHolding!==false&&(next?.t!=='g.refresh'||bridgeBank||free>0);
    if (!hold && delta===0 && !free && !future) continue;
    if (hold && o.own.funds-s.price<cost) continue;
    if (hold && next?.t==='g.buy' && o.own.hand.filter(p=>!p).length<2) continue;
    choices.push({slot,id:s.id,baseId:r.baseId,mode:hold?'hold':'return-immediately',
      value:delta+replaceFee+future,knownReturn:{sale:f.sale,free,nextIncome:f.nextOnSell},
      originalUids:assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r.baseId).map(p=>p.uid),
      reason:hold?'不亏的经济储备；不挤占当前需要的购买资金':'先买卖返池；不按长期占用队友牌惩罚，未来收入不计作当前金币'});
  }
  return choices.sort((a,b)=>b.value-a.value||a.slot-b.slot)[0]||null;
}

export function fundingSale(o,c,d,required,{protectedUids=[]}={}) {
  if (o.own.funds>=required) return null;
  const allowed=new Set(d.economy?.disposableUids||[]), protectedSet=new Set([...protectedUids,...(d.economy?.protectedStructureUids||[])]);
  for (const ps of normalGroups(o,c).values()) if(ps.length>=2) ps.filter(p=>!d.economy?.releasePairUids?.includes(p.uid)).forEach(p=>protectedSet.add(p.uid));
  const candidates=assets(o).filter(p=>p.kind==='chess'&&allowed.has(p.uid)&&!protectedSet.has(p.uid)&&!p.items?.length)
    .filter(p=>checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)
    .map(p=>({p,sale:chessFinance(p.id,c)?.sale||0})).filter(x=>x.sale>0).sort((a,b)=>Number(d.economy?.exhaustedMergeUids?.includes(b.p.uid))-Number(d.economy?.exhaustedMergeUids?.includes(a.p.uid))||a.sale-b.sale);
  // Funding feasibility considers the reserves; execution redeems only ONE at a time.
  if (o.own.funds+candidates.reduce((n,x)=>n+x.sale,0)<required) return null;
  return candidates[0]?.p||null;
}

export function fundingResource(o,c,d,required,options={}) {
  if(o.own.funds>=required)return null;
  const all=assets(o),target=all.find(p=>p.kind==='chess'&&(p.items||[]).length<2);
  const protectedSet=new Set([...(options.protectedUids||[]),...(d.economy?.protectedStructureUids||[])]),allowed=new Set(d.economy?.disposableUids||[]);
  for(const ps of normalGroups(o,c).values())if(ps.length>=2)ps.filter(p=>!d.economy?.releasePairUids?.includes(p.uid)).forEach(p=>protectedSet.add(p.uid));
  const coins=target?all.filter(p=>p.kind==='item'&&itemFinance(p.id,c)?.kind==='cash'):[];
  const capacity=o.own.funds+coins.reduce((n,p)=>n+Math.max(0,itemFinance(p.id,c).min||0),0)+all.filter(p=>p.kind==='chess'&&allowed.has(p.uid)&&!protectedSet.has(p.uid)&&!p.items?.length).reduce((n,p)=>n+(chessFinance(p.id,c)?.sale||0),0);
  if(capacity<required)return null;
  if(target){const deficit=required-o.own.funds,coin=coins.filter(p=>itemFinance(p.id,c).min>0).sort((a,b)=>{const av=itemFinance(a.id,c).min,bv=itemFinance(b.id,c).min;return Math.max(0,av-deficit)-Math.max(0,bv-deficit)||bv-av;})[0];
    if(coin){const action={t:'g.equip',itemUid:coin.uid,targetUid:target.uid};if(checkAction(o,action,c).plausible)return action;}}
  const p=fundingSale(o,c,d,required,options);return p?{t:'g.sell',uid:p.uid}:null;
}

// Pair protection serves acquisition; it must not veto a concrete key or
// committed access expense after the route already marked a BENCH copy
// disposable. Keep the current bridge, roster structure and useful buffer.
// The caller must still run fundingResource's whole-expense feasibility check.
export function commitmentFundingDemand(o,c,d,{protectedUids=[]}={}){
 const all=assets(o),groups=normalGroups(o,c),allowed=new Set(d.economy.disposableUids||[]);
 const protectedSet=new Set([...(d.economy.protectedStructureUids||[]),...protectedUids]);
 const targets=new Set([...(d.search.targetIds||[]),...(d.search.growthIds||[])]);
 const useful=new Set((d.search.bridgeIds||[]).filter(id=>c.chess[id]?.tier<=o.own.shop.level&&(groups.get(id)||[]).length>=2));
 const minimum=d.search.pairPipeline?.desiredPairs??2,released=[...(d.economy.releasePairUids||[])];
 const quality=new Map((d.economy.pairQuality||[]).map(x=>[x.id,x.completionChance??1]));
 const candidates=all.filter(p=>p.kind==='chess'&&p.zone!=='board'&&allowed.has(p.uid)&&!protectedSet.has(p.uid)&&!p.items?.length&&!targets.has(c.chess[p.id]?.baseId)&&(groups.get(c.chess[p.id]?.baseId)||[]).length>=2)
  .sort((a,b)=>(quality.get(c.chess[a.id].baseId)??1)-(quality.get(c.chess[b.id].baseId)??1)||a.uid-b.uid);
 for(const p of candidates){const id=c.chess[p.id].baseId;if(useful.has(id)&&useful.size<=minimum)continue;released.push(p.uid);useful.delete(id);}
 return {...d,economy:{...d.economy,releasePairUids:[...new Set(released)]}};
}
