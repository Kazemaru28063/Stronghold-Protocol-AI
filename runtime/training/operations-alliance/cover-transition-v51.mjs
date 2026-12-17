import {pieceBonds} from './membership.mjs';
const sum=(xs,f)=>xs.reduce((s,x,i)=>s+f(x,i),0),cap=(x,n)=>Math.max(0,Math.min(n,x));

// Estimate marginal protection, not a change to native HP or damage rules.
// The opening prior fades by round. K does not alter the intrinsic benefit.
export function steadCoverValue(o,c,ps,rs,counts,transition){
 const state=counts.steadShip;if(!state?.active)return{value:0};
 const b=c.bonds.steadShip.bb,tank=sum(rs,r=>r.tank),ground=sum(rs,r=>r.ground),heal=sum(rs,r=>r.direct+r.regen);
 const hpBonus=(b.base_max_hp||0)+(b.max_hp_per_stack||0)*state.layers,three=state.count>=3;
 const hpValue=cap(tank+ground*.15,4)*Math.log1p(hpBonus)*2;
 const opening=(hpValue+(three?cap(tank,3)*2:0))*(three?1:.08);
 const scarcity=Math.min(1,2/Math.max(1,tank+heal*.5));
 const protection=Math.min(opening,(hpValue*scarcity+(three?cap(tank,3)*.65:0))*(three?1:.08));
 return{value:protection+(opening-protection)*transition,protection,openingPrior:(opening-protection)*transition,transition,hpBonus,scarcity,
  scope:'Marginal protection proxy with a fading opening prior; native HP, redirection, thorns and fragile unchanged. Not a survival certificate.'};
}

// Mirrors the two exclusive native six-member modes. No enemy armour discount
// on true damage. Contact, congestion and skill uptime remain uncertain.
export function kazSixCombat(o,c,ps,rs,counts){
 const state=counts.kazimierzShip,b=c.bonds.kazimierzShip.bb;
 if(!state?.active||state.count<(b.power_bond_char_cnt||6))return{value:0,rows:[]};
 const es=o.own.nextEnemies||[],total=sum(es,e=>e.count||1),ground=total?sum(es,e=>e.fly?0:e.count||1)/total:1;
 const raid=counts.raidShip?.active,redeploys=raid?ps.filter(p=>pieceBonds(p,c).includes('raidShip')).length:0;
 const bonus=Math.min((b.base_max_atk_when_born||0)+(b.max_atk_when_born_per_stack||0)*state.layers,(ps.length+redeploys)*(b.atk_when_born||0));
 const speed=raid&&counts.raidShip.layers>=c.bonds.raidShip.bb.power_bond_stack_cnt?c.bonds.raidShip.bb.power_attack_speed||0:0;
 const rows=[];
 ps.forEach((p,i)=>{
  if(!pieceBonds(p,c).includes('kazimierzShip'))return;
  const r=c.chess[p.id],q=rs[i],kit=q.kitEstimate||{},up=cap(kit.uptime||0,1),lib=['librator','liberator'].includes(r.subProfessionId);
  const damageDealer=['phys','arts','true'].includes(r.dmgType),attackAvailability=lib?up:damageDealer?1:0;
  const atk=(r.stats.atk||0)*(1+bonus+(kit.mlynar?kit.skillAttackBonus:Math.max(0,r.skill?.bb?.atk||0)*up));
  const blocking=ground*cap(q.tank*.45,.7)*(lib&&!kit.noAttackOffSkill?up:1);
  const targets=1+Math.min(1.5,(total||12)/20)*ground;
  const pulse=atk*(b.damage_atk_scale||0)/Math.max(1,b.damage_interval||2)*blocking*targets;
  const hits=((r.stats.aspd||100)+speed)/100/Math.max(.4,r.stats.bat||1.6)*attackAvailability;
  const attack=atk*(b.pure_atk_scale||0)*hits*(1-blocking)*(r.canHitFly||kit.activeCanHitFly?1:ground)*(kit.mlynar?kit.activeTargets:1);
  rows.push({uid:p.uid,name:r.canonicalFullName,pulse,attack,blocking,attackAvailability});
 });
 const trueDps=sum(rows,r=>r.pulse+r.attack);
 return{value:8*Math.log1p(trueDps/700),trueDps,attackBonus:bonus,rows,
  scope:'Native six-Kaz formulas, visible enemies and conservative contact/uptime proxies; no guaranteed targets, survival or actual DPS.'};
}

export function initialDeployCounts(c,ps,counts){
 const out={...counts},deltas={};
 for(const p of ps)for(const gid of c.chess[p.id]?.garrisonIds||[]){
  const g=c.garrisons[gid];
  if(g?.effectKey!=='act2autochess_gar_event_onstart'||g.bbStr?.bond_type!=='bond_self')continue;
  const add=Math.max(0,Math.min(g.bb?.bond_add_count||0,g.bb?.max_add_count_per_battle??Infinity));
  for(const id of pieceBonds(p,c))if(counts[id]?.active&&!counts[id]?.disabled)deltas[id]=(deltas[id]||0)+add;
 }
 for(const[id,add]of Object.entries(deltas))out[id]={...counts[id],layers:Math.min(999,(counts[id].layers||0)+add)};
 return {counts:out,deltas,scope:'First native deployment only; no later deaths/redeploys/copied talent assumed'};
}
