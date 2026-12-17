// Visible enemy/roster arithmetic. No simulation, future shop or layout feedback.
import {pieceBonds} from './membership.mjs';
export function applicableRoles(o,c,ps,roles,counts){
 const enemies=o.own.nextEnemies||[],ground=enemies.length===0||enemies.some(e=>!e.fly);
 let weight=0,attack=0;
 for(const e of enemies){const st=c.enemies[e.enemyKey]?.stats||{};if(st.atk>0){weight+=e.count||1;attack+=(e.count||1)*st.atk;}}
 const hit=weight?attack/weight:700;
 return roles.map((r,i)=>{
  let extraDef=0;const record=c.chess[ps[i].id];
  for(const id of record.garrisonIds||[]){const g=c.garrisons[id];if(g?.effectKey!=='act1autochess_gar_eff_attrByBond'||!g.bb?.def)continue;
   const layers=String(g.bbStr?.bond_id||'').split(',').reduce((n,b)=>n+(counts[b]?.active?counts[b].layers||0:0),0);
   extraDef+=Math.floor(layers/Math.max(1,g.bb.divide_num||1))*g.bb.def;
  }
  const def=record.stats.def||0,oldHit=Math.max(hit*.05,hit-def),newHit=Math.max(hit*.05,hit-def*(1+extraDef));
  const tank=r.tank*(1+Math.min(1.5,Math.max(0,Math.log(oldHit/newHit))));
  return {...r,ground:ground?r.ground:0,tank,layerDefense:{extraDef,referenceAttack:hit},applicability:{ground,known:enemies.length>0}};
 });
}

export function siracusaHits(o,c,ps,roles,counts,options={}){
 const b=c.bonds.siracusaShip.bb,L=counts.siracusaShip?.layers||0,six=counts.siracusaShip?.count>=6;
 const enemies=o.own.nextEnemies||[],count=enemies.reduce((n,e)=>n+(e.count||1),0),airOnly=count>0&&enemies.every(e=>e.fly);
 const duration=(b.base_duration||32)+(b.duration_per_stack||0)*L,active=Math.min(1,duration/90),speed=(b.base_attack_speed||0)+(b.attack_speed_per_stack||0)*L;
 const rows=[];
 ps.forEach((p,i)=>{if(!pieceBonds(p,c).includes('siracusaShip'))return;const r=c.chess[p.id],sk=r.skill||{},bb=sk.bb||{},kit=roles[i].kitEstimate||{};
  if(!['phys','arts','true'].includes(r.dmgType)||airOnly&&!r.canHitFly)return;
  const rangeHit=options.siracusaHitModel==='range-hit-v2';
  // Native blastcaster is rangeAoe: each NORMAL hit is eligible. Total visible
  // count is only a congestion proxy, never the undisclosed spawn schedule.
  const area=r.subProfessionId==='blastcaster'&&rangeHit?Math.min(6,1+(count||16)/8):['blastcaster','splashcaster'].includes(r.subProfessionId)?3:1;
  const on=kit.retaliation?0:Math.min(count||3,bb['attack@max_target']||area);
  const off=Math.min(count||3,area);
  const hits=Math.max(1,Math.min(4,bb['attack@times']||bb['attack@attack_times']||1)),up=kit.uptime||0;
  const rate=((r.stats.aspd||100)+speed*active)/100/Math.max(.3,r.stats.bat||1.6)*(off*(1-up)+on*hits*up);
  rows.push({uid:p.uid,name:r.canonicalFullName,eligibleHitsPerSecond:rate});
 });
 const rate=rows.reduce((n,r)=>n+r.eligibleHitsPerSecond,0),window=Math.min(1,(duration+(b.end_duration||10))/90);
 const procDps=six?rate*(b.prob||.03)*((b.base_damage||0)+(b.damage_per_stack||0)*L)*window:0;
 return {value:options.siracusaHitModel==='range-hit-v2'?18*Math.log1p(procDps/4000):Math.min(22,procDps/450)*.85,procDps,rows,window,model:options.siracusaHitModel||'v32-capped',scope:'Nominal proc rate and conservative target-count proxy; actual NORMAL events and contact remain native-owned'};
}

export function pithControl(o,c,ps,roles,counts){
 const ix=ps.findIndex(p=>c.chess[p.id].baseId==='chess_char_1_15_a');if(ix<0)return {value:0};
 const r=c.chess[ps[ix].id],ratio=r.talents.find(t=>t.bb?.ep_damage_ratio)?.bb.ep_damage_ratio||0;
 const donors=counts.egirShip?.active?ps.filter((p,i)=>i!==ix&&pieceBonds(p,c).includes('egirShip')).reduce((n,p)=>n+(c.chess[p.id].stats.atk||0),0):0;
 // Two terminals share supplies; this is a capacity estimate, not a promised tree.
 const assumedAtk=(r.stats.atk||0)*1.2+donors*.5,elementRate=assumedAtk*ratio/Math.max(.3,r.stats.bat||1.6);
 const enemies=o.own.nextEnemies||[],eligible=enemies.length?enemies.filter(e=>!c.enemies[e.enemyKey]?.stats?.otherImmunities?.includes('neural')).length/enemies.length:1;
 return {value:Math.min(4,elementRate/90)*eligible,elementRate,assumedAtk,scope:'Neural buildup capacity reduces contact pressure; not a guaranteed burst schedule'};
}
