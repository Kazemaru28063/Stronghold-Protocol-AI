import {assets,countMembers} from './identity.mjs';
// Explicit, uncalibrated role hypotheses under the pinned skills. A role score
// is NOT DPS, HPS, a leak prediction or proof of control coverage.
const reviewed={
 '古米':{tank:1,direct:.35,ground:.3},'角峰':{tank:1,ground:.25},'泡泡':{tank:1,ground:.2},'灰毫':{tank:.7,ground:.8},
 '折桠':{tank:.9,ground:.7,unhealable:true,control:[{kind:'fear',air:false,skill:true}]},
 '蛇屠箱':{tank:1.2,ground:.15,self:.7,stopsAttacking:true},
 '波登可':{ground:.35,air:.35,direct:0,control:[{kind:'slow',air:true,skill:false},{kind:'silence',air:true,skill:true}]},
 '调香师':{direct:1,regen:.8,ground:0,air:0},'刺玫':{direct:.6,ground:.5,air:.4,attackHealing:true},
 '深靛':{ground:.8,air:.7,control:[{kind:'bind',air:true,skill:false,probabilistic:true}]},
 '跃跃':{ground:.7,air:.9},'洛洛':{ground:.9,air:.7,blackout:true},'隐现':{ground:.7,air:.9,ammo:true},
 '野鬃':{tank:.35,ground:.5,control:[{kind:'shift',air:false,skill:true,weightDependent:true}]},
 '蒂比':{tank:.3,ground:.6,air:.6,liftoff:true,airBlockConditional:true},
 '锡人':{tank:0,ground:.7,air:.18,regen:.6,skillGroundOnly:true},
 '德克萨斯':{tank:.25,ground:.45,control:[{kind:'stun',air:true,skill:true}]},
 '格雷伊':{ground:.5,air:.5,control:[{kind:'slow',air:true,skill:false}]},
 '幽灵鲨':{tank:.65,ground:.8,self:.25},'归溟幽灵鲨':{tank:.1,ground:.65,control:[{kind:'slow',air:false,skill:false,conditional:true}],formDependent:true},
 '赫默':{direct:1,ground:0,air:0},'哈洛德':{direct:.9,ground:0,air:0},'莎草':{direct:.8,ground:0,air:0},
};
export function role(piece,c,o){
 const r=c.chess[piece.id];if(!r)return{uid:piece.uid,name:piece.id,unknown:true,tank:0,direct:0,regen:0,ground:0,air:0,controls:[]};
 const st=r.stats||{},s=r.skill,canDamage=['phys','arts','true'].includes(r.dmgType),base={tank:st.def>=350&&st.maxHp>=1600?.65:st.def>=250&&st.maxHp>=1600?.25:0,direct:r.dmgType==='heal'?.65:0,regen:0,self:0,ground:canDamage?.35:0,air:r.canHitFly&&canDamage?.3:0,...reviewed[r.canonicalFullName]},quality=r.isGolden?1.2:1;
 const startup=s?.spType==='INCREASE_WITH_TIME'?Math.max(0,(s.spCost||0)-(s.initSp||0))/Math.max(.1,st.spRecovery||1):s?.spType==='ON_DEPLOY'?0:null;
 const controls=(base.control||[]).map(e=>{const targets=o.own.nextEnemies.filter(x=>!x.fly||e.air),immune=targets.filter(x=>{const v=c.enemies[x.enemyKey]||{},key=e.kind==='fear'?'feared':e.kind;return !!(v.stats?.immunities?.[key]||v.stats?.otherImmunities?.includes(key));});return{...e,startupSeconds:e.skill?startup:0,targetApplicable:targets.length>immune.length?true:targets.length?false:null,
  status:targets.length&&immune.length===targets.length?'target-mismatch':'potential-only',range:'unverified-until-placement',blackout:e.skill?'skill-cycle-not-guaranteed':'attack-opportunity-required',confidence:'static-kit-and-conditional-heuristic'};});
 const damage=(piece.items||[]).reduce((n,x)=>n+(Number(c.items[x.id]?.params?.damage)||0),0),startupLoss=damage*(startup??30);
 return{...base,uid:piece.uid,name:r.canonicalFullName,baseId:r.baseId,elite:!!r.isGolden,tier:r.tier,
  tank:base.tank*quality,direct:base.direct*quality,regen:base.regen*quality,ground:base.ground*quality,air:base.air*quality,
  startupSeconds:startup,controls,skillIndex:r.selection.skillIndex,source:reviewed[r.canonicalFullName]?'reviewed-conditional-role':'public-template-lower-confidence',
  startupEquipmentRisk:damage>0?{damagePerSecond:damage,hp:st.maxHp,estimatedBeforeFirstSkill:startupLoss,unsafe:startupLoss>=(st.maxHp||1)*.6,regenerationAfterSkillNotCredited:true}:null,
  unsupported:!!o.own.standIns?.includes(r.baseId)||Object.hasOwn(o.own.diy||{},r.baseId)};
}
export function assessLineup(o,c,uids){
 const selected=new Set(uids),pieces=assets(o).filter(x=>x.kind==='chess'&&selected.has(x.uid)),roles=pieces.map(x=>role(x,c,o)),sum=k=>roles.reduce((n,r)=>n+(r[k]||0),0),total=o.own.nextEnemies.reduce((n,e)=>n+e.count,0),fly=o.own.nextEnemies.some(e=>e.fly),ground=o.own.nextEnemies.some(e=>!e.fly),unknown=total===0,unmet=[],uncertainties=[];
 const need=(id,required,available,reason)=>{if(available<required)unmet.push({id,required,available,reason,severity:'major'});};
 need('frontline',ground||unknown?1:0,sum('tank'),'No adequate estimated opening ground holder.');
 need('effective-ground-kill',(ground||unknown)? .65:0,sum('ground'),'Estimated ground damage roles insufficient.');
 if(fly)need('anti-air',.8,sum('air'),'Air skill phase/target eligibility must be checked; Tinman ground skill does not supply this.');
 if(roles.length>=3||total>=8)need('sustain',.7,sum('direct')+sum('regen')+Math.min(.4,sum('self')),'Direct healing and regeneration need compatible recipients and coverage.');
 const control=roles.reduce((n,r)=>n+r.controls.filter(x=>x.targetApplicable!==false).reduce((v,x)=>v+((x.probabilistic||x.conditional)? .2:.35),0),0);
 if(total>=8||o.public.round>=3)need('control',.3,control,'No applicable potential control; timing and coverage still unverified.');
 for(const r of roles){if(r.unhealable&&sum('regen')<.35&&!(r.self>.5))unmet.push({id:'compatible-recovery:'+r.uid,reason:'Regular direct healing does not heal this unit; regeneration/self recovery missing.',severity:'major'});
  if(r.startupEquipmentRisk?.unsafe)unmet.push({id:'startup-equipment:'+r.uid,reason:'Owned HP-draining equipment threatens survival before first skill.',severity:'major'});
  if(r.unsupported)unmet.push({id:'unsupported-kit:'+r.uid,reason:'Stand-in/DIY kit not covered by this locked roster evaluator.',severity:'major'});
 }
 if(control>0)uncertainties.push('Control target immunity, actual contact time, range and blackout require placement/online feedback; a role tag does not satisfy those checks.');
 if(unknown)uncertainties.push('Public upcoming pressure unknown.');
 uncertainties.push('Unite reserve and zero leaks are objectives, not certified by these role scores.');
 const counts=countMembers(o,c,uids),bondPotential=Object.values(counts.bonds).reduce((n,b)=>n+(['steadShip','deputShip'].includes(b.id)&&b.active?Math.min(1,b.count/3):0),0),deficit=unmet.reduce((n,x)=>n+(x.required?Math.max(0,x.required-x.available):1),0);
 const useful=r=>r.tank+r.ground+r.air+r.direct+r.regen,elite=roles.filter(r=>r.elite&&useful(r)>=.6),duplicateNames=new Set(roles.filter((r,i)=>roles.some((q,j)=>i!==j&&q.name===r.name)).map(r=>r.name));
 const bandValue=o.own.bandId==='band_ioleta'?Math.min(3,.1*elite.length*elite.reduce((n,r)=>n+useful(r),0)):o.own.bandId==='band_dusk'?Math.min(3,.3*roles.filter(r=>duplicateNames.has(r.name)).reduce((n,r)=>n+r.ground+r.air+r.direct+r.regen,0)):0;
 return{selectedUids:uids,roles,unmetNeeds:unmet,uncertainties,ruleDiscrepancies:counts.differences,counts:counts.bonds,
  bandContribution:{value:bandValue,status:'uncalibrated-useful-role-proxy',allianceCountsUnaffected:true},score:-deficit*100+Math.min(2,sum('tank'))*3+Math.min(2,sum('direct')+sum('regen'))*3+Math.min(3,sum('ground'))*2+(fly?Math.min(2,sum('air'))*4:0)+Math.min(1,control)*3+bondPotential+bandValue,
  status:'heuristic-only',zeroLeakSatisfied:'unknown',uniteReserve:'unknown'};
}
