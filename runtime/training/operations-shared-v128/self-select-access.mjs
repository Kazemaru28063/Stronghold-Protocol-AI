// Native ordinary merge rewards use diyRollEntries(): self-select cards join
// only after the shop itself reaches their tier. An x+1 prize is not access.
export function applySelfSelectAccess(o,c,d){
 const pending=(d.search.targetIds||[]).map(id=>c.chess[id]).filter(Boolean);
 const tier=o.own.shop.level;
 if(!pending.length||!pending.every(r=>r.isDiy&&r.tier>tier))return;
 d.search.forbiddenMergeShopTiers=[...new Set([...(d.search.forbiddenMergeShopTiers||[]),tier])];
 d.explanation.selfSelectAccess={minimumShopTier:Math.min(...pending.map(r=>r.tier)),
  names:pending.map(r=>r.canonicalFullName),reason:'Self-select cards are absent from native merge rewards before their shop tier; keep direct access rather than spend a pair on an impossible prize.'};
}
