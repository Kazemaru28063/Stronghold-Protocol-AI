import {augmentSelfSelect} from './selfselect-kits.mjs';
// Proposal heuristic, not a replacement battle simulator or reward function.
// Public loadout + current layers -> continuous multi-role features -> overlapping
// kill zones, sustained blocking and allocated healing. Real fights choose winners.
import {prepare,applyLayout,data,dirs,signature,rng} from './environment.mjs';
import {pairRepair,graphProposals} from './relations.mjs';
import {activeSeconds,ammoBudget} from './kit-timing.mjs';
import {nativeProfileBattle} from './boss-preview.mjs';
import {allyTerrain} from './terrain-guidance.mjs';
const game=new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/',import.meta.url);
const {Unit}=await import(new URL('server/sim/units.js',game));
const {absoluteRangeKeys}=await import(new URL('server/sim/targeting.js',game));
const {COLS}=await import(new URL('server/sim/constants.js',game));
const {moduleBb}=await import(new URL('server/sim/content/kits/shared/tier6.js',game));
const num=(x,d=0)=>Number.isFinite(x)?x:d;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const keys=(grid,pos,extend=0)=>new Set(absoluteRangeKeys(grid,...pos.key.split(',').map(Number),pos.dir,extend).map(k=>`${Math.floor(k/COLS)},${k%COLS}`));
const square=[-1,0,1].flatMap(r=>[-1,0,1].map(c=>[r,c]));
const buff=(mods)=>({stacks:1,mods,flags:{}});

