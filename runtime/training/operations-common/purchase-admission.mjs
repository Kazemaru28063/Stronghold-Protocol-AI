import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {assets} from '../operations-cover/identity.mjs';

// Every purchase path uses this same native merge boundary, including repeat
// producers and urgent repairs. Owning a disposable body grants no investment.
export function purchaseAdmission(o,c,d,id,{investment=true}={}){
 const r=c.chess[id];if(!r)return{allowed:true,merge:false};
 const base=r.baseId,n=(normalGroups(o,c).get(base)||[]).length;
 const request=d.cards.find(x=>x.id===base),requestedUse=request&&['use','repeat'].includes(request.acquire);
 const merge=!r.isGolden&&n+1>=(c.config.economy.mergeCountOverrides?.[base]||c.config.economy.mergeCount||3);
 if(process.env.STRONGHOLD_OPERATIONS547==='1'&&merge&&d.stageId==='yan:duyaoye-growth'&&r.canonicalFullName==='塞雷娅'&&
    !(Number(process.env.SP_REV560)>=20&&requestedUse&&o.own.shop.level>=5&&o.public.round<(o.public.bossRound??14))&&
    assets(o).some(p=>p.kind==='chess'&&['夕','溯光星源'].includes(c.chess[p.id]?.canonicalFullName)))
  return {allowed:false,merge,reason:'keep-two-separate-prep-end-copies'};
 const capped=r.canonicalFullName==='琳琅诗怀雅'||d.stageId?.startsWith('siracusa:chiave-')&&['忍冬','铃兰'].includes(r.canonicalFullName);
 const extraSet=process.env.STRONGHOLD_OPS558==='1'&&request?.additionalGold===true&&requestedUse&&
  assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===base&&c.chess[p.id]?.isGolden).length===1;
 if(capped&&!extraSet&&(n>=3||assets(o).some(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===base&&c.chess[p.id].isGolden)))
  return {allowed:false,merge,reason:'completed-copy-target'};
 if(d.economy?.completedPurchaseIds?.includes(base))return{allowed:false,merge,reason:'completed-copy-target'};
 if(investment&&d.search.investmentBlockedIds?.includes(base)&&!requestedUse)return{allowed:false,merge,reason:'retired-construction-slot'};
 if(!merge)return{allowed:true,merge};
 if(request?.deferMerge)return{allowed:false,merge,reason:'hold-visible-third-for-target-reward'};
 if(d.stageId?.startsWith('siracusa:chiave-')&&d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level))
  return{allowed:false,merge,reason:'chiave-reserves-promotion-for-tier-three-or-five'};
 const requiredNow=request?.urgency==='now'&&request.acquire!=='pair';
 if(d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level)&&!requiredNow)return{allowed:false,merge,reason:'preserve-producers-and-next-tier-reward'};
 return{allowed:true,merge};
}

export function mayInvestForTriple(d,id){
 return !d.search.investmentBlockedIds?.includes(id)&&
   (d.search.bridgeIds.includes(id)||d.cards.some(r=>r.id===id&&!['opening-asset','transition','counter'].includes(r.purpose)));
}

