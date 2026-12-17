// Verified native multipliers, with explicit approximate contact/role prices.
// No engine, future axis, RNG or teacher result is imported by this module.
import {pieceBonds} from './membership.mjs';
import {castOpportunity} from './role-value.mjs';
const smooth=x=>2*Math.log1p(Math.max(0,x)/2),sum=(xs,f)=>xs.reduce((n,x,i)=>n+(f(x,i)||0),0);
export function teamKitValue(o,c,{ps,rs,counts,ice={value:0}}){
 const named=n=>ps.find(p=>c.chess[p.id].canonicalFullName===n),svash=named('凛御银灰'),gnosis=named('灵知'),recipients=[],regenByUid={},terms={recovery:0,defense:0,vulnerability:0};let hps=0;
 if(svash){const source=c.chess[svash.id],t=source.talents.find(t=>t.bb?.hp_recovery_per_sec_by_max_hp_ratio>0)?.bb||{},after=t.interval||15,mult=[30,60,90].reduce((n,h,i)=>n+(1+Math.max(0,h-after)/h)*[.25,.5,.25][i],0),rate=(t.hp_recovery_per_sec_by_max_hp_ratio||0)*mult,def=(t.def||0)*mult;
  // Native svash2 kit uses original def.bonds / nation, distinct from global
  // covenant membership. Do not assume a job change automatically inherits it.
  for(let i=0;i<ps.length;i++){const p=ps[i],r=c.chess[p.id];if(!r.bonds.includes('kjeragShip')&&r.nationId!=='kjerag')continue;
   const sb=counts.steadShip?.active?c.bonds.steadShip.bb:null,eb=counts.egirShip?.active&&pieceBonds(p,c).includes('egirShip')?c.bonds.egirShip.bb:null,hp=(r.stats.maxHp||0)*(1+(sb?(sb.base_max_hp||0)+(sb.max_hp_per_stack||0)*(counts.steadShip.layers||0):0)+(eb?(eb.base_max_hp||0)+(eb.max_hp_per_stack||0)*(counts.egirShip.layers||0):0)),healing=hp*rate;
   hps+=healing;regenByUid[p.uid]=healing/200;terms.defense+=.8*Math.log1p(def/Math.max(100,r.stats.def||0));recipients.push({uid:p.uid,name:r.name,expectedHps:healing,expectedFlatDef:def});
  }terms.recovery=hps/350*1.7;
 }
 if(gnosis){const r=c.chess[gnosis.id],t=r.talents.find(t=>t.bb?.damage_scale_cold)?.bb||{},b=c.bonds.kjeragShip.bb,L=counts.kjeragShip?.layers||0,wind=counts.kjeragShip?.active&&counts.kjeragShip.count>=6?Math.min(1,((b['bond_eff_kjerag[storm].base_time']||20)+(b['bond_eff_kjerag[storm].time_per_stack']||0)*L)/(b['bond_eff_kjerag[storm].interval']||25))*.65:0,local=Math.min(.5,ice.value*.1),cold=Math.min(.95,local+(1-local)*wind),frozen=cold*(wind>0?.85:.4),baseline=counts.steadShip?.active&&counts.steadShip.count>=3?(c.bonds.steadShip.bb.damage_scale||1.4):1,bonus=Math.max(0,(t.damage_scale_cold||1)-baseline)*(cold-frozen)+Math.max(0,(t.damage_scale_freeze||1)-baseline)*frozen,air=(o.own.nextEnemies||[]).some(e=>e.fly);
  terms.vulnerability=sum(rs,r=>r.ground*1.6+r.air*(air?2:.1))*smooth(bonus/Math.max(1,baseline))*.65;
 }
 return{value:terms.recovery+terms.defense+terms.vulnerability,terms,recoveryRole:hps/350,regenByUid,recipients,scope:'Verified native svash2 aura / strongest Gnosis vulnerability; HPS horizon, damage exposure and in-range coverage remain estimates. No burst-survival guarantee.'};
}
export function homeMechanics(o,c,{route,ps,rs,counts,ice={value:0}}){
 const home=route==='yan'?'yanShip':route==='kjerag'?'kjeragShip':route==='laterano'?'lateranoShip':null;
 if(!home||!counts[home]?.active)return null;
 const b=c.bonds[home].bb,L=counts[home].layers||0,has=(p,id)=>pieceBonds(p,c).includes(id),harmony=counts.maniShip?.active,beneficiaries=ps.map((p,i)=>({p,r:rs[i],record:c.chess[p.id]})).filter(x=>has(x.p,home)||harmony&&has(x.p,'maniShip'));
 const air=(o.own.nextEnemies||[]).some(e=>e.fly),offense=x=>x.r.ground*1.6+x.r.air*(air?2:.1),healing=x=>(x.r.direct+x.r.regen)*1.7;
 if(route==='laterano'){
  const ammoScale=1+(b.base_ammo_percent||0)+(b.ammo_percent_per_stack||0)*L,ammo=[],preci=c.bonds.preciShip.bb,preciAtk=counts.preciShip?.active?(preci.base_atk||0)+(preci.atk_per_stack||0)*(counts.preciShip.layers||0):0;let capacity=0,speedValue=0;
  for(const x of beneficiaries){const r=x.record,sk=r.skill||{},kit=x.r.kitEstimate||{};let speed=0;
   for(const id of r.garrisonIds||[]){const g=c.garrisons[id];if(g?.effectKey!=='act1autochess_gar_eff_attrByBond'||!g.bb?.attack_speed)continue;const layers=String(g.bbStr?.bond_id||'').split(',').reduce((n,id)=>n+(counts[id]?.active?counts[id].layers||0:0),0);speed+=Math.floor(layers/Math.max(1,g.bb.divide_num||1))*g.bb.attack_speed;}
   speedValue+=offense(x)*smooth(speed/Math.max(1,r.stats.aspd||100));
   if(sk.durationType!=='AMMO')continue;const baseAmmo=sk.bb?.['attack@trigger_time']||1,n=Math.floor(baseAmmo*ammoScale),interval=Math.max(.25,(r.stats.bat||1)+(sk.bb?.base_attack_time||0))*100/Math.max(1,(r.stats.aspd||100)+speed),duration=n*interval,cooldown=(sk.spCost||0)/Math.max(.1,r.stats.spRecovery||1),opening=castOpportunity(o,c,r,ps).openingSeconds??30,newDuty=Math.min(Math.max(0,1-opening/60),duration/Math.max(1,duration+cooldown)),added=Math.max(0,newDuty-(kit.uptime||0)),targetWeight=1.6+(air&&r.canHitFly?2:0);
   capacity+=Math.max(0,(kit.onDps||0)-(kit.offDps||0))/450*added*targetWeight;
   ammo.push({uid:x.p.uid,baseAmmo,ammo:n,expectedConsumed:n*castOpportunity(o,c,r,ps).expected,opening,newDuty});
  }
  const total=sum(ammo,x=>x.expectedConsumed),per=b.atk_per_consume||0,cap=b.max_atk_for_consume||0,powered=counts[home].count>=(b.power_bond_char_cnt||6),needed=per>0?cap/per:Infinity,opening=total?sum(ammo,x=>x.expectedConsumed*x.opening)/total:60,window=Math.max(0,1-opening/70),ramp=powered&&total>0?(total>=needed?cap*(1-needed/(2*total)):per*total*.5)*window:0;
  const attack=sum(beneficiaries,x=>{const overlap=preciAtk*(has(x.p,'preciShip')||counts.preciShip?.count>=3&&x.record.position==='RANGED'?1:0),skillAtk=Math.max(0,x.record.skill?.bb?.atk||0)*(x.r.kitEstimate?.uptime||0);return(offense(x)+healing(x))*smooth(ramp/(1+overlap+skillAtk));});
  return{value:capacity+attack+speedValue,capacity,attack,speedValue,ammoScale,expectedConsumed:total,meanAttackBonus:ramp,ammo,scope:'Native ammo scaling and six-member +4% per home ammo up to200%; public startup/contact and time-averaged attack ramp are approximations, not a promise to reach cap'};
 }
 if(route==='yan'){
  const atk=(b.base_atk||0)+(b.atk_per_stack||0)*L,preci=c.bonds.preciShip.bb,preciAtk=counts.preciShip?.active?(preci.base_atk||0)+(preci.atk_per_stack||0)*(counts.preciShip.layers||0):0;
  const delta=sum(beneficiaries,x=>{const overlap=preciAtk*(has(x.p,'preciShip')||counts.preciShip?.count>=3&&x.record.position==='RANGED'?1:0),skillAtk=Math.max(0,x.record.skill?.bb?.atk||0)*(x.r.kitEstimate?.uptime||0);return(offense(x)+healing(x))*smooth(atk/(1+overlap+skillAtk));});
  // Native installYan collects buffed real Yan stats, not unbuffed ATK.
  // Harmony receives the buff but is collected only if it actually has Yan.
  const collectors=beneficiaries.filter(x=>has(x.p,home)),buffedPower=sum(collectors,x=>{const overlap=preciAtk*(has(x.p,'preciShip')||counts.preciShip?.count>=3&&x.record.position==='RANGED'?1:0);return(x.record.stats?.atk||0)/500*(1+atk+overlap);});
  const powered=counts[home].count>=(b.power_bond_char_cnt||6),extra=counts[home].count>=(b.ex_bond_char_cnt||9),number=extra?2:1,ally=powered?number*(5+buffedPower*.6*(extra?(b.atk||1):1)):0;
  return{value:delta+ally,damageAndHealing:delta,ally,atkBonus:atk,collectors:collectors.map(x=>x.p.uid),beneficiaries:beneficiaries.map(x=>x.p.uid),scope:'Native additive ATK / buff-before-Yanyou collection / Harmony eligibility; role weights, contact and ally movement remain approximate'};
 }
 const base=b.base_damage_scale||1,conditional=(b.base_ex_damage_scale||base)+(b.ex_damage_scale_per_stack||0)*L,interval=b['bond_eff_kjerag[storm].interval']||25,duration=(b['bond_eff_kjerag[storm].base_time']||20)+(b['bond_eff_kjerag[storm].time_per_stack']||0)*L;
 const powered=counts[home].count>=(b.power_bond_char_cnt||6),windAvailability=powered?Math.min(1,duration/interval)*.65:0,localCold=Math.min(.5,ice.value*.1),coverage=Math.min(.95,localCold+(1-localCold)*windAvailability);
 const targets=o.own.nextEnemies||[],total=sum(targets,e=>e.count||1),coldEligible=total?sum(targets,e=>c.enemies[e.enemyKey]?.stats?.otherImmunities?.includes('cold')?0:e.count||1)/total:.5;
 // Native conditional damage replaces 1.25; it does not multiply it again.
 const scale=base+(conditional-base)*coverage*coldEligible,damage=sum(beneficiaries,offense)*smooth(scale-1);
 return{value:damage,damageAndHealing:damage,baseScale:base,conditionalScale:conditional,expectedScale:scale,coldCoverage:coverage,windAvailability,firstWindSeconds:interval,beneficiaries:beneficiaries.map(x=>x.p.uid),scope:'Native damage replacement multiplier; local coverage / wind warmup / first-contact risk are approximate. This is not certified permanent freeze.'};
}
