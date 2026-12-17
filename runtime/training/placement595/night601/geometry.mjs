// Every feature refers to a placed unit. The learner never gets a branch,
// occurrence ID, outcome, search score or candidate origin.
import {focusStudy}from'./focus.mjs';
import {signature}from'../../placement/environment.mjs';
export function extendGeometry(m,base,options,focus=focusStudy(m,base)){
 const log=x=>Math.log1p(Math.max(0,x));
 const C=base.ctx.primary;
 const ep=base.ctx.ep;
 const info=ep.analyze(base.root.operators),o=info.units[C];
 const user=info.targets.find(v=>v.boss);
 const area=user.keys.length;
 const shock=+(focus.skill==='skchr_chen3_3');
 const hp=log(o.stats.maxHp/2200);
 const ev=new Map();
 for(const row of options){
  const key=signature(row.d);if(ev.has(key))continue;
  const p=focus.projection(row.d.operators),f=row.f;
  const focusStep=log(p.passes)*f.coreAlive,vortex=p.wide*f.coreAlive;
  const eta=log(p.quality),contact=p.contact*f.coreAlive;
  const reliable=log(1+f.firstAid+f.nearCare+f.healMain)/(1+f.risk);
  const out=log(focusStep+vortex+contact+f.focus);
  const carryFire=f.coreAlive*(f.focus+log(1+f.leader));
  const hazard=f.coreRisk+f.risk*.2;
  Object.assign(f,{focusStep,vortex,eta,contactC:contact,shock,area,antiBlast:log(f.healMain)/(1+f.crest),coreH:hp,
   mainProduct:out*reliable,coreSupport:carryFire*log(f.healMain),supportPulse:log(f.firstAid+f.healMain)*f.leader,
   coverPulse:log(1+f.targetHeal)*f.nearCare,contactCannon:focusStep*contact,threatShot:focusStep/(1+hazard),fireShield:focusStep*log(f.healMain),
   firingFood:vortex*log(f.main),readyHeal:vortex*log(f.healMain),hitTime:carryFire/(1+hazard),survivable:out/(1+hazard),
   healingDps:log(f.leader)*log(f.medical),chainSight:f.main*contact,retreat:log(f.healMain)/(1+f.coreRisk),zoneDps:f.enemyFocus*log(f.leader),
   coverSafe:log(f.front)*log(f.firstAid),fragileHeal:log(f.healMain)*(1+f.guardian),coreAggro:f.coreRisk*(1+f.critical),atRisk:hazard/(1+f.healMain),
   crossTerm:f.leader*log(f.activeDps),escortBreadth:f.covered*f.activeDps});
  ev.set(key,f)
 }
 return ev
}