// The engine's stat aggregator is reused. Skill uptime, target counts, threat and
// heal allocation below are deliberately approximate and never training labels.
export function frontlineProblem(p,{corrected=false,routeMechanics=false,cohesion=false,doctrine=false}={}){
 const e=prepare(p.s,91571);let sources;const arena=new Map();
 try{
  applyLayout(e,p.base);const b=nativeProfileBattle(e);b.start();
  if(b.errorCount||e.logs.length)throw Error('profile extraction failed '+JSON.stringify(e.logs));
  const first=b.allyUnits.find(u=>u.kind==='op'&&u.uid===e.pieces[0].uid),home=p.base[0].key.split(',').map(Number),rowShift=home[0]-first.tileR,mirror=p.s.bossSide==='R',colShift=home[1]-(mirror?-first.tileC:first.tileC);
  for(let rr=0;rr<21;rr++)for(let cc=0;cc<21;cc++)if(b.grid.inRect(rr,cc)){const t=b.grid.tile(rr,cc),key=`${rr+rowShift},${(mirror?-cc:cc)+colShift}`;arena.set(key,{passable:b.grid.groundPassable(rr,cc),deployable:b.grid.canStand(rr,cc)||b.grid.canStand(rr,cc,{ranged:true}),high:t.height==='HIGH',hole:t.key==='tile_hole',gate:['start','end'].includes(t.special)});}
  sources=e.pieces.map(piece=>{
   const u=b.allyUnits.find(x=>x.kind==='op'&&x.uid===piece.uid);if(!u)throw Error('missing operator');
   const sk=u.skill,bb=sk.bb||{},spec=sk.spec||{},pr=u.profile;
   // Do not freeze a spatial bonus from the original layout onto a moved unit.
   // Egir devour and other dynamic kit effects remain marked unsupported here.
   const removed=u.buffs.filter(x=>(doctrine&&/^gar:garrison_159_[ab]$/.test(x.key)&&
    !p.gs[e.pieces.indexOf(piece)].some(g=>'gar:'+g.garrisonId===x.key))||/^(terrain:|bond:skillfulShip$|bond:egir:devour$)/.test(x.key)||(doctrine&&/^(skadi2:predator|cetsyr:module|inspire|trait:dollSwitching|trait:substitute)/.test(x.key)));
   const fixed=u.buffs.filter(x=>!removed.includes(x)).map(x=>({key:x.key,stacks:x.stacks,mods:{...x.mods},flags:{...x.flags},persist:x.persist,duration:x.duration}));
   const baseUnit=new Unit({base:{...u.base}});baseUnit.cultMul=u.cultMul;
   return {name:u.name,id:u.defId,base:{...u.base},cultMul:u.cultMul,fixed,unit:baseUnit,baseBlockFly:!!u.s.flags.blockFly,baseLiftoff:!!u.s.flags.liftoff,
    pr,def:u.def,noInspire:!!u.mem.noInspire,moduleBb:moduleBb(e.ps.gd.chess(piece.id)),sk:{id:sk.def.id,kind:sk.kind,spType:sk.spType,cost:sk.spCost,initialSp:doctrine?sk.spTotal:sk.sp,restartSp:sk.initSp,duration:sk.duration,bb,spec,triggerRule:sk.rule,triggerGrid:sk.triggerGrid,triggerAllies:sk.triggerAllies,healSkill:sk.healSkill},
    grid:u.rangeGrid,position:u.def.position,initialShieldHits:u.buffs.reduce((n,b)=>n+(b.shieldHits||0),0),unmodeled:removed.filter(x=>x.key==='bond:egir:devour').map(x=>x.key),cache:new Map()};
  });
 }finally{e.dispose();}
 const skillful=data.bonds.skillfulShip?.buffs?.find(x=>x.key==='env_gbuff_new')?.bb||{};
 const L=p.s.layers.skillfulShip||0,wide=L>=num(skillful.power_bond_stack_cnt,Infinity);
 const auraAspd=p.active.includes('skillfulShip')?num(skillful.base_attack_speed)+L*num(skillful.attack_speed_per_stack):0;
 const auraSources=sources.map((_,i)=>p.bonds[i].includes('skillfulShip'));
 const auraAt=(layout,i)=>auraAspd>0&&layout.some((x,j)=>{
  if(!auraSources[j])return false;const a=layout[i].key.split(',').map(Number),b=x.key.split(',').map(Number);
  return wide?Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))<=1:Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])<=1;
 });
 const enemies=p.s.wave.spawns.map(sp=>{
  const rec=data.enemies[sp.enemyKey],st={...rec?.stats,...p.s.wave.overrides?.[sp.enemyKey]?.stats};
  return {n:sp.count||1,atk:num(st.atk,500)*num(sp.mods?.atkMul,1),interval:num(st.bat,2),range:num(st.rangeRadius,0),
   arts:(corrected?st.dmgType:rec?.dmgType)==='arts',ranged:['RANGED','ALL'].includes(rec?.applyWay)};
 });
 const total=enemies.reduce((a,x)=>a+x.n,0)||1;
 const stead=data.bonds.steadShip?.buffs?.find(x=>x.key==='env_gbuff_new')?.bb||{};
 const steadOn=p.active.includes('steadShip')&&new Set(p.recs.filter((_,i)=>p.bonds[i].includes('steadShip')).map(x=>x.name)).size>=num(stead.power_bond_char_cnt,3);
 const enemy={atk:enemies.reduce((a,x)=>a+x.n*x.atk,0)/total,maxAtk:Math.max(1,...enemies.map(x=>x.atk)),
  interval:enemies.reduce((a,x)=>a+x.n*x.interval,0)/total,arts:enemies.reduce((a,x)=>a+x.n*+x.arts,0)/total,
  ranged:enemies.reduce((a,x)=>a+x.n*+x.ranged,0)/total};
 const damage=(st,pr,attack={})=>{
  if(pr.noAttack||pr.dmgType==='heal'||pr.dmgType==='none'||attack.noAttack||attack.dmgType==='heal')return 0;
  const typ=attack.dmgType||pr.dmgType,atk=st.atk*num(attack.atkScale,1)*st.atkScaleMul;
  let hit=0;for(const ar of p.model.armor){
   const defense=Math.max(0,ar.def*(1-st.defIgnorePct)-st.defIgnoreFlat),res=Math.max(0,ar.res*(1-st.resIgnorePct)-st.resIgnoreFlat);
   hit+=ar.w*(typ==='phys'?Math.max(atk*.05,atk-defense):typ==='arts'?atk*Math.max(.05,1-res/100):atk);
  }
  const targets=pr.allInRange?2.5:pr.hitAllBlocked?Math.min(2.5,st.blockCnt):Math.max(1,pr.maxTargets||1);
  const multi=Math.max(targets,num(attack.maxTargets,1),num(attack.splashRadius,pr.splashRadius)>0?1.7:1,pr.chain?1.7:1);
  return hit/st.interval*num(attack.hits,pr.hits||1)*num(pr.hitDmgMul,1)*multi*st.dmgDealtMul*(typ==='phys'?st.physDealtMul:typ==='arts'?st.artsDealtMul:1);
 };
 function profile(i,pos,aura,devour={atkFinal:0,blockCnt:0},inspire={atkFinal:0,defFinal:0},kitContext={}){
  const src=sources[i],key=pos.key+':'+pos.dir+':'+aura+':'+devour.atkFinal+':'+devour.blockCnt+':'+inspire.atkFinal+':'+inspire.defFinal+':'+JSON.stringify(kitContext);
  if(src.cache.has(key))return src.cache.get(key);
  const {unit:u,sk,pr}=src,{bb,spec}=sk,extra=[];
  if(corrected&&(devour.atkFinal||devour.blockCnt))extra.push(buff(devour));
  if(cohesion&&(inspire.atkFinal||inspire.defFinal))extra.push(buff(inspire));
  if(aura)extra.push(buff({aspd:auraAspd}));
  if(doctrine&&kitContext.aspd)extra.push(buff({aspd:kitContext.aspd}));
  if(doctrine&&kitContext.supportMods)extra.push(buff(kitContext.supportMods));
  if(doctrine&&kitContext.spAura)extra.push(buff({spRecoveryFlat:Math.max(0,kitContext.spAura-(src.fixed.find(b=>b.key==='aura:spRecovery')?.mods.spRecoveryFlat||0))}));
  const air=p.model.airflow.get(pos.key);
  if(air){const j=dirs.indexOf(pos.dir),d=dirs.indexOf(air.dir),side=j===d?'equal':(j+2)%4===d?'opposite':'vertical';
   extra.push(buff({atkPct:num(air.bb[`blower_s_character[${side}].atk`])}));}
  const terrain=allyTerrain(p.model.environment,pos.key,{horizon:p.s.wave.timeLimit||90,air:src.baseLiftoff||src.base.motion==='FLY'}),onTerrain=allyTerrain(p.model.environment,pos.key,{horizon:p.s.wave.timeLimit||90,air:src.baseLiftoff||src.base.motion==='FLY'||!!sk.spec.flags?.liftoff,retainedInfection:!src.baseLiftoff&&src.base.motion!=='FLY'});
  const terrainBuff=t=>({stacks:1,mods:t.mods,flags:t.flags});
  u.buffs=[...src.fixed,...extra,terrainBuff(terrain)];u.markDirty();const base={...u.s};
  // Skill mods aren't applied a second time to passive skills already running.
  const fixedOn=src.fixed.filter(x=>corrected?!['trait:libratorBlock','trait:libratorRamp','trait:phalanxGuard'].includes(x.key):!(pr.noAttackUnlessSkill&&x.mods?.defPct===pr.guardDef));
  // Public, approximate charged trait at the first cast. The real engine still
  // handles resets and Mlynar's per-kill decay; this is candidate guidance only.
  const ramp=corrected&&pr.rampMax!=null?Math.min(pr.rampMax,num(pr.rampInit)+pr.rampMax*(sk.cost/Math.max(.01,base.spRecovery))/Math.max(1,pr.rampTime)):0;
  u.buffs=[...fixedOn,...extra,terrainBuff(onTerrain),...(ramp?[buff({atkPct:ramp*num(bb.trait_up,1)})]:[]),
   ...(sk.kind==='passive'?[]:[buff(spec.mods||{})]),
   ...(cohesion&&sk.id==='skchr_vulpis_3'?[buff({aspd:num(bb.attack_speed)/2})]:[]),
   ...(doctrine&&kitContext.skillAspd?[buff({aspd:kitContext.skillAspd})]:[])];u.markDirty();const on={...u.s};
  const rate=sk.spType==='attack'?1/base.interval:sk.spType==='hurt'?.5:Math.max(.01,base.spRecovery);
  const cooldown=sk.cost/Math.max(.01,rate);
  const ammo=doctrine?ammoBudget({skill:sk,source:src,bonds:p.bonds[i],active:p.active.includes('lateranoShip'),layers:p.s.layers.lateranoShip||0,
   laterano:data.bonds.lateranoShip.buffs.find(b=>b.bbStr?.key==='act1autochess_bond_eff_laterano')?.bb||{},members:p.bonds.filter(b=>b.includes('lateranoShip')).length,extra:kitContext.ammoAdd||0}):null;
  const duration=sk.kind==='ammo'?(ammo?ammo.bullets/ammo.perAttack:num(spec.ammo,bb['attack@trigger_time']||8))*on.interval:sk.kind==='toggle'&&doctrine?Infinity:sk.duration;
  const firstReady=Math.max(0,sk.cost-sk.initialSp)/rate,horizon=p.s.wave.timeLimit||90;
  const uptime=sk.kind==='passive'?1:doctrine?activeSeconds(firstReady,duration,cooldown,horizon)/horizon:sk.kind==='toggle'?(cohesion?clamp(1-firstReady/horizon,0,1):0.65):duration>0?clamp(duration/(duration+cooldown),0,1):0;
  const attack=spec.attack||{};
  const targeting=spec.targeting||{};
  const skillProfile=corrected?{...pr,...attack,...targeting,...(cohesion&&attack.hitAllBlocked?{hitAllBlocked:true}:{})}:pr;
  let offDps=pr.noAttackUnlessSkill?0:damage(base,pr),onDps=damage(on,{...skillProfile,noAttack:pr.noAttack&&!(spec.attack||spec.targeting)},attack);
  // Callback-driven drones keep dealing damage while the caster stops attacking.
  // The heuristic uses average ramp and travel discount; the engine owns flight.
  const roamingDrones=corrected&&sk.id==='skchr_whitw2_3';
  if(roamingDrones)onDps=damage(on,{...pr,noAttack:false,dmgType:'arts'},{hits:1+num(bb['attack@cnt']),atkScale:(num(pr.funnel?.init,.2)+num(pr.funnel?.max,1.1))/2})*.8;
  // Incantation healing also follows callback damage. Conservative local sleep
  // estimate; chaining and allies' sleep events are left to the real simulator.
  if(cohesion&&sk.id==='skchr_titi_3'){
   const t=src.def.talents?.[0]?.bb||{},res=p.model.armor.reduce((v,a)=>v+a.w*Math.max(.05,1-a.res/100),0);
   onDps+=on.atk*res*(num(t.damage_atk_scale)*1.5+num(t.extra_atk_scale)/on.interval+
    (num(bb.min_atk_scale,1)+num(bb.max_atk_scale,1))*.5/Math.max(1,num(bb.sleep,5))*.5);
  }
  if((sk.kind==='instant'||sk.kind==='charges')&&attack.atkScale)offDps*=1+clamp(base.interval/Math.max(base.interval,cooldown),0,1)*(attack.atkScale-1);
  const initial=keys(src.grid,pos,base.rangeExtend),active=keys(spec.targeting?.rangeGrid||src.grid,pos,(routeMechanics&&spec.targeting?.noRangeExtend?0:on.rangeExtend)+(cohesion?num(targeting.rangeExtend):0));
  if(roamingDrones)for(const route of p.model.routes)for(const tile of route.tiles)active.add(tile);
  const coverage=new Map([...new Set([...initial,...active])].map(k=>[k,(initial.has(k)?offDps*(1-uptime):0)+(active.has(k)?onDps*uptime:0)]));
  let healer=0,healCount=1,healGrid=initial,regen=0,healKind='none';
  if(pr.dmgType==='heal'&&pr.heal){
   healer=(base.atk/base.interval*(1-uptime)+on.atk/on.interval*uptime)*base.healingDealtMul;
   healCount=pr.heal.count||1;healGrid=keys(spec.targeting?.rangeGrid||src.grid,pos,on.rangeExtend);healKind='targeted';
  }else if(pr.auraRatio){regen=base.atk*pr.auraRatio;healGrid=initial;healKind='regen';}
  else if(spec.heal||attack.dmgType==='heal'){
   const scale=num(attack.healScale,num(bb.heal_scale,1));
   healer=base.atk*scale/Math.max(base.interval,cooldown);healGrid=keys(spec.targeting?.rangeGrid||src.def.skill.rangeGrid||src.grid,pos,0);
   healCount=/所有|全体/.test(src.def.skill.description||'')?4:1;healKind='targeted';
  }
  if(corrected&&data.chess[src.id]?.subProfessionId==='incantationmedic'){
   healer=(offDps*(1-uptime)+onDps*uptime)*num(pr.healRatio,.5)*base.healingDealtMul;
   healGrid=keys(spec.targeting?.rangeGrid||src.grid,pos,on.rangeExtend);healKind='damage';
  }
  // Narrow mechanical adapter: S1 is an on-attack ally heal outside attack range,
  // sustained rate limited by merchant coins; no name-based placement preference.
  if(sk.id==='skchr_swire2_1'){
   const income=num(src.def.talents?.[0]?.bb?.trait_sp,1)/num(pr.merchantInterval,3),cost=Math.abs(num(bb['attack@sp'],-1));
   healer=base.atk*num(bb['attack@heal_scale'])*Math.min(1/base.interval,income/cost);healGrid=keys(square,pos);healCount=1;healKind='targeted';
  }
  // Blemishine S1 heals after a real attack hits; her heal area is independent
  // of the one-tile attack range. It must also remain visible to Indom auditing.
  if(sk.id==='skchr_blemsh_1'){
   healer=on.atk*num(bb.heal_scale)/Math.max(base.interval,cooldown);healGrid=keys(src.def.skill.rangeGrid||square,pos);healCount=1;healKind='attack';
  }
  if(sk.id==='skchr_lisa_3'){
   regen=on.atk*num(bb['attack@atk_to_hp_recovery_ratio'])*uptime;healGrid=active;healKind='skillRegen';
  }
  if(sk.id==='skchr_demkni_2')healCount=Infinity;
  // RANGED is a deployment profession, not zero blocking: on a walkable tile
  // these operators still block in the real engine. Contact is tested on paths.
  const noHeal=!!(pr.noHeal||base.flags.noHeal),block=routeMechanics||src.position==='MELEE'?base.blockCnt:0;
  const mudrok=sk.id==='skchr_mudrok_2',shieldTalent=mudrok?src.def.talents?.[0]?.bb||{}:{};
  const triggerSelfHps=mudrok?base.maxHp*(num(bb.hp_ratio)/Math.max(base.interval,cooldown)+num(shieldTalent.hp_ratio)/Math.max(enemy.interval,num(shieldTalent.interval,9))):0;
  const selfHps=base.hpRegen+num(pr.selfHeal)/base.interval*Math.max(1,Math.min(2,block))+triggerSelfHps;
  const text=src.def.skill.description||'',trait=pr.onHitStatus;
  // Supported public descriptions identify purpose, not exact dynamics. In
  // particular a skill's self-stun must not be treated as enemy control.
  let control=trait?clamp(num(trait.duration,.5)/base.interval,0,.7):0;
  // Pith's callback applies neural gauge from ATK, independently of ordinary
  // arts damage. Expose the mechanism; this bounded proxy is not burst DPS.
  const neuralRatio=src.def.charId==='char_616_pithst'?num(src.def.talents?.[0]?.bb?.ep_damage_ratio,.18):0;
  const neuralGaugePerHit=base.atk*neuralRatio,neuralHitsToBurst=neuralGaugePerHit>0?Math.ceil(1000/neuralGaugePerHit):null;
  if(neuralHitsToBurst)control=Math.max(control,Math.min(.7,3/(neuralHitsToBurst*base.interval+10)));
  if(/敌.{0,14}(寒冷|冻结|晕眩|停顿|束缚|沉睡)|使.{0,12}敌/.test(text)&&/寒冷|冻结|晕眩|停顿|束缚|沉睡/.test(text))control=Math.max(control,.25+uptime*.25);
  const debuff=clamp((num(bb.def)<0?-bb.def:0)+(num(bb.magic_resistance)<0?-bb.magic_resistance:0),0,.8)*Math.max(.25,uptime);
  const supportCover=keys(spec.targeting?.rangeGrid||src.def.skill.rangeGrid||src.grid,pos,on.rangeExtend);
  // Continuous field control differs from an attack-triggered status. Its
  // upstream edge matters even when no attack has been made there yet.
  let slowField=null;
  if(sk.id==='skchr_mostma_3'){
   const slow=Math.abs(num(src.def.talents?.[1]?.bb?.move_speed,-.15));
   slowField={off:Math.min(.9,slow),on:Math.min(.9,slow*num(bb.talent_scale,3)),persistent:false};
  }else if(sk.id==='skchr_lisa_3')slowField={off:0,on:.8,persistent:false,status:'sluggish'};
  else if(src.def.charId==='char_4087_ines'){
   const slow=Math.min(.9,Math.abs(num(src.def.talents?.[1]?.bb?.move_speed,-.3)));
   slowField={off:slow,on:slow,persistent:true};
  }
  const hit=Math.max(enemy.atk*.05,enemy.atk-base.def)*(1-enemy.arts)*base.physTakenMul+enemy.atk*(1-base.res/100)*enemy.arts*base.artsTakenMul;
  const largest=Math.max(enemy.maxAtk*.05,enemy.maxAtk-base.def)*base.physTakenMul;
  // Counter damage is triggered by being hit, not by the operator's own attack
  // interval or attack range. Count it only at contact below; real combat remains
  // the authority (ranged retaliation/transfer damage are not approximated here).
  const reflectHit=steadOn&&p.bonds[i].includes('steadShip')?
    (num(stead.base_damage_value)+num(stead.damage_value_per_stack)*num(p.s.layers.steadShip))*
    p.model.armor.reduce((v,a)=>v+a.w*Math.max(.05,1-a.res/100),0):0;
  const reflectDps=reflectHit/Math.max(num(stead.cd_duration,.2),enemy.interval/Math.max(1,Math.min(3,block)));
  const counterHit=routeMechanics&&sk.id==='skchr_rmixer_3'?damage(on,{...skillProfile,noAttack:false,maxTargets:num(bb['attack@max_target'],3)},{...attack,noAttack:false})*on.interval:0;
  const counterInterval=counterHit?on.interval*num(bb.base_attack_time,.6):0;
  // Separate off/on ranges and capacity; do not grant skill healing during downtime.
  const healPhases=[];
  if(healKind==='damage'){
   const ratio=num(pr.healRatio,.5);
   healPhases.push({kind:'damage',grid:initial,rate:offDps*ratio*base.healingDealtMul,count:1,weight:1-uptime},
    {kind:'damage',grid:active,rate:onDps*ratio*on.healingDealtMul,count:1,weight:uptime});
  }else if(pr.dmgType==='heal'&&pr.heal){
   healPhases.push({kind:'targeted',grid:initial,rate:base.atk/base.interval*base.healingDealtMul,count:pr.heal.count||1,weight:1-uptime},
    {kind:'targeted',grid:active,rate:attack.noAttack?0:on.atk/on.interval*on.healingDealtMul*num(attack.healScale,1),count:targeting.heal?.count||pr.heal.count||1,weight:uptime});
  }else if(healKind==='regen'){
   if(cohesion&&bb['attack@atk_to_hp_recovery_ratio']!=null){
    healPhases.push({kind:'regen',grid:initial,rate:base.atk*pr.auraRatio,count:Infinity,weight:1-uptime},
     {kind:'regen',grid:active,rate:on.atk*num(bb['attack@atk_to_hp_recovery_ratio'],pr.auraRatio),count:Infinity,weight:uptime});
   }else healPhases.push({kind:'regen',grid:healGrid,rate:regen,count:Infinity,weight:1});
  }
  else if(healer>0)healPhases.push({kind:healKind,grid:healGrid,rate:healer,count:healCount,weight:1});
  if(healKind==='skillRegen')healPhases.push({kind:'regen',grid:active,rate:on.atk*num(bb['attack@atk_to_hp_recovery_ratio']),count:Infinity,weight:uptime*Math.max(0,duration-1)/Math.max(1,duration),contactPhase:'on',delay:1});
  if(cohesion&&/^chess_char_2_14_/.test(src.id)){
   const ratio=num(src.def.talents?.[0]?.bb?.atk_to_hp_recovery_ratio);
   healPhases.push({kind:'regen',global:true,grid:new Set(),rate:ratio*(base.atk*(1-uptime)+on.atk*uptime),count:Infinity,weight:1});
  }
  healPhases.forEach((phase,j)=>{phase.contactPhase??=phase.global||healPhases.length===1?'all':j===0?'off':'on';});
  const out={name:src.name,skillId:sk.id,stats:base,skillStats:on,terrain,skillTerrain:onTerrain,terrainDamage:terrain.damage*(1-uptime)+onTerrain.damage*uptime,coverage,initial,active,baseReveal:keys(src.grid,pos,base.baseRangeExtend||0),uptime,healPhases,
   triggerRule:sk.triggerRule,triggerAllies:sk.triggerAllies,triggerHeal:sk.healSkill,triggerRange:sk.triggerGrid?keys(sk.triggerGrid,pos,sk.triggerRule==='ACTIVE_RANGE'&&!targeting.noRangeExtend?base.baseRangeExtend||0:0):initial,
   baseBlockFly:src.baseBlockFly,skillBlockFly:!!(src.baseBlockFly||spec.flags?.blockFly),baseLiftoff:src.baseLiftoff,skillLiftoff:!!(src.baseLiftoff||spec.flags?.liftoff),
   passiveReveal:['char_4087_ines','char_172_svrash'].includes(src.def.charId),
   alliedBlockedRange:sk.id==='skchr_fartth_2',damageTrigger:sk.id==='skchr_tippi_2',callbackAirControl:['skchr_texas_2','skchr_svash2_2'].includes(sk.id),callbackControlRange:['skchr_texas_2','skchr_svash2_2'].includes(sk.id)?keys(src.def.skill.rangeGrid||square,pos):null,
   bardMotes:src.def.charId==='char_4134_cetsyr'?{radius:num(src.def.talents?.[0]?.bb?.range_radius,1.15),multiplier:num(src.def.talents?.[0]?.bb?.['attack@trait_mul'],1.5),count:num(src.def.talents?.[0]?.bb?.cnt,3),permanentOn:sk.id==='skchr_cetsyr_3'}:null,
   offDps,onDps,firstReady:Math.max(0,sk.cost-num(sk.initialSp))/Math.max(.01,rate),restartReady:Math.max(0,sk.cost-num(sk.restartSp))/Math.max(.01,rate),duration,cooldown,timing:doctrine&&sk.kind!=='passive',ammo,
   baseAir:!!pr.canHitFly&&!pr.groundOnly,skillAir:!!skillProfile.canHitFly&&!skillProfile.groundOnly,fortress:!!pr.fortress,baseFortress:!!pr.fortress,skillFortress:!!skillProfile.fortress,
   skillBlock:routeMechanics||src.position==='MELEE'?on.blockCnt:0,
   reflectHit,reflectDps,counterHit,counterInterval,initialShieldHits:src.initialShieldHits,triggerSelfHps,shieldBreakHeal:mudrok?base.maxHp*num(shieldTalent.hp_ratio):0,
   dps:offDps*(1-uptime)+onDps*uptime,air:!!pr.canHitFly&&!pr.groundOnly,block,noHeal,healer,healCount,healGrid,healKind,regen,selfHps,
   passiveSelfHps:base.hpRegen,hitSelfHps:Math.max(0,selfHps-base.hpRegen),control,neuralGaugePerHit,neuralHitsToBurst,slowField,debuff,supportCover,
   phalanxGuard:pr.guardDef>0||pr.guardRes>0,
   alternateForm:pr.dollNoAttack&&src.def.talents?.[0]?.bb?.atk_scale>0?{kind:'substitute-pulse',grid:keys(src.def.talents[0].rangeGrid||square,pos),duration:pr.dollDuration||20,switchDelay:1,block:0,air:false,damageType:'arts',damageRatio:src.def.talents[0].bb.atk_scale,slow:Math.abs(src.def.talents[0].bb.move_speed||0),attackInterval:1,autoAfterSkill:sk.id==='skchr_ghost2_2',normalAttacks:false,coldItemProc:false}:null,
   incoming:hit*base.dmgTakenMul/Math.max(.4,enemy.interval),oneShotMargin:base.maxHp/Math.max(1,largest*base.dmgTakenMul),unmodeled:src.unmodeled};
  augmentSelfSelect(out,{src,pos,p,arena});src.cache.set(key,out);return out;
 }
 const cache=new Map();
 function summary(layout,{survival=true}={}){
  const k=signature(layout)+':'+survival;if(cache.has(k))return cache.get(k);
  const rr=layout.map((x,i)=>profile(i,x,auraAt(layout,i))),n=rr.length,road=p.model.ground;
  const importance=rr.map(x=>x.dps+x.reflectDps+250*x.healer/300+350*x.control),maxImportance=Math.max(1,...importance);
  const pressure=rr.map((x,i)=>{
   const exposed=road.has(layout[i].key)&&x.block>0;
   // Ranged focus/taunt and exact wave arrival times are not modeled. This is a
   // modest risk prior, not an assertion every covered operator is attacked.
   return x.incoming*(exposed?Math.min(2.5,Math.max(1,x.block)):.12*enemy.ranged);
  });
  const heal=rr.map(()=>0),regen=rr.map(()=>0);
  rr.forEach((h,j)=>{
   const targets=rr.map((x,i)=>i).filter(i=>h.healGrid.has(layout[i].key)&&(i===j||!rr[i].noHeal));
   const weights=targets.map(i=>pressure[i]*(.5+importance[i]/maxImportance));
   const den=weights.reduce((a,x)=>a+x,0)||1;
   // Effective targeted healing requires pressure, including for uncapped area heals.
   targets.forEach((i,k)=>{if(weights[k]>0)heal[i]+=h.healer*Math.min(1,h.healCount*weights[k]/den);});
   // Regeneration is a separate mechanism and can reach a reaper.
   rr.forEach((x,i)=>{if(h.healGrid.has(layout[i].key))regen[i]+=h.regen;});
  });
  const life=rr.map((x,i)=>Math.min(30,x.stats.maxHp/Math.max(1,pressure[i]-heal[i]-regen[i]-x.selfHps)));
  const survive=rr.map((x,i)=>!survival?1:clamp(life[i]/14,.06,1)*(x.oneShotMargin<1&&pressure[i]>x.incoming*.5?.2:1));
  const byTile=new Map(layout.map((x,i)=>[x.key,i]));let expectedKills=0,early=0,uncovered=0,overlap=0;
  const contact=rr.map(()=>0),killCredit=rr.map(()=>0);
  const routeStats=[];
  for(const rt of p.model.routes){
   let exposure=0,held=0,firstKillZone=null,coverageCount=0,alive=rt.n;
   for(let t=0;t<rt.tiles.length;t++){
    const tile=rt.tiles[t],j=byTile.get(tile),progress=t/Math.max(1,rt.tiles.length-1);
    let dps=0,control=0,debuff=0,contributors=0;
    rr.forEach((x,i)=>{if(rt.fly&&!x.air)return;const raw=x.coverage.get(tile)||0;if(raw>0){dps+=raw*survive[i];contributors++;}if(x.supportCover.has(tile)){control=Math.max(control,x.control*survive[i]);debuff=Math.max(debuff,x.debuff*survive[i]);}});
    if(dps>0)coverageCount++;
    if(!rt.fly&&j!==undefined&&rr[j].block>0)dps+=rr[j].reflectDps*survive[j];
    dps*=1+debuff;
    let hold=0;if(!rt.fly&&j!==undefined&&rr[j].block>0){
     hold=Math.min(survival?life[j]:12,3.5*rr[j].block)*(held?0.45:1);held+=hold;
     if(dps>0&&firstKillZone===null)firstKillZone=tile;
    }
    const dwell=rt.tileTime*(1+control*.8)+hold;
    const nextAlive=alive*Math.exp(-dps*dwell/(rt.hp*1.8));
    rr.forEach((x,i)=>{if(rt.fly&&!x.air)return;const damage=x.coverage.get(tile)||0;
     if(damage>0){contact[i]+=alive*dwell*survive[i];killCredit[i]+=(alive-nextAlive)*damage*survive[i]/Math.max(1,dps);}
    });alive=nextAlive;
    exposure+=dps*dwell;
    early+=rt.n*(1-Math.exp(-dps*dwell/(rt.hp*1.8)))*(1-progress)*.06;
    if(hold>0&&contributors>=2)overlap+=Math.min(rt.n,dps*hold/rt.hp)*.04;
   }
   const kills=rt.n*(1-Math.exp(-exposure/(rt.hp*1.8)));expectedKills+=kills;
   if(!coverageCount)uncovered+=rt.n;
   routeStats.push({n:rt.n,fly:rt.fly,coverageCount,tiles:rt.tiles.length,firstKillZone,expectedKills:kills});
  }
  // Per-operator enemy interaction opportunity. No future RNG, no battle outcomes.
  // Target-seconds and kill shares are approximate; unknown triggers are reported.
  const timeLimit=p.s.wave.timeLimit||60,ammo=rr.map((x,i)=>Math.min(timeLimit,contact[i]/2)*x.uptime/x.skillStats.interval);
  const dynamicUnknown=new Set();let opportunity=0;
  for(let i=0;i<n;i++)for(const g of p.gs[i]){
   if(g.eventType!=='IN_BATTLE'||g.effectType!=='ADD_BOND')continue;
   const bb=g.bb||{},id=g.bbStr?.bond_id;if(!p.active.includes(id))continue;
   let events;
   if(g.effectKey==='act1autochess_gar_event_consume_ammo')events=ammo[i]/Math.max(1,bb.consume_count||1);
   else if(g.effectKey==='act1autochess_gar_event_selfkillenemy')events=killCredit[i]/Math.max(1,bb.check_cnt||1);
   else if(g.effectKey==='act2autochess_gar_event_onstart')events=1;
   else {dynamicUnknown.add(g.effectKey);continue;}
   const amplification=p.summary(layout).relations.filter(x=>x.type==='battleAmplifier'&&x.target===i).reduce((a,x)=>a+survive[x.source],0);
   const amount=num(bb.bond_add_count),paidEvents=Math.min(events,num(bb.max_add_count_per_battle,Infinity)/Math.max(1,amount));
   opportunity+=paidEvents*(amount+amplification);
  }
  const out={value:expectedKills+early+overlap-uncovered,opportunity,contact,killCredit,ammo,dynamicUnknown:[...dynamicUnknown],expectedKills,early,overlap,uncovered,life,survive,heal,regen,routeStats,
   profiles:rr.map((x,i)=>({name:x.name,skillId:x.skillId,dps:x.dps,reflectHit:x.reflectHit,reflectDps:x.reflectDps,control:x.control,debuff:x.debuff,block:x.block,healer:x.healer,regen:x.regen,selfHps:x.selfHps,noHeal:x.noHeal,oneShotMargin:x.oneShotMargin,aura:auraAt(layout,i),unmodeled:x.unmodeled}))};
  if(cache.size>12000)cache.clear();cache.set(k,out);return out;
 }
 function proxy(survival=true,combatWeight=8,opportunityWeight=0){
  return {...p,score(layout){const a=p.summary(layout),b=summary(layout,{survival});return a.static+2*a.battleProxy+combatWeight*b.value+opportunityWeight*b.opportunity;}};
 }
 return {p,sources,enemy,auraAspd,auraAt,profile,summary,proxy};
}

