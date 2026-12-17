// Existing pairs only. Never turn an arbitrary new shop offer into a pair request.
export function visibleMergeWindow(o,c,d,groups,branch){
 const s=d.search,h=o.own.shop;
 const thirds=[];
 for(const offer of h.slots){
  if(!offer||offer.sold||offer.kind!=='chess')continue;
  const card=c.chess[offer.id];if(!card||card.isGolden)continue;
  const id=card.baseId,held=groups.get(id)||[];
  const target=c.config.economy.mergeCountOverrides?.[id]??c.config.economy.mergeCount??3;
  if(!held.length||held.length+1!==target||d.cardValues[id]?.pairDenied)continue;
  thirds.push({id,price:offer.price});
 }
 if(!thirds.length)return;
 // Keep a banked third across the level change even before the requested reward is one level away.
 if(h.frozen&&h.level<=2&&s.tier>=4&&o.own.funds<h.upgradePrice&&
    thirds.some(p=>s.bridgeIds.includes(p.id)&&h.level+1<s.tier)){
   s.frozenThirdIds=thirds.filter(p=>s.bridgeIds.includes(p.id)).map(p=>p.id);
 }
 const owned=n=>[...o.own.hand,...o.own.board].some(p=>c.chess[p?.id]?.canonicalFullName===n);
 // At four a KAZ five still matters when a support or the carry is missing.
 // Do not override other modes' reward windows or spend a committed upgrade.
 if(Number(process.env.SP_REV560)>=4&&branch==='emperor'&&h.level===4&&s.rewardTier===6){
  const carry=(o.own.board.concat(o.own.hand)).some(p=>p&&c.chess[p.id]?.canonicalFullName==='玛恩纳'&&p.golden);
  const productive=!carry||!owned('铃兰')||!owned('焰尾');
  const late=o.public.round>=(o.public.bossRound??14);
  const funds=o.own.funds;
  // The portfolio later adds already-owned, visible pairs independently of a
  // demand for new copies. Include these only when the pair itself is real.
  const funded=thirds.filter(q=>q.price<=funds&&(s.bridgeIds.includes(q.id)||
    Number(process.env.SP_REV560)>=11&&d.cardValues[q.id]?.investmentReason!=='teammate-aegir-first-copy-kept'));
  // An upgrade into a merge cannot be paid for by selling either half of that same pair.
  // Keep the higher reward if any visible bridge is actually financeable.
  const canBridge=q=>{
   const locked=Number(process.env.SP_REV560)>=11?new Set((groups.get(q.id)??[]).map(p=>p.uid)):new Set();
   const liquid=d.saleValues.filter(x=>x.canSell&&!locked.has(x.uid));
   return h.upgradePrice<=funds+liquid.reduce((v,x)=>v+(c.chess[x.id]?.sellPrice??1),0);
  };
  // A promotion at four can finish the carry or secure Suzuran. Paying
  // only for the upgrade is not equivalent to also getting the reward now.
  const immediate=funded.some(q=>!owned('玛恩纳')||productive&&
   (funds<h.upgradePrice+q.price||owned('铃兰')&&c.chess[q.id]?.canonicalFullName==='焰尾'));
  if(immediate||funded.length&&(late||productive&&funded.some(q=>funds>=q.price+h.refreshPrice*2))&&
     !funded.some(canBridge)){
   s.rewardTier=5;s.mergeAtCurrentTier=true;
   s.forbiddenMergeShopTiers=(s.forbiddenMergeShopTiers??[]).filter(v=>v!==4);
   d.cards=d.cards.map(v=>funded.some(q=>v.id===q.id)?{...v,deferMerge:false}:v);
  }
 }
 if(branch!=='jessica'||h.level!==3||s.tier!==3)return;
 const urgent=o.own.lp<=16,goal=!owned('歌蕾蒂娅')||!owned('白面鸮');
 const reserved=d.cards.filter(r=>r.urgency==='now'&&!r.causesMerge).reduce((v,r)=>v+(r.price||0),0);
 const allowed=thirds.filter(r=>o.own.funds-reserved>=r.price+(urgent?0:2)&&
   (urgent||goal)&&!d.cards.some(p=>p.id===r.id&&p.deferMerge));
 if(!allowed.length)return;
 s.mergeAtCurrentTier=true;s.rewardTier=4;s.pairSearch=true;
 for(const {id} of allowed)if(!s.bridgeIds.includes(id))s.bridgeIds.push(id);
 s.investmentBlockedIds=s.investmentBlockedIds.filter(id=>!allowed.some(x=>x.id===id));
}
