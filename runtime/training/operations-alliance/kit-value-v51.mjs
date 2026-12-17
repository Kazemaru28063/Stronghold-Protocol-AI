// Public skill arithmetic, approximate contact/uptime. No simulated or future wave.
export function kitValue(p,r,o,c={}){
 if(r.skill?.skillId==='skchr_mlynar_3')return mlynarS3Kit(r,o);
 const st=r.stats||{},sk=r.skill||{},bb=sk.bb||{},bat=Math.max(.3,st.bat||1.6),atk=st.atk||0,canDamage=['phys','arts','true'].includes(r.dmgType);
 if(!canDamage||r.subProfessionId==='bard')return{ground:0,air:0,control:0,offDps:0,onDps:0,uptime:0};
 const count=(o.own.nextEnemies||[]).reduce((n,e)=>n+(e.count||1),0),area=['splashcaster','aoesniper','fortress','centurion','blastcaster'].includes(r.subProfessionId)?1.7:1;
 const targets=Math.min(Math.max(1,count||2),3,Math.max(area,bb['attack@max_target']||r.trait?.bb?.['attack@max_target']||1));
 const hits=Math.min(4,Math.max(1,bb['attack@times']||bb['attack@attack_times']||1)),onInterval=Math.max(.25,bat+(bb.base_attack_time||0));
 const on=atk*(1+(bb.atk||0))*(bb['attack@atk_scale']||bb.atk_scale||1)*hits/onInterval*targets;
 const off=['librator','liberator'].includes(r.subProfessionId)?0:atk/bat*area;
 const speed=(st.aspd||100)/100,rate=/ATTACK/.test(sk.spType||'')?speed/bat:/HIT|DAMAGE/.test(sk.spType||'')?.35:st.spRecovery||1;
 const cooldown=(sk.spCost||0)/Math.max(.1,rate),first=Math.max(0,(sk.spCost||0)-(sk.initSp||0))/Math.max(.1,rate),horizon=60;
 let duration=sk.duration,uptime=0;
 if(sk.durationType==='AMMO')duration=Math.max(1,bb['attack@trigger_time']||14)*onInterval;
 if(duration>0)uptime=Math.min(Math.max(0,1-first/horizon),duration/Math.max(1,duration+cooldown));
 else if(sk.durationType==='INFINITE')uptime=Math.max(0,1-first/horizon);
 else if(sk.skillType==='AUTO')uptime=Math.min(1,bat/Math.max(bat,cooldown));
 const retaliation=sk.trigger?.rule==='TAKE_DAMAGE';
 // Roster selection cannot certify that a unit will be attacked. Retaliation
 // capacity is reported separately, not priced as guaranteed active fire.
 const pricedOn=retaliation?0:on;
 let instantDps=0;
 if(!retaliation&&duration<=0&&sk.skillType==='MANUAL'){
  const firstChance=Math.max(0,1-first/horizon),casts=firstChance/Math.max(1,cooldown);
  const instantTargets=Math.min(4,Math.max(1,(count||8)/6));
  if(bb.projectile_delay_time>0)instantDps=atk*(bb.atk_scale||1)*bb.projectile_delay_time*casts*instantTargets;
  else if(bb.atk_scale>1)instantDps=atk*bb.atk_scale*casts*instantTargets;
 }
 const expected=(off+(pricedOn-off)*uptime)*speed+instantDps,ground=Math.min(5,expected/450),air=r.canHitFly?ground:0;
 const kind=bb.cold>0?'frozen':bb.fear>0?'feared':bb.stun>0?'stun':bb.bind>0?'bind':bb.sleep>0?'sleep':null;
 const controlTargets=(o.own.nextEnemies||[]).filter(e=>!e.fly||r.canHitFly),fraction=controlTargets.length?controlTargets.filter(e=>{const st=c.enemies?.[e.enemyKey]?.stats||{};return !st.immunities?.[kind]&&!st.otherImmunities?.includes(kind);}).length/controlTargets.length:(o.own.nextEnemies||[]).length?0:.5;
 const control=(kind==='frozen'?.4:kind?.3:0)*fraction*Math.max(0,1-first/60);
 return{ground,air,control,offDps:off,onDps:pricedOn,conditionalOnDps:retaliation?on:0,retaliation,uptime,firstSkillSeconds:first,instantDps,scope:'public arithmetic; retaliation requires assigned exposure, geometry not certified'};
}

// Native eligibility/trait arithmetic; 0.75 conservatively discounts kills
// reducing the ramp. This is an uncertain 60-second proxy, not measured DPS.
export function mlynarS3Kit(r,o,{rampRetention=.75}={}){
 const st=r.stats,sk=r.skill,bb=sk.bb||{},tb=r.trait?.bb||{};
 const rate=Math.max(.1,st.spRecovery||1),speed=(st.aspd||100)/100;
 const first=Math.max(0,sk.spCost-sk.initSp)/rate,cd=sk.spCost/rate;
 const up=Math.min(Math.max(0,1-first/60),sk.duration/Math.max(1,sk.duration+cd));
 const firstRamp=(tb.atk||2)*Math.min(1,first/Math.max(1,tb.max_stack_cnt||40));
 const ramp=firstRamp*(bb.trait_up||1)*rampRetention;
 const talent=r.talents?.find(t=>t.bb?.atk_scale_base)?.bb.atk_scale_base||1;
 const count=(o.own.nextEnemies||[]).reduce((n,e)=>n+(e.count||1),0);
 const targets=Math.min(Math.max(1,count||2),3,bb['attack@max_target']||1);
 const strike=st.atk*(1+ramp)*(bb['attack@atk_scale']||1)*talent;
 const on=strike/Math.max(.3,st.bat||1.6)*targets,v=Math.min(5,on*up*speed/450);
 return {ground:v,air:v,control:0,offDps:0,onDps:on,uptime:up,firstSkillSeconds:first,
  mlynar:true,noAttackOffSkill:true,activeStrike:strike,activeCanHitFly:true,
  skillAttackBonus:ramp,activeTargets:targets,rampRetention,
  scope:'Native S3 air eligibility, ramp and attack scale; conservative contact/uptime, no guaranteed placement'};
}