function groups(p,layout){
 const links=p.summary(layout).relations.filter(x=>x.target>=0&&x.source!==x.target),adj=layout.map(()=>new Set());
 for(const x of links){adj[x.source].add(x.target);adj[x.target].add(x.source);}
 const out=[],seen=new Set();for(let i=0;i<layout.length;i++){
  if(seen.has(i))continue;const g=[],q=[i];while(q.length){const j=q.pop();if(seen.has(j))continue;seen.add(j);g.push(j);q.push(...adj[j]);}
  if(g.length>1)out.push(g);
 }
 return out;
}

// Move a satisfied interaction component rigidly, preserving its relative
// coordinates AND facing, then allow ordinary local repair to trade edges off.
export function groupRepair(proxy,start,{passes=1,hard=false}={}){
 let layout=structuredClone(start),value=proxy.score(layout);
 const legal=proxy.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
 for(let pass=0;pass<passes;pass++)for(const group of groups(proxy,layout)){
  const anchor=layout[group[0]].key.split(',').map(Number),occupied=new Set(layout.filter((_,i)=>!group.includes(i)).map(x=>x.key));
  const offsets=group.map(i=>{const xy=layout[i].key.split(',').map(Number);return [xy[0]-anchor[0],xy[1]-anchor[1]];});
  let best=layout;
  for(const choice of proxy.choices[group[0]]){
   const target=choice.key.split(',').map(Number),rotation=(dirs.indexOf(choice.dir)-dirs.indexOf(layout[group[0]].dir)+4)%4;
   const next=layout.slice();let ok=true;
   for(let k=0;k<group.length;k++){
    let [dr,dc]=offsets[k];for(let r=0;r<rotation;r++)[dr,dc]=[-dc,dr]; // UP -> RIGHT: clockwise in field coordinates
    const i=group[k],pos={key:[target[0]+dr,target[1]+dc].join(','),dir:dirs[(dirs.indexOf(layout[i].dir)+rotation)%4]};
    if(occupied.has(pos.key)||!legal[i].has(pos.key+':'+pos.dir)){ok=false;break;}next[i]=pos;
   }
   if(!ok)continue;const v=proxy.score(next);if(v>value+1e-9){value=v;best=next;}
  }
  layout=best;
 }
 return hard?layout:pairRepair(proxy,layout,rng(59491),{sweeps:1,combatWeight:8});
}

