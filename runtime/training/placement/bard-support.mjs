// Mechanical support adapter for the pinned kit; no simulator outcomes or RNG.
// Inspire is a final flat addition. A bard cannot inspire herself/another unit
// flagged noInspire; team credit belongs to damage actually covering the route.
import {battleGrantRelations} from './battle-grants.mjs';
import {data} from './environment.mjs';
const abyssal=new Set(['char_143_ghost','char_263_skadi','char_474_glady','char_4145_ulpia','char_1023_ghost2']);
export function bardContexts(sources,layout,profiles,availability=[],p=null,devour=[]){
 const aura=id=>Math.max(0,...sources.map((s,i)=>s.def.charId===id?(s.def.talents?.[0]?.bb?.sp_recovery_per_sec||0)*(availability[i]??1):0));
 const universal=aura('char_128_plosis'),support=aura('char_358_lisa'),caster=aura('char_213_mostma');
 const contexts=sources.map((s,j)=>{
  // The visible tier-4 global aura overwrites a tier-5 Support aura because the
  // latter lacks source/data.v metadata. Preserve the engine and use its lower
  // guaranteed rate when both coexist; do not pretend the intended max is exact.
  const conflict=s.def.profession==='SUPPORT'&&universal>0&&support>universal;
  const spAura=conflict?universal:Math.max(universal,s.def.profession==='SUPPORT'?support:0,s.def.profession==='CASTER'?caster:0);
  if(s.def.charId==='char_4134_cetsyr'){
   const m=s.moduleBb||{},nearby=sources.filter((_,i)=>i!==j&&profiles[j].initial.has(layout[i].key)).length;
   return {spAura,supportMods:{atkPct:nearby>=(m.cnt??Infinity)?m.atk||0:0}};
  }
  if(s.sk.id!=='skchr_skadi2_2')return {spAura};
  const t=s.def.talents?.[1]?.bb||{},m=s.moduleBb||{};
  const nearby=sources.flatMap((_,i)=>i!==j&&profiles[j].initial.has(layout[i].key)?[i]:[]);
  const ordinary=t['skadi2_e_003_t_2[atk][1].atk']??t['skadi2_t_2[atk][1].atk']??0;
  const hunter=t['skadi2_e_003_t_2[atk][2].atk']??t['skadi2_t_2[atk][2].atk']??ordinary;
  // The opening devour awards layers before the first SP tick. Its extra
  // garrison regeneration is missing from the pre-pulse source snapshot.
  const gain=p?[...new Set(devour.flatMap(d=>d.ancestors))].reduce((n,i)=>n+p.recs[i].tier,0):0;
  let spRecoveryFlat=0,hpRegen=0;
  for(const g of p?.gs[j]||[])if(g.effectKey==='act1autochess_gar_eff_attrByBond'&&g.bbStr?.bond_id==='egirShip'){
   const step=g.bb.divide_num||1,start=p.s.layers.egirShip||0,extra=Math.floor((start+gain)/step)-Math.floor(start/step);
   spRecoveryFlat+=extra*(g.bb.sp_recovery_per_sec||0);hpRegen+=extra*(g.bb.hp_recovery_per_sec||0);
  }
  return {spAura,supportMods:{spRecoveryFlat,hpRegen,atkPct:(nearby.some(i=>abyssal.has(sources[i].def.charId))?hunter:nearby.length?ordinary:0)
   +(nearby.length>=(m.cnt??Infinity)?m.atk||0:0),defPct:nearby.length?t['skadi2_e_003_t_2[def].def']||0:0}};
 });
 // A start-of-battle grant follows the PRE-raid facing. Recompute after moving
 // either end. battleGrantRelations already deduplicates native and shared IDs.
 if(p?.active.includes('kazimierzShip')&&p.gs.some(gs=>gs.some(g=>/^garrison_159_[ab]$/.test(g.bbStr?.give_garrison_id)))){
  for(const e of battleGrantRelations(p,layout)){
   if(!/^garrison_159_[ab]$/.test(e.givenGarrisonId))continue;
   const {bb,bbStr}=data.garrisons[e.givenGarrisonId],ctx=contexts[e.target];
   ctx.aspd=(ctx.aspd||0)+Math.floor((p.s.layers[bbStr.bond_id]||0)/bb.divide_num)*bb.attack_speed;
  }
 }
 return contexts;
}

export function inspirePlan(sources,layout,profiles,availability){
 const additions=profiles.map(()=>({atkFinal:0,defFinal:0})),links=[],hpLinks=[],redistribution=[];
 profiles.forEach((r,j)=>{
  if(r.skillId==='skchr_cetsyr_3'){
   const bb=sources[j].sk.bb,weight=r.uptime*(availability[j]??1),targets=[];
   profiles.forEach((a,i)=>{
    if(!r.active.has(layout[i].key))return;
    if(!a.noHeal||i===j)targets.push(i);
    if(i!==j&&!sources[i].noInspire)hpLinks.push({source:j,target:i,hp:r.skillStats.maxHp*(bb.max_hp||0),weight});
   });
   redistribution.push({source:j,targets,interval:Math.max(.5,bb['attack@cetsyr_s_3[cal_hp_ratio].interval']||2),weight,excludesNoHeal:true});
   return;
  }
  if(!['skchr_skadi2_2','skchr_cetsyr_2'].includes(r.skillId))return;
  const bb=sources[j].sk.bb,weight=r.uptime*(availability[j]??1);
  profiles.forEach((_,i)=>{
   if(i===j||sources[i].noInspire||!r.active.has(layout[i].key))return;
   const atk=r.skillStats.atk*(bb.atk||bb['attack@atk']||0),def=r.skillStats.def*(bb.def||0);
   links.push({source:j,target:i,atk,def,weight,averageAtk:atk*weight,averageDef:def*weight});
   additions[i].atkFinal=Math.max(additions[i].atkFinal,atk*weight);
   additions[i].defFinal=Math.max(additions[i].defFinal,def*weight);
  });
 });
 return {additions,links,hpLinks,redistribution};
}
