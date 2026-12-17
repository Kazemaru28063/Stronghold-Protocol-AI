// Public native formulas, applied to explicit role proxies. Not simulated DPS:
// no assumed future stacks, perfect overlap, or guaranteed skill availability.
export function offensiveBondBenefit(o,c,pieces,roles,counts,plan){
 const id=plan.offense,bond=c.bonds[id],state=counts[id];
 if(!bond||!state?.active||state.disabled)return{value:0,recipients:[],status:'inactive'};
 const bb=bond.bb,L=Math.max(0,state.layers||0),wide=state.count>=3,byUid=new Map(pieces.map(p=>[p.uid,c.chess[p.id]]));
 const enemies=o.own.nextEnemies||[],n=enemies.reduce((s,e)=>s+e.count,0),air=n?enemies.reduce((s,e)=>s+(e.fly?e.count:0),0)/n:0;
 const output=r=>1.6*((1-air)*r.ground+air*r.air),recipients=[];
 if(id==='preciShip'){
  const atkBonus=bb.base_atk+bb.atk_per_stack*L;
  for(const r of roles){const rec=byUid.get(r.uid);if(!rec?.bonds.includes(id)&&!(wide&&rec?.position==='RANGED'))continue;
   // Direct healing scales with attack. Generic regeneration may be max-HP
   // based (Tinman), so do not give it an unverified attack multiplier.
   const value=atkBonus*(output(r)+1.5*r.direct);
   recipients.push({uid:r.uid,name:r.name,value,atkBonus,source:rec.bonds.includes(id)?'member':'three-precision-ranged'});
  }
 }else if(id==='arcaneShip'){
  const canApply=roles.some(r=>byUid.get(r.uid)?.bonds.includes(id)&&byUid.get(r.uid)?.dmgType==='arts'&&output(r)>0);
  if(canApply){
   const normal=bb.base_damage_scale+bb.damage_scale_per_stack*L,low=wide?normal*bb.power_weak_scale:normal;
   // Equal HP halves take unequal time; use a harmonic mean. Discount the
   // resulting damage potential because tagger/C overlap is still unverified.
   const expected=2/(1/normal+1/low),overlapDiscount=.6;
   for(const r of roles)if(byUid.get(r.uid)?.dmgType==='arts')recipients.push({uid:r.uid,name:r.name,value:output(r)*(expected-1)*overlapDiscount,normalMultiplier:normal,lowHpMultiplier:low,overlapDiscount});
  }
 }
 return{value:recipients.reduce((s,r)=>s+r.value,0),id,layers:L,count:state.count,recipients,status:'public-formula-role-proxy',unmodeled:['实际接敌、覆盖、技能回转','精准穿透的逐敌收益','未验证的按攻击力缩放回复','未来叠层']};
}
