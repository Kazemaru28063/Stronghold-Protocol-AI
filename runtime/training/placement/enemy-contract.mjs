// Serializable native facts, kept separate from the enemy's bounty identity.
export function nativeEnemyContract(u){
 const raw=u.def.raw||{},kits=u.mem.ab?.list||[],hooks=[...new Set(kits.flatMap(k=>Object.keys(k).filter(x=>typeof k[x]==='function')))];
 const sources=[{source:'talent',bb:raw.talents?.bb||{}},...(raw.skills||[]).map(s=>({source:s.prefabKey,bb:s.bb||{}}))];
 const controlParameters=sources.flatMap(s=>Object.entries(s.bb).filter(([k,v])=>/stun|freeze|cold|sleep|levitat|fear|silence|disarm|attack_speed|move_speed/i.test(k)&&Number.isFinite(v)&&v!==0).map(([key,value])=>({source:s.source,key,value})));
 return {hooks,interceptsKnockout:hooks.includes('killed'),rangeRadius:u.base.rangeRadius||0,damageType:u.profile.dmgType,maxTargets:u.profile.maxTargets||1,noAttack:!!u.profile.noAttack,
  controlParameters,abilities:(raw.abilities||[]).map(a=>a.text||a.textRaw),skills:(raw.skills||[]).map(s=>({key:s.prefabKey,cooldown:s.cooldown,initialCooldown:s.initCooldown,bb:s.bb,bbStr:s.bbStr})),
  controlParameterCaveat:'Parameters can describe self states or conditional ally debuffs. Target, timing and phase are resolved by the native kit, not inferred from a number alone.'};
}
