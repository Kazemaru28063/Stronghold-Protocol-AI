// Visible-wave counter pricing, not a battle predictor. No future spawns,
// simulated results or kill statistics enter online decisions.
import {memberCounts,pieceBonds} from './membership.mjs';
import {kitValue} from './kit-value-v51.mjs';
import {castOpportunity} from './role-value.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export function effectiveAir(o,c,ps,options={}){
 if(!options.effectiveAirPricing)return null;
 const enemies=(o.own.nextEnemies||[]).filter(e=>e.fly);
 // TIMES uses a separate hit-count channel; HP damage is the wrong metric.
 if(!enemies.length||enemies.some(e=>(c.enemies[e.enemyKey]?.acTypes||[]).includes('TIMES')))return null;
 if(enemies.some(e=>!(c.enemies[e.enemyKey]?.stats?.maxHp>0)))return null;
 const counts=memberCounts(o,c,ps.map(p=>p.uid)),sg=counts.sargonShip,sb=c.bonds.sargonShip?.bb||{};
 const casts=sg?.active?ps.filter(p=>pieceBonds(p,c).includes('sargonShip')).reduce((n,p)=>n+castOpportunity(o,c,c.chess[p.id],ps).expected,0):0;
 const sargonSpeed=sg?.active?Math.min(sb.max_buff_stack_cnt||25,casts*((sb.base_time||0)+(sb.time_per_stack||0)*sg.layers)/60)*.65*(sb.base_attack_speed||0):0;
 // Weight unresolved durability, not only head count: clearing several tiny
 // drones must not certify that this roster answers the heavy air pressure.
 const total=enemies.reduce((n,e)=>n+(e.count||1)*c.enemies[e.enemyKey].stats.maxHp,0),rows=[];
 for(const p of ps){
  const r=c.chess[p.id];if(!r)continue;
  const bonds=pieceBonds(p,c),stats={...r.stats},preci=counts.preciShip;
  if(preci?.active&&(bonds.includes('preciShip')||preci.count>=3&&r.position==='RANGED')){const b=c.bonds.preciShip.bb;stats.atk*=1+(b.base_atk||0)+(b.atk_per_stack||0)*preci.layers;}
  if(bonds.includes('sargonShip'))stats.aspd=(stats.aspd||100)+sargonSpeed;
  const kit=kitValue(p,{...r,stats},o,c);
  if(!(r.canHitFly||kit.activeCanHitFly)||!['phys','arts','true'].includes(r.dmgType)||r.subProfessionId==='bard')continue;
  // Short exposed contact, not the full battle duration for each enemy.
  // Partial damage keeps a small assist value; near-kills are worth more.
  const dps=Math.max(0,(kit.offDps+(kit.onDps-kit.offDps)*kit.uptime)*(stats.aspd||100)/100+(kit.instantDps||0));
  const strike=kit.activeStrike||stats.atk*(1+Math.max(0,r.skill?.bb?.atk||0)*kit.uptime);
  const targets=enemies.map(e=>{const st=c.enemies[e.enemyKey].stats;
   const mitigation=r.dmgType==='phys'?Math.max(.05,1-st.def/Math.max(1,strike)):r.dmgType==='arts'?Math.max(.05,1-(st.res||0)/100):1;
   const contactSeconds=Math.max(3,Math.min(12,6/Math.max(.2,st.moveSpeed||1)));
   const fraction=clamp(dps*mitigation*contactSeconds/st.maxHp);
   return {enemy:e.enemyKey,count:e.count||1,weight:(e.count||1)*st.maxHp,fraction,value:.2*fraction+.8*fraction*fraction};
  });
  rows.push({uid:p.uid,name:r.canonicalFullName,dps,targets,effectiveness:targets.reduce((n,t)=>n+t.weight*t.value,0)/total});
 }
 return {capacity:rows.reduce((n,r)=>n+r.effectiveness,0),rows,scope:'public HP/DEF/RES, bounded contact, partial skill/precision/Sargon buffs; not a kill or survival certificate'};
}
export function calibrateAirField(o,c,ps,options,base){
 const effect=effectiveAir(o,c,ps,options);if(!effect)return base;
 const goal=o.public.round>=4?2:1;
 const old=Math.min(goal,base.coverage.air)*4-Math.max(0,goal-base.coverage.air)*15;
 // General combat scoring already charges insufficient air damage. Do not
 // charge another large missing-label penalty that forces futile filler.
 const value=4*Math.min(goal,effect.capacity);
 return {...base,value:base.value-old+value,airEffectiveness:effect,
  coverage:{...base.coverage,effectiveAir:effect.capacity},
  unmet:base.unmet.filter(x=>x.id!=='sustained-anti-air')};
}
export function calibrateAirReserve(o,c,ps,options,base){
 const effect=effectiveAir(o,c,ps,options);if(!effect)return base;
 return {...base,value:base.value-5*Math.min(base.needs.airGoal,base.coverage.primary)+5*Math.min(base.needs.airGoal,effect.capacity),airEffectiveness:effect};
}
export function effectiveAirRoles(o,c,ps,roles,options={}){
 const effect=effectiveAir(o,c,ps,options);if(!effect)return roles;
 const byUid=new Map(effect.rows.map(r=>[r.uid,r.effectiveness]));
 const ground=(o.own.nextEnemies||[]).some(e=>!e.fly);
 return roles.map((r,i)=>{const fraction=byUid.get(ps[i].uid)||0;
  // Only the damage channels change. Healing, blocking, control and production
  // retain their independent value; no blanket penalty by card/shop tier.
  return {...r,air:r.air*fraction,ground:ground?r.ground:r.ground*fraction,airEffectiveness:fraction};
 });
}
