// Internal goal resolution, before shop-card classification. This preserves
// the existing Sargon stage rule: once starters/cover are ready, Titi is an
// opportunistic high-value purchase, not a mandatory acquisition barrier.
// Other routes keep their current adapters until separately validated.
export function resolveSargonStageGoal(c, profile, options) {
  if (!options.stageGoals138 || options.emergency138 || options.route !== 'sargon' || profile.targetTier < 5) return null;
  return {
    tier: 6,
    targets: Object.values(c.chess).filter(r => !r.isGolden && !r.isHidden &&
      (r.visible !== false || r.isDiy) && r.tier === 6 && r.bonds.includes(profile.homeId)),
    reason: 'starter-ready-Titi-opportunistic',
  };
}

export function applyProfileGoal(profile, goal, level) {
  if (!goal) return profile;
  profile.targets = goal.targets;
  profile.targetNames = goal.targets.map(r => r.canonicalFullName);
  profile.targetTier = goal.tier;
  profile.primaryMissing = goal.tier === 5;
  profile.phase = level >= goal.tier ? 'seek-key' : 'build-bridge';
  profile.bridgeMode = goal.tier > level;
  return profile;
}

export function siracusaIntermediateReward(o,c,profile,options,memory,targetTier,records){
  if(options.emergency138||options.route!=='siracusa'||targetTier!==6)return null;
  const shop=o.own.shop,level=shop.level;
  if(level<2||level>4)return null;
  const bridge=memory.bridge;
  const finishing=bridge?.buyTier===level&&bridge.goalTier===level+1&&bridge.picks.some(pick=>{
    const offer=shop.slots[pick.slot];
    return offer&&!offer.sold&&offer.id===pick.id;
  });
  const offer=shop.rewardOffer;
  const choosing=offer?.source==='merge'&&offer.slots.some(s=>c.chess[s?.id]?.tier===level+1);
  const tier=finishing||choosing?level+1:level+2;
  if(tier>=targetTier)return null;
  const targets=records.filter(r=>r.tier===tier&&!o.public.bannedChess?.includes(r.baseId)&&
    (r.bonds.includes(profile.homeId)||options.tempoK>=.5&&r.bonds.includes('investShip')));
  // With the intermediate pool banned, advance towards the original target.
  if(!targets.length)return {tier:targetTier,targets:profile.targets,reason:'intermediate-reward-unavailable'};
  return {tier,targets,reason:finishing||choosing?'finish-committed-merge':'next-reachable-home-merge'};
}
