import {pieceBonds} from './membership.mjs';
import {routeSpec} from './routes-v33.mjs';
import {assets} from './identity.mjs';
// Visible enemy statistics, not an oracle for survival or the hidden spawn axis.
export function defenseAdjustedRoles(o,c,ps,roles,counts,options={}){
 if(options.defensePricing===false)return roles;
 const es=o.own.nextEnemies||[],total=es.reduce((n,e)=>n+(e.count||1),0);
 return roles.map((q,i)=>{
  const r=c.chess[ps[i].id];if(!total||r.dmgType!=='phys'||counts.egirShip?.active&&pieceBonds(ps[i],c).includes('egirShip'))return q;
  let atk=(r.stats.atk||1)*(1+Math.max(0,r.skill?.bb?.atk||0)*(q.kitEstimate?.uptime||0));
  if(q.kitEstimate?.mlynar)atk=q.kitEstimate.activeStrike;
  const preci=counts.preciShip;if(preci?.active&&(pieceBonds(ps[i],c).includes('preciShip')||preci.count>=3&&r.position==='RANGED')){const b=c.bonds.preciShip.bb;atk+=(r.stats.atk||0)*((b.base_atk||0)+(b.atk_per_stack||0)*(preci.layers||0));}
  const ratio=es.reduce((n,e)=>{const def=c.enemies[e.enemyKey]?.stats?.def||0;return n+(e.count||1)*Math.max(.05,1-def/atk);},0)/total;
  // Conservative floor: native talents, armour reduction and transient buffs
  // are not all represented here. This is a discounted capacity, not DPS.
  const factor=Math.max(.3,Math.min(1,ratio));
  return {...q,ground:q.ground*factor,air:q.air*factor,enemyDefense:{factor,assumedStrike:atk,scope:'public current enemies; partial buff approximation'}};
 });
}
export function rosterFit(o,c,ps,rs,counts,options){
 const route=options.route,k=options.tempoK||0,round=o.public.round,all=assets(o).filter(p=>p.kind==='chess'),name=p=>c.chess[p.id]?.canonicalFullName,has=n=>ps.some(p=>name(p)===n),active=b=>counts[b]?.active,terms={};
 if(k===0)return {value:0,terms};
 if(route==='kjerag'&&active('kjeragShip')){
  const suppliers=ps.filter(p=>['灵知','凛御银灰'].includes(name(p))).length;
  terms.nativeColdCoverage=Math.min(2,suppliers)*(counts.kjeragShip.count>=6?3:1.5);
 }
 if(route==='mixed'&&round>=7){
  const held=all.some(p=>['妮芙','缇缇','引星棘刺','塞雷娅'].includes(name(p)));
  if(held){
   // Once later engines exist, a duplicate heal/guard beyond the frontage's
   // useful capacity must compete with real growth. No forced unit removal.
   const heal=rs.reduce((n,r)=>n+r.direct+r.regen,0),tank=rs.reduce((n,r)=>n+r.tank,0);
   terms.excessRecovery=-Math.max(0,heal-2.6)*1.4;
   terms.excessHolding=-Math.max(0,tank-3)*.8;
   const engines=ps.filter(p=>['妮芙','引星棘刺','缇缇'].includes(name(p))).length;
   terms.liveGrowthPackage=(active('swiftShip')||active('preciShip'))?Math.min(2,engines)*1.5:0;
  }
 }
 if(route==='sargon'&&has('缇缇')&&active('preciShip')){
  const layers=counts.preciShip.layers||0,receivers=ps.filter(p=>pieceBonds(p,c).includes('preciShip')||counts.preciShip.count>=3&&c.chess[p.id].position==='RANGED').length;
  terms.precisionRamp=receivers*Math.min(2,.5+layers/100);
 }
 return {value:Object.values(terms).reduce((n,v)=>n+v,0),terms,scope:'Fixed-route hypotheses; native matchup validation required'};
}
