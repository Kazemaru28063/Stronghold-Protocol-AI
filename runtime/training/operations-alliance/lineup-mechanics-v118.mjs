import {siracusaHits as previous} from './lineup-mechanics-v32.mjs';
import {pieceBonds} from './membership.mjs';
export {applicableRoles,pithControl} from './lineup-mechanics-v32.mjs';
export function siracusaHits(o,c,ps,roles,counts,options={}){
 const base=previous(o,c,ps,roles,counts,options),state=counts.siracusaShip;
 if(!state?.active)return base;
 const bb=c.bonds.siracusaShip.bb,L=state.layers||0;
 const duration=bb.base_duration+bb.duration_per_stack*L,duty=Math.min(1,duration/90),speed=bb.base_attack_speed+bb.attack_speed_per_stack*L;
 const enemies=o.own.nextEnemies||[],air=enemies.some(e=>e.fly),n=enemies.reduce((s,e)=>s+(e.count||1),0);
 const ranged=enemies.some(e=>['RANGED','ALL'].includes(c.enemies[e.enemyKey]?.applyWay));
 const members=ps.map((p,i)=>({p,r:roles[i],rec:c.chess[p.id]})).filter(x=>pieceBonds(x.p,c).includes('siracusaShip'));
 // The old proxy priced the true-hit proc only. It omitted the native
 // attack-speed window and six-member concealment/fear entirely.
 // These are conservative usable-window estimates, not guaranteed contact.
 const speedValue=Math.min(10,members.reduce((s,{r,rec})=>s+((r.ground||0)*1.6+(air?r.air||0:0))*.5*speed/Math.max(100,rec.stats.aspd||100)*duty,0));
 const six=state.count>=bb.power_bond_char_cnt;
 const hitRate=base.rows.reduce((s,r)=>s+r.eligibleHitsPerSecond,0);
 const fearEligible=!n?1:enemies.reduce((s,e)=>s+(!c.enemies[e.enemyKey]?.stats?.immunities?.fear&&!c.enemies[e.enemyKey]?.stats?.otherImmunities?.includes('fear')?(e.count||1):0),0)/n;
 const fearValue=six?4*Math.min(1,hitRate*bb.prob*bb.fear/Math.max(1,Math.min(4,n/8)))*base.window*fearEligible:0;
 const stealthValue=six&&ranged?Math.min(4,members.reduce((s,{r,rec})=>s+(rec.position==='RANGED'?1:.25)*(.3+(r.ground||0)*.2),0))*duty:0;
 return {...base,value:base.value+speedValue+fearValue+stealthValue,speedValue,fearValue,stealthValue,model:'native-siracusa-windows-v88',scope:base.scope+'; native speed, concealment and fear priced with bounded contact estimates'};
}
