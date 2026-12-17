import {normalGroups} from '../operations-cover/economy-rules.mjs';

// Every purchase path uses this same native merge boundary, including repeat
// producers and urgent repairs. Owning a disposable body grants no investment.
export function purchaseAdmission(o,c,d,id,{investment=true}={}){
 const r=c.chess[id];if(!r)return{allowed:true,merge:false};
 const base=r.baseId,n=(normalGroups(o,c).get(base)||[]).length;
 const merge=!r.isGolden&&n+1>=(c.config.economy.mergeCountOverrides?.[base]||c.config.economy.mergeCount||3);
 if(investment&&d.search.investmentBlockedIds?.includes(base))return{allowed:false,merge,reason:'retired-construction-slot'};
 if(!merge)return{allowed:true,merge};
 if(d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level))return{allowed:false,merge,reason:'preserve-producers-and-next-tier-reward'};
 return{allowed:true,merge};
}

export function mayInvestForTriple(d,id){
 return !d.search.investmentBlockedIds?.includes(id)&&
   (d.search.bridgeIds.includes(id)||d.cards.some(r=>r.id===id&&!['opening-asset','transition','counter'].includes(r.purpose)));
}
