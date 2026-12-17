const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const total=(xs,f)=>xs.reduce((n,x)=>n+(f(x)||0),0);

// These are public, geometry-discounted opportunities. Placement must still
// supply contact, healing coverage and a safe owner; no hidden wave is read.
export function yanCombatRoles(o,c,ps,roles,counts){
 const enemies=o.own.nextEnemies||[],ground=total(enemies,e=>e.fly?0:e.count||1),all=total(enemies,e=>e.count||1);
 const resistance=all?total(enemies,e=>(e.count||1)*clamp(1-(c.enemies[e.enemyKey]?.stats?.res||0)/100,.05,1))/all:.8;
 return roles.map((role,i)=>{
  const p=ps[i],r=c.chess[p.id];if(r?.skill?.skillId!=='skchr_yu_2')return role;
  const st=r.stats,sk=r.skill,bb=sk.bb||{},t=r.talents?.[0]?.bb||{},self=r.talents?.[1]?.bb||{};
  const first=Math.max(0,sk.spCost-sk.initSp)/Math.max(.1,st.spRecovery||1),up=Math.min(clamp(1-first/60),sk.duration/(sk.duration+sk.spCost/Math.max(.1,st.spRecovery||1)));
  const contact=ground?clamp(ground/12,.35,.85):0,targets=Math.min(2.5,Math.max(1,ground/8));
  const blockedArts=st.atk*(1+(bb.atk||0)*up)*(t['yu_t_1[enemy].atk_scale']||0)/Math.max(.1,t['yu_t_1[enemy].interval']||1)*targets*contact*resistance/450;
  // Reprice only the skill's arts-converted attacks; generic defense pricing
  // otherwise treats the whole skill as physical. Burning is exposed but not
  // added as guaranteed burst damage without its per-enemy buildup history.
  const onArts=st.atk*(1+(bb.atk||0))/Math.max(.3,st.bat)*up*resistance/450;
  const baseOff=st.atk/Math.max(.3,st.bat)*(1-up)/450*(role.enemyDefense?.factor||1);
  const shelter=clamp(t.damage_resistance||0,0,.8)*contact;
  const tank=st.maxHp/3000*(1+(bb.max_hp||0)*up)/(1-shelter)*Math.min(1.4,(st.blockCnt+(bb.block_cnt||0)*up)/3);
  return {...role,ground:Math.max(role.ground,baseOff+onArts+blockedArts),tank:Math.max(role.tank,tank),
   self:Math.max(role.self||0,ps.length>=(self.cnt||4)?st.maxHp*(self.hp_recovery_per_sec_by_max_hp_ratio||0)/200:0),
   control:Math.max(role.control||0,contact*.5),yanKit:{kind:'yu-s2',up,contact,expectedBlockedTargets:targets,blockedArts,onArts,
    burningPotentialPerSecond:st.atk*(t['yu_t_1[enemy].ep_damage_ratio']||0)*contact,scope:'Self regeneration, shelter, blocking arts DoT and S2 grouping; burning burst not guaranteed.'}};
 });
}

export function yanFormationValue(o,c,ps,rs,counts){
 const active=counts.yanShip?.active&&counts.yanShip.count>=6,ground=(o.own.nextEnemies||[]).some(e=>!e.fly);
 if(!active||!ground)return {value:0,scope:'No six-Yan ground grouping opportunity.'};
 const heal=total(rs,r=>r.direct+r.regen),holders=total(rs,r=>Math.min(3,r.block||0)*clamp(r.tank/1.5)),control=total(rs,r=>r.control);
 const sustained=clamp(heal/1.1),holding=clamp(holders/5),grouping=holding*(.35+.65*sustained);
 // Dragon attacks a small cluster. A ninth unrelated damage/heal prior must
 // not replace all durable blockers simply because the dragon is global.
 const value=3.5*grouping+Math.min(1,control)*.5;
 return {value,holding,sustained,grouping,scope:'Finite crowd holding/medical complement for small-area Yan ally attacks; actual geometry tested natively.'};
}

export function yuNextPrepValue(o,c,ps,counts,options){
 if(options.route!=='yan'||o.public.round>=14||ps.length<3)return [];
 const bonds=Object.values(counts).filter(x=>x.count>0);
 // Native SERVER_MOST_BOND counts all covenant types. If Yan is not one of
 // the tied leaders this is an economic card, not a promised Yan key.
 const maximum=Math.max(0,...bonds.map(x=>x.count)),leaders=bonds.filter(x=>x.count===maximum),yanChance=leaders.some(x=>x.id==='yanShip')?1/Math.max(1,leaders.length):0;
 const space=Math.max(0,10-(o.own.hand||[]).filter(Boolean).length)+(o.own.temp||[]).filter(x=>!x).length;
 const opportunity=space>0?.8:.5;
 return ps.filter(p=>(c.chess[p.id]?.garrisonIds||[]).some(id=>c.garrisons[id]?.effectKey==='SERVER_MOST_BOND')).map(p=>({uid:p.uid,name:c.chess[p.id].canonicalFullName,
  value:(1+2.5*yanChance)*opportunity,knownPrepValue:0,
  relationships:[{kind:'next-prep-most-bond',rowCount:3,mostBonds:leaders.map(x=>x.id),yanChance,certainty:'Needs same-row layout; random remaining-pool card next prep, not immediate gold.'}]}));
}