export function frontlineProposals(fp,initial,{survival=true,group=false,count=7,opportunityWeight=0}={}){
 const random=rng(15619),out=[];
 for(let i=0;i<count;i++){
  const proxy=fp.proxy(survival,[2,4,8,16,32,8,16][i%7],opportunityWeight);
  const start=initial[i%initial.length];
  let l=group?groupRepair(proxy,start,{hard:true}):start;
  l=pairRepair(proxy,l,random,{sweeps:2,randomPairs:i>=4});
  if(group)l=groupRepair(proxy,l,{passes:1});
  out.push(l);
 }
 return out;
}

export function stackValue(p,layout,bondWeights=null){
 const gains=p.staticGrowth(layout).gains;
 return Object.entries(gains).reduce((sum,[id,n])=>sum+n*(bondWeights?.[id]??p.s.weights?.bonds?.[id]??p.s.weights?.layer??1),0);
}

// No target assignment is frozen. Every outgoing need retains its alternatives.
// All directed options, free placements and legal swaps can change the recipients.
// The floor is an experiment's attained partial-static value, not a claimed global
// optimum or the final reward. Strict and relaxed proposals compete in real fights.
export function flexibleRepair(fp,start,{floor=-Infinity,weight=8,opportunityWeight=1,bondWeights=null,sweeps=1}={}){
 const p=fp.p,proxy=fp.proxy(true,weight,opportunityWeight),legal=p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
 let cur=structuredClone(start),value=proxy.score(cur),tested=0;
 if(stackValue(p,cur,bondWeights)<floor-1e-8)throw Error('initial layout below stack floor');
 const score=l=>{tested++;return stackValue(p,l,bondWeights)<floor-1e-8?-Infinity:proxy.score(l);};
 const consider=l=>{const v=score(l);if(v>value+1e-8){cur=l;value=v;}};
 const edges=[...new Map(p.edgeGroups.flat().map(x=>[`${x.source}:${x.target}:${x.k}`,x])).values()];
 for(let sweep=0;sweep<sweeps;sweep++){
  for(let i=0;i<cur.length;i++){
   const taken=new Set(cur.filter((_,j)=>j!==i).map(x=>x.key));
   for(const pos of p.choices[i])if(!taken.has(pos.key)){const l=cur.slice();l[i]=pos;consider(l);}
  }
  // Reassigning two occupied slots can cross a plateau that a single empty-cell
  // move cannot. Operator legality and facing remain explicit.
  for(let i=0;i<cur.length;i++)for(let j=i+1;j<cur.length;j++)for(const di of dirs)for(const dj of dirs){
   const a={key:cur[j].key,dir:di},b={key:cur[i].key,dir:dj};
   if(legal[i].has(a.key+':'+a.dir)&&legal[j].has(b.key+':'+b.dir)){const l=cur.slice();l[i]=a;l[j]=b;consider(l);}
  }
  for(const {source:i,target:j,k} of edges){
   const occupied=new Set(cur.filter((_,q)=>q!==i&&q!==j).map(x=>x.key));
   for(const a of p.choices[i]){
    if(occupied.has(a.key))continue;
    const [r,c]=a.key.split(',').map(Number),di=dirs.indexOf(a.dir),vec=[[1,0],[0,1],[-1,0],[0,-1]][di];
    const key=[r+vec[0]*k,c+vec[1]*k].join(',');if(occupied.has(key))continue;
    for(const dir of dirs){if(!legal[j].has(key+':'+dir))continue;const l=cur.slice();l[i]=a;l[j]={key,dir};consider(l);}
   }
  }
 }
 return {layout:cur,staticValue:stackValue(p,cur,bondWeights),floor,tested};
}

export function flexibleProposals(fp,initial,{count=7}={}){
 const p=fp.p,random=rng(93317),staticSeeds=initial.map(x=>pairRepair(p,x,random,{sweeps:1,combatWeight:0,edgeWeight:0}));
 const maxFound=Math.max(...staticSeeds.map(x=>stackValue(p,x))),seeds=staticSeeds.filter(x=>stackValue(p,x)===maxFound);
 const proposals=[],audit=[];
 for(let i=0;i<count;i++){
  const floor=maxFound-[0,0,0,0,3,6,12][i%7],start=seeds[i%seeds.length];
  const r=flexibleRepair(fp,start,{floor,weight:[2,8,16,32,8,8,16][i%7],opportunityWeight:1,sweeps:1});
  proposals.push(r.layout);audit.push({staticValue:r.staticValue,floor:r.floor,tested:r.tested});
 }
 return {layouts:proposals,audit,maxFound,claim:'best attained partial-static stacking, not a proof of maximum'};
}
