// Native kit arithmetic under public enemy pressure. These are bounded contact
// opportunities, not simulated DPS, safe placement or guaranteed elemental bursts.
import {ELEMENT,ELEMENT_GAUGE_MAX,ELEMENT_GAUGE_MAX_LEADER} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const es=(o,c)=>(o.own.nextEnemies||[]).map(e=>({...e,rec:c.enemies[e.enemyKey]||{},n:e.count||1}));
const weighted=(rows,fn,fallback)=>rows.length?rows.reduce((s,e)=>s+fn(e)*e.n,0)/rows.reduce((s,e)=>s+e.n,0):fallback;
export function philaeOpportunity(r,o,c){
 const sk=r.skill,bb=sk?.bb||{};if(sk?.skillId!=='skchr_philae_2')return null;
 const enemies=es(o,c),ground=enemies.filter(e=>!e.fly),total=enemies.reduce((s,e)=>s+e.n,0),ng=ground.reduce((s,e)=>s+e.n,0);
 const horizon=90,st=r.stats,rate=Math.max(.1,st.spRecovery||1),first=Math.max(0,sk.spCost-sk.initSp)/rate;
 const active=Math.min(Math.max(0,horizon-first),horizon*sk.duration/(sk.duration+sk.spCost/rate));
 // No invisible extra SP/element-rage is assumed. Mixed/air-only waves do
 // not turn TAKE_DAMAGE into guaranteed ground contact.
 const contact=total?clamp(ng/total,0,1)*clamp(ng/4,0,1)*.75:0;
 const blockTargets=Math.min(st.blockCnt||1,Math.max(1,ng/6));
 const interval=Math.max(bb.aoe_cd||2,weighted(ground,e=>(e.rec.stats?.bat||2)/Math.max(1,blockTargets),2));
 const pulses=active/interval*contact,atk=st.atk||0;
 const artsStrike=weighted(ground,e=>atk*(bb.atk_scale||1)*Math.max(.05,1-(e.rec.stats?.res||0)/100),0);
 const off=weighted(ground,e=>Math.max(atk*.05,atk-(e.rec.stats?.def||0))/Math.max(.3,st.bat||1.6),0)*(1-active/horizon);
 const targets=Math.min(3,Math.max(1,ng/6)),elementPerPulse=atk*(bb.ep_damage_ratio||0)*(r.trait?.bb?.ep_damage_scale||1);
 const cfg=ELEMENT.apoptosis.enemy;
 let procChance=0,elementDamage=0,weakening=0;
 for(const e of ground){
  const stats=e.rec.stats||{},gauge=e.boss||e.rec.levelType==='BOSS'||e.rec.enemyLevel==='BOSS'||e.rec.isBoss?ELEMENT_GAUGE_MAX_LEADER:ELEMENT_GAUGE_MAX;
  const need=Math.ceil(gauge/Math.max(1,elementPerPulse));
  const hp=stats.maxHp||0,arts=atk*(bb.atk_scale||1)*Math.max(.05,1-(stats.res||0)/100);
  // An enemy dying before its gauge fills cannot donate a full 15-second
  // burst. Threshold likelihood also requires enough exposed skill time.
  const aliveAtBurst=Math.max(0,hp-arts*need),chance=aliveAtBurst>0?clamp((pulses-need+1)/Math.max(1,need*.5),0,1):0;
  const seconds=Math.max(0,Math.min(cfg.duration,active-need*interval));
  const fraction=e.n/Math.max(1,ng);
  procChance+=chance*fraction;elementDamage+=chance*Math.min(aliveAtBurst,cfg.elemDps*seconds)*fraction;
  weakening+=chance*cfg.weaken*.5*seconds/horizon*fraction;
 }
 const dps=off+artsStrike*pulses*targets/horizon+elementDamage*targets/horizon;
 return {ground:Math.min(5,dps/450),air:0,control:Math.min(.6,weakening*targets*2),tankScale:1+(bb.max_hp||0)*active/horizon*contact,
  activeSeconds:active,firstSkillSeconds:first,contact,pulses,elementPerPulse,procChance,elementDamage,expectedDps:dps,
  scope:'native S2 ground retaliation, threshold-gated decay and weakening; public-wave exposure discounted; no ally/rage/bonus-SP assumed'};
}
export function conditionalRoles(o,c,ps,roles){
 return roles.map((role,i)=>{
  const r=c.chess[ps[i].id],ph=philaeOpportunity(r,o,c);
  if(ph)return {...role,ground:ph.ground,air:0,tank:role.tank*ph.tankScale,control:Math.max(role.control||0,ph.control),conditionalKit:ph};
  if(r.subProfessionId!=='incantationmedic'||r.canonicalFullName!=='刺玫')return role;
  // Preserve the accepted early teaching scale. This schedule blends two
  // estimators; it does not declare a low-tier operator intrinsically weak
  // in a late round. The destination still responds to this wave's RES,
  // attainable skill time and joint attack/heal contact.
  const blend=clamp(((o.public?.round||1)-5)/4,0,1);
  if(blend===0)return role;
  const rows=es(o,c),res=weighted(rows,e=>Math.max(.05,1-(e.rec.stats?.res||0)/100),1),st=r.stats,sk=r.skill,bb=sk.bb||{};
  const first=Math.max(0,(sk.spCost||0)-(sk.initSp||0))/Math.max(.1,st.spRecovery||1),up=Math.min(Math.max(0,1-first/60),(sk.duration||0)/Math.max(1,(sk.duration||0)+(sk.spCost||0)));
  const speed=(st.aspd||100)/100+(bb.attack_speed||0)/100*up;
  const dps=(st.atk||0)*(1+(bb.atk||0)*up)/Math.max(.3,st.bat||1.6)*speed*res;
  // Damage-healing requires both a hittable enemy and a hurt ally in range;
  // range has not been laid out, so do not price it as a dedicated healer.
  const contact=rows.length?.7:.35,hps=dps*(r.trait?.bb?.scale||.5)*contact;
  const estimated={ground:Math.min(5,dps/450),air:r.canHitFly?Math.min(5,dps/450):0,direct:hps/300,regen:0};
  const calibrated=Object.fromEntries(Object.entries(estimated).map(([key,value])=>[key,(role[key]||0)*(1-blend)+value*blend]));
  return {...role,...calibrated,
   conditionalKit:{dps,hps,res,contact,blend,estimated,scope:'accepted R1-5 values retained; gradual estimator calibration, then damage-healing from actual target resistance and discounted shared attack/heal geometry'}};
 });
}
