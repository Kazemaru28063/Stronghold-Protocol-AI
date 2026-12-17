import {openingResolver185} from './opening185.mjs';
import {extraDamage} from './selfselect-kits.mjs';
import {aegirMembers} from './aegir-members.mjs';
// Small 2-D preparation heuristic. No learned model, evaluation RNG or outcomes.
// Stacking remains in every candidate score; only real combat selects a winner.
import {data,dirs,signature,rng} from './environment.mjs';
import {frontlineProblem,flexibleRepair,stackValue} from './frontline.mjs';
import {frontOf} from './relations.mjs';
import {protectionProblem} from './route-protection.mjs';
import {allocateHealing,healingPreferences,ammoContributors,mobileHealingCoverage} from './healing.mjs';
import {routeDemand,stopSites,canAttackCell} from './combat-geometry.mjs';
import {siracusaAddition,devourAvailability} from './covenant-guidance.mjs';
import {leafFirstSeeds} from './leaf-first.mjs';
import {terminalContract} from './placement-doctrine.mjs';
import {phaseAt} from './kit-timing.mjs';
import {bombExposure} from './air-guidance.mjs';
import {bardContexts,inspirePlan} from './bard-support.mjs';
import {contactOpportunity,sharedAmmo,ammoEventTimes} from './contact-opportunity.mjs';
import {burstSurvival} from './burst-survival.mjs';
import {projectVitalSupport} from './vital-support.mjs';
import {controlField,controlReleaseRisk,holdQuality,pushTowardExitRisk} from './tactical-fields.mjs';
import {nativeSplashExposure,projectSplashPackets} from './native-splash-guidance.mjs';
import {blockingFlow} from './blocking-flow.mjs';
import {applySkillOpportunities,contactScheduleCollector} from './skill-opportunity.mjs';
import {decorateControl,coldDamageFactor} from './control-opportunity.mjs';
import {substituteOpportunity} from './form-value.mjs';
import {terrainDwell,terrainCell} from './terrain-guidance.mjs';
import {splashSequence} from './splash-sequence.mjs';
import {outputContinuity} from './output-continuity.mjs';
import {effectiveBattleTraits} from './battle-grants.mjs';
import {layerGainRoom} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
import {globalVolleyExposure} from './global-volley-guidance.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const xy=k=>k.split(',').map(Number);
const distance=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const split=x=>String(x||'').split(',').filter(Boolean);

// Mirrors core.js's marking order and anti-reciprocal rule (normal, own board).
// Stats are final additions, NOT attack percentages. Death/redeploy stays in sim.
export function devourGraph(layout,members,bases){
 const order=members.slice().sort((a,b)=>xy(layout[a].key)[1]-xy(layout[b].key)[1]||xy(layout[b].key)[0]-xy(layout[a].key)[0]||a-b);
 const byTile=new Map(layout.map((p,i)=>[p.key,i])),set=new Set(members),marked=new Map();
 for(const i of order){const seen=new Set([i]),mine=[];let j=i;
  for(let guard=0;guard<64;guard++){
   const t=byTile.get(frontOf(...xy(layout[j].key),layout[j].dir).join(','));
   if(t===undefined||seen.has(t)||(marked.get(t)||[]).includes(i))break;
   seen.add(t);mine.push(t);if(!set.has(t))break;j=t;
  }marked.set(i,mine);
 }
 return layout.map((_,i)=>({ancestors:marked.get(i)||[],atkFinal:(marked.get(i)||[]).reduce((a,j)=>a+(bases[j].atk||0),0),blockCnt:(marked.get(i)||[]).reduce((a,j)=>a+(bases[j].blockCnt||0),0)}));
}

export function engagementProblem(p,{protectRoutes=false,healingAudit=false,cohesion=false,doctrine=false,contactPlan=false,burstAudit=false,nativeSplashAudit=false,tacticalFields=true}={}){
 if(doctrine)cohesion=true;
 if(doctrine&&p.s.wave.spawns.every(s=>data.enemies[s.enemyKey]?.stats?.motion==='FLY'))p={...p,model:{...p.model,routes:p.model.routes.filter(r=>r.fly),ground:new Set()}};
 if(cohesion){protectRoutes=true;healingAudit=true;}
 const fp=frontlineProblem(p,{corrected:true,routeMechanics:protectRoutes,cohesion,doctrine}),cache=new Map(),profileCache=new Map();
 const protection=protectRoutes?protectionProblem(p,fp,{cohesion,doctrine}):null;
 const members=aegirMembers(p);
 const opening=members.length?openingResolver185(p.s):null;
 const foeN=p.s.wave.spawns.reduce((n,s)=>n+(s.count||1),0)||1;
 const stealth=p.s.wave.spawns.reduce((n,s)=>n+(data.enemies[s.enemyKey]?.acTypes?.includes('INVISIBLE')?s.count||1:0),0)/foeN;
 const rangedReach=p.s.wave.spawns.reduce((n,s)=>n+(s.count||1)*(data.enemies[s.enemyKey]?.stats?.rangeRadius||2),0)/foeN;
 const firstSpawn=Math.min(...p.s.wave.spawns.map(s=>s.time||0));
 const maxTime=p.s.wave.timeLimit||90;
 function analyze(layout){
  const key=signature(layout);if(cache.has(key))return cache.get(key);
  const devour=devourGraph(layout,members,fp.sources.map(s=>s.base));
  let rr=layout.map((pos,i)=>({...fp.profile(i,pos,fp.auraAt(layout,i),devour[i]),attackRecovery:fp.sources[i].sk.spType==='attack'}));
  const availability=cohesion&&opening?opening(layout).availability:rr.map(()=>1);
  let supportPlan=null,withoutInspire=rr;
  if(cohesion){
   const bardContext=doctrine?bardContexts(fp.sources,layout,rr,availability,p,devour):rr.map(()=>({}));
   if(doctrine)rr=rr.map((r,i)=>({...fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],undefined,bardContext[i]),attackRecovery:r.attackRecovery}));
   supportPlan=doctrine?inspirePlan(fp.sources,layout,rr,availability):null;
   const inspired=supportPlan?.additions||rr.map(()=>({atkFinal:0,defFinal:0}));
   if(!doctrine)rr.forEach((r,j)=>{if(r.skillId!=='skchr_skadi2_2')return;const bb=fp.sources[j].sk.bb;
    rr.forEach((_,i)=>{if(i!==j&&r.active.has(layout[i].key)){
     inspired[i].atkFinal=Math.max(inspired[i].atkFinal,r.skillStats.atk*(bb.atk||0)*r.uptime*availability[j]);
     inspired[i].defFinal=Math.max(inspired[i].defFinal,r.skillStats.def*(bb.def||0)*r.uptime*availability[j]);
    }});
   });
   rr=rr.map((r,i)=>({...fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],inspired[i],bardContext[i]),attackRecovery:r.attackRecovery}));
   if(doctrine){
    const context=rr.map((_,i)=>({...bardContext[i],aspd:0,skillAspd:0,ammoAdd:0}));
    rr.forEach((r,j)=>{if(r.skillId!=='skchr_angel2_2')return;
     const bb=fp.sources[j].sk.bb,candidates=rr.flatMap((_,i)=>i!==j&&r.initial.has(layout[i].key)?[i]:[]);
     candidates.sort((a,b)=>(rr[b].stats.taunt||0)-(rr[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
     if(candidates.length&&bb.steal>0){const donor=candidates[0];context[j].skillAspd+=bb.steal;context[j].ammoAdd+=bb.addtional_ammo_each||0;context[donor].aspd-=bb.steal*r.uptime;}
    });
    rr=rr.map((r,i)=>({...fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],inspired[i],context[i]),attackRecovery:r.attackRecovery}));
    withoutInspire=rr.map((r,i)=>({...fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],undefined,context[i]),attackRecovery:r.attackRecovery}));
   }
   rr=siracusaAddition(p,fp.sources,rr);
   if(doctrine)withoutInspire=siracusaAddition(p,fp.sources,withoutInspire);
  }
  if(doctrine){
   rr=applySkillOpportunities(p,rr,layout).map((r,i)=>{
    const substitute=substituteOpportunity(p,i,layout[i],r);
    return substitute?{...r,substitute,bodyAttackFraction:substitute.bodyFraction,blockAvailability:substitute.bodyFraction}:r;
   });
   rr=decorateControl(p,fp,rr);
  }
  const mobile=protection?.mobile||rr.map(()=>false);
  const routeKeys=[...new Set(p.model.routes.flatMap(r=>r.tiles))];
  let contact=rr.map(r=>routeKeys.filter(k=>r.coverage.get(k)>0).length);
  const near=layout.map(pos=>Math.min(...routeKeys.map(k=>distance(pos.key,k))));
  let pressure=rr.map((r,i)=>{
   // Deploy category is not armor. Roads expose even ranged operators to contact;
   // high ground still receives enemy ranged fire. Zero-block units avoid melee.
   const road=p.model.ground.has(layout[i].key),blocking=Math.max(r.block,r.skillBlock*r.uptime);
   const melee=road&&blocking>0?Math.min(2.5,blocking):0;
   const shooting=clamp(1-near[i]/Math.max(1,rangedReach+1),0,1)*fp.enemy.ranged;
   return r.incoming*(melee*(1-fp.enemy.ranged)+shooting*(1+.15*(r.stats.taunt||0)));
  });
  const reveal=rr.map((r,i)=>r.passiveReveal?new Set(cohesion?r.baseReveal:[...r.initial,...r.active]):null);
  const demand=cohesion?routeDemand({routes:p.model.routes,layout,profiles:rr,mobile,enemy:{...fp.enemy,range:rangedReach,stealth},reveal,doctrine}):null;
  if(demand){pressure=demand.pressure;contact=demand.contact;}
  const nativeSplash=doctrine&&tacticalFields?nativeSplashExposure(p,layout,rr,mobile):null;
  if(nativeSplash)for(let i=0;i<rr.length;i++){
   pressure[i]+=nativeSplash.pressure[i];
   demand.exposure[i].push(...nativeSplash.exposure[i]);
  }
  const globalVolley=doctrine?globalVolleyExposure(p,rr):null;
  if(globalVolley)for(let i=0;i<rr.length;i++){
   pressure[i]+=globalVolley.pressure[i];
   demand?.exposure[i].push(...globalVolley.sites.filter(s=>s.unit===i).map(s=>({route:'global-random-volley',incoming:s.pressure,firstArrival:s.firstArrival})));
  }
  // Ground tile drain starts at deployment, including on otherwise safe tiles.
  for(let i=0;i<rr.length;i++)if(rr[i].terrainDamage>0){pressure[i]+=rr[i].terrainDamage;demand?.exposure[i].push({route:'terrain',incoming:rr[i].terrainDamage,firstArrival:0});}
  let heal=rr.map(()=>0),regen=rr.map(()=>0),healing=null;
  rr.forEach((r,j)=>{
   if(mobile[j])return; // A jumping medic cannot guarantee this fixed line's healing.
   const eligible=rr.map((_,i)=>i).filter(i=>r.healGrid.has(layout[i].key));
   const targets=eligible.filter(i=>i===j||!rr[i].noHeal);
   const importance=targets.map(i=>pressure[i]*(1+Math.log1p(rr[i].dps)/5));
   const sum=importance.reduce((a,v)=>a+v,0)||1;
   const uptime=r.healKind==='damage'?clamp(contact[j]/3,0,1):1;
   targets.forEach((i,k)=>heal[i]+=r.healer*uptime*(importance[k]>0?(r.healCount===Infinity?1:Math.min(1,r.healCount*importance[k]/sum)):0));
   eligible.forEach(i=>regen[i]+=r.regen);
  });
  if(healingAudit){
   const preferences=healingPreferences(p,fp.sources);
   healing=allocateHealing({layout,profiles:rr,pressure,contact,mobile,preferences,phaseContact:demand?.phaseContact,availability,mobileCoverage:doctrine?mobileHealingCoverage(p,fp,layout,rr,mobile,preferences):[],
    importance:cohesion?rr.map((r,i)=>1+Math.min(2,pressure[i]/Math.max(1,r.incoming))):null,doctrine});
   heal=healing.heal;regen=healing.regen;
  }
  const arrivals=rr.map((_,i)=>Math.min(...(demand?.exposure[i]||[]).map(x=>x.firstArrival??firstSpawn)));
  let vital=doctrine?projectVitalSupport({profiles:rr,plan:supportPlan,healing,pressure,contact,arrivals,horizon:maxTime}):null;
  let life=rr.map((r,i)=>vital?vital.life[i]:Math.min(maxTime,r.stats.maxHp/Math.max(1,pressure[i]-heal[i]-regen[i]-(doctrine?r.passiveSelfHps+r.hitSelfHps*clamp(contact[i]/3,0,1):r.selfHps*clamp(contact[i]/3,0,1)))));
  const survival=rr.map((r,i)=>clamp(life[i]/Math.max(8,Math.min(24,r.firstReady+4)),.025,1)*(pressure[i]>r.incoming*.6&&r.oneShotMargin<1?.2:1)*availability[i]);
  let splashPackets=doctrine&&tacticalFields?projectSplashPackets(p,layout,rr,mobile,vital?.death):[];
  let burst=burstAudit?burstSurvival({p,fp,layout,profiles:rr,mobile,heal,regen,reveal,devour,nativeSplashAudit,supportPlan,healing,splashPackets}):null;
  if(burst)survival.forEach((s,i)=>{survival[i]=s*burst.units[i].reliability;});
  let pathProtection=protection?.check(layout,rr,heal.map((h,i)=>h+regen[i]),cohesion?{reveal,stealth,supportPlan,healing}:{});
  if(pathProtection)survival.forEach((s,i)=>{survival[i]=s/(1+pathProtection.risks[i]);});
  // One conservative dependency pass: a fragile support cannot supply full
  // healing/HP inspiration merely because its own recipient looks injured.
  // Keep the mechanical rate separately for inspection; this is not an engine
  // damage/healing multiplier and never changes the final simulator reward.
  if(doctrine&&healing.links.length){
   const sourceReliability=survival.map((v,i)=>Math.max(.1,Math.min(1,v/Math.max(.01,availability[i]))));
   if(sourceReliability.some((v,j)=>v<.999&&healing.links.some(l=>l.source===j))){
    const preferences=healingPreferences(p,fp.sources);
    healing=allocateHealing({layout,profiles:rr,pressure,contact,mobile,preferences,phaseContact:demand?.phaseContact,availability,sourceReliability,mobileCoverage:mobileHealingCoverage(p,fp,layout,rr,mobile,preferences),importance:rr.map((r,i)=>1+Math.min(2,pressure[i]/Math.max(1,r.incoming))),doctrine});
    heal=healing.heal;regen=healing.regen;
    if(supportPlan)supportPlan={...supportPlan,hpLinks:supportPlan.hpLinks.map(l=>({...l,reliability:sourceReliability[l.source],weight:l.weight*sourceReliability[l.source]}))};
    vital=projectVitalSupport({profiles:rr,plan:supportPlan,healing,pressure,contact,arrivals,horizon:maxTime});
    life=rr.map((r,i)=>vital?vital.life[i]:Math.min(maxTime,r.stats.maxHp/Math.max(1,pressure[i]-heal[i]-regen[i]-r.passiveSelfHps-r.hitSelfHps*clamp(contact[i]/3,0,1))));
    splashPackets=doctrine&&tacticalFields?projectSplashPackets(p,layout,rr,mobile,vital?.death):[];
    burst=burstAudit?burstSurvival({p,fp,layout,profiles:rr,mobile,heal,regen,reveal,devour,nativeSplashAudit,supportPlan,healing,splashPackets}):null;
    pathProtection=protection?.check(layout,rr,heal.map((h,i)=>h+regen[i]),{reveal,stealth,supportPlan,healing});
    survival.forEach((_,i)=>{survival[i]=clamp(life[i]/Math.max(8,Math.min(24,rr[i].firstReady+4)),.025,1)*(pressure[i]>rr[i].incoming*.6&&rr[i].oneShotMargin<1?.2:1)*availability[i]*(burst?.units[i].reliability??1)/(1+(pathProtection?.risks[i]||0));});
   }
  }
  const splashAttrition=doctrine&&tacticalFields?splashSequence(p,layout,rr,mobile,{plan:supportPlan,healing}):null;
  if(splashAttrition){
   // Earlier decoys are finite HP buffers. Losing them exposes later targets;
   // the later target's fire/support contribution must fall as well.
   for(let i=0;i<rr.length;i++)if(splashAttrition.death[i]!==null){
    const first=Math.min(...splashAttrition.packets.filter(x=>x.unit===i).map(x=>x.time)),span=Math.max(0,splashAttrition.death[i]-first);
    survival[i]=Math.min(survival[i],clamp(span/Math.max(8,Math.min(24,rr[i].firstReady+4)),.025,1)*availability[i],splashAttrition.outputAvailability[i]*availability[i]);
   }
   splashPackets=splashAttrition.packets;
  }
  if(globalVolley)survival.forEach((v,i)=>{survival[i]=v*Math.max(.1,1-globalVolley.fatalProbability[i]);});
  const cold=fp.sources.map(s=>/寒冷|冻结/.test(JSON.stringify([s.pr,s.def.skill,s.def.talents])));
  const freezeTrigger=g=>g?.effectKey==='act1autochess_gar_event_enemy_abflag_inrange'&&g.bb?.check_ab_flag===16;
  const effective=effectiveBattleTraits(p,layout);
  const frozenReceivers=effective.traits.map(arr=>arr.some(freezeTrigger));
  const indomBb=data.bonds.indomShip?.buffs?.find(b=>b.key==='env_gbuff_new')?.bb||{};
  const continuity=rr.map((r,i)=>outputContinuity(r,{life:life[i],arrival:Number.isFinite(arrivals[i])?arrivals[i]:maxTime,horizon:maxTime,
   eligible:doctrine&&p.active.includes('indomShip')&&fp.sources[i].position==='MELEE'&&!mobile[i],
   probability:(indomBb.base_prob||0)+(indomBb.prob_per_stack||0)*(p.s.layers.indomShip||0)}));
  // Keep genuine base blocking after a redeploy; skill-only extra blocking is
  // unavailable while that skill is warming again (e.g. librators block zero).
  const contactSchedule=doctrine&&tacticalFields&&p.s.contactTriggerSchedule!==false?contactScheduleCollector(rr,mobile,maxTime):null;
  if(contactSchedule?.tracked.length){
   // An uncast skill must not erase its own future trigger enemy in this first
   // pass. Upstream normal attacks/blocks still determine who actually arrives.
   const triggerProfiles=rr.map((r,i)=>contactSchedule.tracked.includes(i)?{...r,uptime:0,firstCast:Infinity,castWindows:[]}:r);
   blockingFlow({p,layout,profiles:triggerProfiles,mobile,life,survival,onVisit:contactSchedule.onVisit});
   rr=contactSchedule.apply();
  }
  const blockingProfiles=rr.map((r,i)=>({...r,skillBlock:r.block+Math.max(0,r.skillBlock-r.block)*continuity[i].skillFactor+Math.min(0,r.skillBlock-r.block)}));
  const blockFlow=doctrine&&tacticalFields?blockingFlow({p,layout,profiles:blockingProfiles,mobile,life,survival}):[];
  const fortressClaims=rr.map((r,i)=>r.fortress?blockFlow.flatMap(f=>f.stations.filter(st=>st.unit===i).flatMap(st=>st.claims||[])):[]);
  const map=new Map(routeKeys.map(k=>[k,{key:k,damage:0,intensity:0,hold:0,freezeOverlap:0,visits:0}]));
  const attackSeconds=rr.map(()=>0),kills=rr.map(()=>0),freezeSeconds=rr.map(()=>0),statusSeconds=rr.map(()=>0),routeReports=[],opportunityCells=rr.map(()=>new Map()),killCells=new Map(),unitHeat=rr.map(()=>new Map());
  let expectedKills=0,wastedControl=0,unsupportedHold=0,sharedHold=0;
  const holdIssues=[],controlSegments=[];
  const inspiredDamage=rr.map(()=>0),inspiredValue=rr.map(()=>0);
  for(const route of p.model.routes){
   let remaining=route.n,elapsed=route.firstSpawn??firstSpawn;
   const stops=cohesion?stopSites(route,layout,blockingProfiles,mobile):null;
   const flow=blockFlow.find(r=>r.routeId===route.id),flowSites=new Map((flow?.stations||[]).map(s=>[s.cell,s]));
   const field=doctrine&&tacticalFields?controlField(route,rr,mobile):null;
   if(field)controlSegments.push(...field.segments.map(s=>({...s,route:route.tiles[0]})));
   const firstContact=rr.map((r,i)=>{const k=route.tiles.findIndex(tile=>r.initial.has(tile)||r.active.has(tile)||stops?.get(tile)?.unit===i);return (route.firstSpawn??firstSpawn)+Math.max(0,k)*route.tileTime;});
   for(const tile of route.tiles){
    const entry=map.get(tile),at=cohesion?(stops.get(tile)?.unit??-1):layout.findIndex(pos=>pos.key===tile);
    const block=at>=0&&!mobile[at]?(stops?.get(tile)?.capacity||0)*availability[at]*(burst?.units[at].reliability??1):0;
    const revealed=reveal.some(set=>set?.has(tile));
    const activeReveal=cohesion?Math.max(0,...rr.map((r,i)=>reveal[i]&&r.active.has(tile)?r.uptime*survival[i]:0)):0;
    const visibleFraction=cohesion?Math.max(revealed?1:activeReveal,Math.min(1,block/Math.max(1,remaining))):(revealed||block>0?1:0);
    const targetable=1-stealth*(1-visibleFraction);
    const coldAt=field?.cells.get(tile)?.cold;
    const inspiredRaw=rr.map(()=>0);
    const raw=rr.map((r,i)=>{
     if(mobile[i])return 0;
     // A coarse first-cast factor, not a full timeline. Never count full off/on
     // damage simultaneously, and honor skill-only air targeting separately.
     const ready=clamp((elapsed+5)/Math.max(1,r.firstReady),.05,1);
     const active=r.contactPhases?(r.contactPhases.get(route.id+'|'+tile)||0):doctrine?phaseAt(r,elapsed,firstContact[i]):r.uptime*ready;
     const counter=at===i&&block>0&&r.counterHit?r.counterHit/Math.max(r.counterInterval,fp.enemy.interval/Math.min(3,block))*active:0;
     const own=cohesion&&at===i&&block>0;
     const engaged=r.fortress&&fortressClaims[i].some(c=>c.start<=elapsed&&c.end>elapsed);
     const off=canAttackCell(r,route,tile,{own,blocked:block>0,engaged})?1-active:0,on=canAttackCell(r,route,tile,{skill:true,own,blocked:block>0,engaged})?active:0;
     if(supportPlan)inspiredRaw[i]=Math.max(0,(r.offDps-withoutInspire[i].offDps)*off+(r.onDps-withoutInspire[i].onDps)*on*continuity[i].skillFactor)*survival[i]*targetable;
     const body=(r.offDps*off+r.onDps*on*continuity[i].skillFactor+counter)*survival[i]*(r.bodyAttackFraction??1);
     const sub=r.substitute,resist=route.enemies.reduce((n,e)=>n+e.n*Math.max(.05,1-e.stats.res/100),0)/Math.max(1,route.n);
     const pulse=!route.fly&&sub?.grid.has(tile)?sub.dps*sub.fraction*resist:0;
     const callback=(extraDamage(r,tile,{fly:route.fly})*(1-active)+extraDamage(r,tile,{skill:true,fly:route.fly})*active*continuity[i].skillFactor)*survival[i];
     return (body+pulse+callback)*targetable*coldDamageFactor(p,i,coldAt?.coldFraction||0);
    });
    const control=Math.max(0,...rr.map((r,i)=>!mobile[i]&&(!tacticalFields||!r.slowField)&&(!route.fly||r.controlAir)&&(r.callbackControlRange||r.supportCover).has(tile)?r.control*survival[i]:0));
    const coldHere=(field?.cells.get(tile)?.cold?.fraction||0)>0;
    const terrainDamage=terrainCell(route,tile)?.damage||0;
    let damage=raw.reduce((a,v)=>a+v,0)+terrainDamage;
    if(block>0)damage+=rr[at].reflectDps*survival[at];
    // Survivors, rather than the entire original wave, reach downstream blockers.
    const hold=block>0?Math.min(life[at]/Math.max(1,remaining/3),block*3.5)*(flowSites.has(tile)?flowSites.get(tile).share:1):0;
    const overlap=rr.filter((r,i)=>frozenReceivers[i]&&r.supportCover.has(tile)).length;
    const useful=damage>route.hp*.025||overlap>0;
    const residence=field?.cells.get(tile)?.extra||0;
    const dwell=terrainDwell(route,tile)*(1+(useful?control:0)*.8)+hold+residence;
    // Attribute the marginal output to inspiration at real path/stop cells.
    // This remains useful guidance when the coarse kill estimate saturates.
    // An unexposed ally facing empty tiles earns zero attack-support credit.
    if(supportPlan)raw.forEach((value,i)=>{
     if(!(value>0&&supportPlan.additions[i].atkFinal>0))return;
     const extra=inspiredRaw[i]*dwell*Math.min(1,remaining);
     inspiredDamage[i]+=extra;inspiredValue[i]+=extra/Math.max(100,route.hp);
    });
    const supporting=raw.reduce((v,x,i)=>v+(i!==at?x:0),0);
    if(doctrine&&tacticalFields&&stops?.has(tile)){
     const issue=holdQuality({p,fp,route,layout,profiles:rr,stop:stops.get(tile),damage,supporting,remaining,survival}),f=flowSites.get(tile);
     if(f){issue.estimatedBlocks=f.blocked;issue.arrivals=f.arrivals;issue.timeoutHeld=f.timeoutHeld;issue.holdSeconds=f.holdSeconds;issue.penalty*=Math.min(1,f.blocked/Math.max(1,route.n))*(1+f.weight);if(!issue.intentional)issue.penalty+=f.timeoutHeld/Math.max(1,route.n)*(issue.pureMedic?4:2)*(1+f.weight);}
     issue.routeId=route.id;holdIssues.push(issue);
    }
    if(!useful){wastedControl+=control*remaining/foeN;if(hold)unsupportedHold+=Math.min(1,hold/8);}
    if(cohesion&&hold>0){
     const shared=clamp(supporting/Math.max(1,route.hp*.035),0,1);
     sharedHold+=shared*Math.min(remaining,3)*Math.min(hold,6)/6/foeN*route.n;
     // A revived isolated tank is not a useful front line merely for being tough.
     if(!shared&&damage<route.hp*.07)unsupportedHold+=Math.min(2,hold/4)*remaining/Math.max(1,route.n);
    }
    const after=remaining*Math.exp(-damage*dwell/Math.max(1,route.hp*1.8));
    killCells.set(tile,(killCells.get(tile)||0)+remaining-after);
    raw.forEach((value,i)=>{
     if(value>0){attackSeconds[i]+=Math.min(3,remaining)*dwell;kills[i]+=(remaining-after)*value/Math.max(1,damage);}
     if(value>0||coldHere&&rr[i].supportCover.has(tile))opportunityCells[i].set(tile,(opportunityCells[i].get(tile)||0)+Math.min(3,remaining)*dwell);
     if(coldHere&&rr[i].supportCover.has(tile))freezeSeconds[i]+=Math.min(2,remaining)*dwell*survival[i];
     if(control&&rr[i].supportCover.has(tile))statusSeconds[i]+=Math.min(2,remaining)*dwell*survival[i];
    });
    entry.damage+=damage;entry.hold+=hold;entry.freezeOverlap+=coldHere?overlap:0;
    const multiplier=(1+(Math.min(3,hold)+residence)/Math.max(1,route.tileTime))*(remaining/Math.max(1,route.n));
    raw.forEach((v,i)=>unitHeat[i].set(tile,(unitHeat[i].get(tile)||0)+v*multiplier));
    entry.intensity+=damage*multiplier;entry.controlResidence=(entry.controlResidence||0)+residence;entry.visits++;
    remaining=after;elapsed+=route.tileTime+Math.min(hold,3);
   }
   expectedKills+=route.n-remaining;routeReports.push({n:route.n,remaining,fly:route.fly});
  }
  if(nativeSplash){const {packets:unused,...sequenceAudit}=splashAttrition||{};nativeSplash.packets=splashPackets;nativeSplash.sequence=splashAttrition?sequenceAudit:null;}
  const execution=contactPlan?contactOpportunity({p,fp,layout,profiles:rr,mobile,heal,regen,reveal,supportPlan,healing,splashPackets,deathTimes:vital?.death||[],enemy:{...fp.enemy,range:rangedReach,stealth}}):null;
  const stack=p.staticGrowth(layout),dynamicByBond={},unknown=new Set(),ammoLayers=[],unitDynamic=rr.map(()=>({}));
  // Preparation and combat share one native per-bond capacity. This is a
  // proposal estimate; event order and the actual gains remain engine-owned.
  const add=(id,n,i=null)=>{if(p.active.includes(id)&&n>0){const value=layerGainRoom((p.s.layers[id]||0)+(stack.gains[id]||0)+(dynamicByBond[id]||0),n);dynamicByBond[id]=(dynamicByBond[id]||0)+value;if(i!==null)unitDynamic[i][id]=(unitDynamic[i][id]||0)+value;}};
  for(let i=0;i<rr.length;i++){
   const gs=effective.traits[i];
   for(const g of gs){
    if(!g||g.eventType!=='IN_BATTLE'||g.effectType!=='ADD_BOND')continue;
    const bb=g.bb||{},ids=split(g.bbStr?.bond_id);if(!ids.some(id=>p.active.includes(id)))continue;
    let events,eventTimes=null;const secs=Math.min(maxTime,attackSeconds[i]);
    if(/consume_ammo/.test(g.effectKey)){
     const donors=ammoContributors(g,i,layout);
     const spent=execution?sharedAmmo(execution,donors,i):(healingAudit?donors.reduce((n,j)=>n+(fp.sources[j].sk.kind==='ammo'?Math.min(maxTime,attackSeconds[j])*rr[j].uptime*continuity[j].skillFactor/Math.max(.1,rr[j].skillStats.interval):0),0):secs*rr[i].uptime*continuity[i].skillFactor/Math.max(.1,rr[i].skillStats.interval));
     eventTimes=execution?ammoEventTimes(execution,donors,i,bb.consume_count||1):null;
     events=eventTimes?eventTimes.length:spent/Math.max(1,bb.consume_count||1);
     if(p.s.mechanismRevision==='v32'&&g.bbStr?.conditionkey==='character_same_row'){
      const row=layout[i].key.split(',')[0],peers=layout.flatMap((pos,j)=>pos.key.split(',')[0]===row?[j]:[]),required=bb.check_count||3;
      const usableUntil=peers.map(j=>vital?.death?.[j]??maxTime).sort((a,b)=>b-a)[required-1]??0;
      if(eventTimes){eventTimes=eventTimes.filter(t=>t<usableUntil);events=eventTimes.length;}
      else events*=Math.min(1,usableUntil/Math.max(1,secs));
     }
     ammoLayers.push({holder:i,name:rr[i].name,donors:donors.map(j=>rr[j].name),donorIndices:donors,spent,events,bonds:ids,consumeCount:bb.consume_count||1});
    }
    else if(/selfkillenemy/.test(g.effectKey))events=kills[i]/Math.max(1,bb.check_cnt||1);
    else if(freezeTrigger(g))events=Math.min(maxTime,freezeSeconds[i])/4*(bb.prob??.6);
    else if(/sleepstun/.test(g.effectKey))events=Math.min(maxTime,statusSeconds[i])/4;
    else if(/onstart/.test(g.effectKey))events=1;
    else {unknown.add(g.effectKey);continue;}
    const amplifiers=[...p.summary(layout).relations,...effective.amplifiers].filter(x=>x.type==='battleAmplifier'&&x.target===i);
    const base=bb.bond_add_count||0,cap=bb.max_add_count_per_battle??Infinity;
    // The original engine caps the target's base gains; 魔王's hook addition
    // does not consume that cap. Only events that still fire can be amplified.
    const fired=base>0?Math.min(events,Math.ceil(cap/base)):events;
    const amplifierTotal=weight=>{const groups=new Map();for(const x of amplifiers){const key=x.stackKey??(i+':'+(x.extra||1));groups.set(key,Math.max(groups.get(key)||0,(x.extra||1)*weight(x)));}return [...groups.values()].reduce((a,b)=>a+b,0);};
    const extra=eventTimes?eventTimes.slice(0,fired).reduce((n,t)=>n+amplifierTotal(x=>execution.units[x.source].alive[t]?1:0),0):fired*amplifierTotal(x=>Math.min(1,(vital?.death?.[x.source]??maxTime)/maxTime));
    ids.forEach(id=>add(id,Math.min(events*base,cap)+extra,i));
   }
  }
  if(members.length){const eaten=new Set(devour.flatMap(d=>d.ancestors));add('egirShip',[...eaten].reduce((v,i)=>v+p.recs[i].tier,0));}
  const dynamic=Object.values(dynamicByBond).reduce((a,n)=>a+n,0);
  const grid=[...map.values()].map(x=>({...x,damage:x.damage/x.visits,intensity:x.intensity/x.visits,hold:x.hold/x.visits,controlResidence:(x.controlResidence||0)/x.visits,freezeOverlap:x.freezeOverlap/x.visits}));
  // One enemy's passage through several rear positions is not several separate
  // waves of bad blocking. Share each lane's risk across its actual hold work.
  const holdGroups=p.model.routes.map(route=>{
   const sites=holdIssues.filter(s=>s.routeId===route.id),work=sites.reduce((n,s)=>n+(s.holdSeconds||0),0);
   const penalty=sites.reduce((n,s)=>n+s.penalty*(work>0?(s.holdSeconds||0)/work:0),0);
   return {route:route.tiles[0],holdSeconds:work,penalty};
  });
  const holdAudit={sites:holdIssues,groups:holdGroups,rawPenalty:holdIssues.reduce((n,s)=>n+s.penalty,0),penalty:holdGroups.reduce((n,s)=>n+s.penalty,0)};
  const controlAudit=doctrine&&tacticalFields?controlReleaseRisk({p,profiles:rr,layout,mobile}):null;
  const pushAudit=doctrine&&tacticalFields?pushTowardExitRisk({p,fp,profiles:rr,layout}):null;
  const warnings=[];
  if(burst)for(const u of burst.units)if(u.risk>.5)warnings.push(`${u.name}：短时间集中承伤可能超过血量缓冲，回复量不能保证可靠阻挡`);
  continuity.forEach((c,i)=>{if(c.skillFactor<.7)warnings.push(`${rr[i].name}：不屈重新部署会打断技能并重新暖机，不能按持续技能输出估值`);});
  const importance=Math.max(1,...rr.map(r=>r.dps));
  rr.forEach((r,i)=>{if(r.dps>importance*.4&&survival[i]<.55)warnings.push(`${r.name}：主输出承伤／启动风险`);if(r.healKind==='damage'&&contact[i]===0)warnings.push(`${r.name}：伤害转治疗缺少接敌`);});
  if(stealth&&routeReports.some(r=>r.remaining>r.n*.35))warnings.push('隐匿路线仍可能缺少反隐与火力重合');
  if(wastedControl>.25)warnings.push('控制可能把敌人留在有效火力／叠层范围外');
  if(pathProtection)for(const route of pathProtection.routes)for(const d of route.danger.filter(d=>d.risk>.6))warnings.push(`路线 ${route.id}：${d.name} 在${d.beforeZone?'有效交战前':'接战时'}有${d.kind}风险`);
  if(healing)for(const h of healing.links.filter(x=>x.valueSign<0))warnings.push(`${rr[h.source].name} 治疗 ${rr[h.target].name}，可能干扰不屈倒地叠层`);
  if(doctrine)for(const h of healing.forbiddenCoverage)warnings.push(`${rr[h.source].name} 的${h.mobilePossible?'突袭潜在落点治疗范围可能':'治疗范围'}覆盖不屈挂件 ${rr[h.target].name}${h.globalOnly?'（全局回复，无法靠转向消除）':''}`);
  if(doctrine)for(const h of healing.coverage)if(h.value<.1)warnings.push(`${rr[h.source].name}：缺少对承伤队友的有效治疗覆盖，请复核`);
  if(cohesion&&unsupportedHold>1)warnings.push('存在停怪处缺少输出支援的估计风险（含复活后的阻挡）');
  for(const s of holdIssues.filter(s=>s.penalty>0))warnings.push(`${s.name}：${s.reason}，停怪格 ${s.cell}，预计处理一只敌人需 ${Math.round(Math.min(999,s.secondsToKill))} 秒`);
  if(controlAudit?.penalty>.5)warnings.push('范围控制入口可能在主要火力外堆怪，技能结束有集中冲阵风险');
  if(pushAudit?.penalty>.1)warnings.push('位移可能将轻量敌人送向蓝门或移出有效火力；请复核牵引／推动落点');
  if(nativeSplash?.penalty>.1)warnings.push('原生溅射攻击可能同时波及输出／辅助，请检查诱饵与相邻地块');
  const bombing=doctrine?bombExposure(p,layout,rr):null;
  if(bombing?.penalty>0)warnings.push('空中投弹可能同时波及多名重要干员，请检查首个投弹位置');
  const support=supportPlan?{links:supportPlan.links.map(l=>({...l,sourceName:rr[l.source].name,targetName:rr[l.target].name})),hpLinks:supportPlan.hpLinks,redistribution:supportPlan.redistribution,vital,
   units:rr.flatMap((r,i)=>fp.sources[i].pr.auraRatio?[{source:i,name:r.name,skillId:r.skillId,atk:r.skillStats.atk,firstReady:r.firstReady,uptime:r.uptime,availability:availability[i],regenOn:r.healPhases.find(h=>h.kind==='regen'&&h.contactPhase==='on')?.rate||0}]:[]),
   marginalDamage:inspiredDamage,value:inspiredValue.reduce((n,v)=>n+Math.log1p(v),0),
   limitation:'Own range only; averaged uptime and revival availability. Sea extension is resolved by the original simulator, not assumed permanent.'}:null;
  const stackCells=new Map(),stackingUnits=unitDynamic.map((gains,i)=>({unit:i,gains,value:Object.entries(gains).reduce((n,[b,v])=>n+v*(p.s.weights.bonds?.[b]??p.s.weights.layer),0)}));
  for(const u of stackingUnits){const donors=ammoLayers.find(a=>a.holder===u.unit)?.donorIndices||[u.unit],cells=new Map();for(const j of donors)for(const [tile,n] of opportunityCells[j])cells.set(tile,(cells.get(tile)||0)+n);const total=[...cells.values()].reduce((n,v)=>n+v,0);if(total)for(const [tile,n] of cells)stackCells.set(tile,(stackCells.get(tile)||0)+u.value*n/total);}
  const stackingHeat=[...new Set([...killCells.keys(),...stackCells.keys()])].map(key=>({key,layerValue:stackCells.get(key)||0,combatValue:4*(killCells.get(key)||0),combinedValue:4*(killCells.get(key)||0)+(stackCells.get(key)||0)}));
  const out={calculationVersion:'terrain-fields-60',environment:{...p.model.environment,routes:p.model.routes.map(r=>({start:r.start,fly:r.fly,n:r.n,...r.environment})),limitation:'Stationary ally mire uses its mean ramp; enemy effects follow the unblocked route. Holding can deepen mire further. Infection child cleanup and special transformations remain resolved by native simulation.'},unitHeat:unitHeat.map((m,unit)=>({unit,cells:[...m].map(([key,intensity])=>({key,intensity:intensity/Math.max(1,map.get(key).visits)}))})),routeGeometry:p.model.routes.map(r=>({id:r.id,start:r.start,end:r.end,fly:r.fly,routeIndices:r.routeIndices,polyline:r.polyline,tiles:r.tiles})),blockFlow,stackingHeat,stackingUnits,relations:p.summary(layout).relations,lanePressure:p.model.lanePressure,value:expectedKills-wastedControl-unsupportedHold*(cohesion?1.5:.2)+(cohesion?sharedHold*.3:0),dynamic,dynamicByBond,static:stack.value,gains:stack.gains,talentTriggers:stack.talentTriggers||[],talentReward:stack.talentReward||0,grid,globalVolley,pathProtection,healing,bombing,nativeSplash,holdAudit,controlAudit,pushAudit,controlSegments,support,burst,ammoRequirements:ammoLayers,
   execution:execution?{...execution,units:execution.units.map(({ammo,alive,...u})=>u),ammoLayers}:null,
   effectiveTraitIds:effective.traits.map(gs=>gs.map(g=>g.garrisonId)),
   outputContinuity:continuity,cohesion:cohesion?{stops:demand.stops,exposure:demand.exposure,sharedHold,unsupportedHold,availability}:null,
   hotspots:[...grid].sort((a,b)=>b.intensity-a.intensity).slice(0,4),warnings,unknown:[...unknown],routeReports,
   units:rr.map((r,i)=>({name:r.name,key:layout[i].key,dir:layout[i].dir,skillId:r.skillId,selfSelect:r.selfSelect,extraOff:r.extraOff?{ground:[...r.extraOff.ground],air:[...r.extraOff.air]}:null,extraOn:r.extraOn?{ground:[...r.extraOn.ground],air:[...r.extraOn.air]}:null,callbackControlRange:[...r.callbackControlRange||[]],terrain:r.terrain,skillTerrain:r.skillTerrain,terrainDamage:r.terrainDamage,offDps:r.offDps,onDps:r.onDps,slowField:r.slowField,procDps:r.procDps,ammo:r.ammo,baseAir:r.baseAir,skillAir:r.skillAir,callbackAirControl:r.callbackAirControl,baseBlockFly:r.baseBlockFly,skillBlockFly:r.skillBlockFly,baseLiftoff:r.baseLiftoff,skillLiftoff:r.skillLiftoff,triggerRule:r.triggerRule,triggerOpportunity:r.triggerOpportunity,firstCast:Number.isFinite(r.firstCast)?r.firstCast:null,conditionalBlockedRange:[...r.conditionalBlockedRange||[]],coldEffects:r.coldEffects,firstReady:r.firstReady,uptime:r.uptime,life:life[i],survival:survival[i],pressure:pressure[i],heal:heal[i],regen:regen[i],conditionalHealer:r.healKind==='damage',devour:devour[i],baseRange:[...r.initial],skillRange:[...r.active],reveal:reveal[i]?[...reveal[i]]:[],persistentReveal:!!reveal[i],taunt:r.stats.taunt||0,skillTaunt:r.skillStats.taunt||0,noHeal:r.noHeal,block:r.block,skillBlock:r.skillBlock})),
   autoTriggerSchedule:rr.flatMap((r,i)=>r.castWindows?[{unit:i,name:r.name,triggerRoutes:r.triggerRoutes,casts:r.castWindows,approximate:true}]:[]),
   limitation:'2-D proposal estimate; approximate timing, survival and event opportunities. Devour graph stats follow the engine; devour deaths/redeploy and all final rewards are decided by full simulation.'};
  if(cache.size>3500){cache.clear();profileCache.clear();}cache.set(key,out);profileCache.set(key,rr);return out;
 }
 const contract=layout=>terminalContract({p,fp,members},layout);
 const admissible=layout=>{if(!doctrine)return true;const t=contract(layout);return t.valid&&t.terminalOkay;};
 const layerValue=g=>Object.entries(g).reduce((n,[id,v])=>n+v*(p.s.weights.bonds?.[id]??p.s.weights.layer),0);
 const scoreParts=(layout,weight=4)=>{if(!admissible(layout))return {illegal:-Infinity};const a=analyze(layout);return {
  prepLayers:layerValue(a.gains),talentTriggers:a.talentReward||0,relationProxy:2*p.summary(layout).battleProxy,
  battleLayers:layerValue(a.dynamicByBond),combat:weight*a.value,
  pathProtection:-(a.pathProtection?.penalty||0)*12,
  healing:a.healing?2*a.healing.useful-10*a.healing.harmful:0,
  healingCoverage:doctrine?4*a.healing.coverage.reduce((n,x)=>n+x.value,0):0,
  support:doctrine?8*(a.support?.value||0):0,
  burst:burstAudit?-8*a.burst.penalty:0,
  contact:contactPlan?a.execution.units.reduce((v,u)=>v+4*Math.log1p(u.damage/Math.max(100,p.model.routes.reduce((n,r)=>n+r.hp,0)/Math.max(1,p.model.routes.length)))+Math.min(3,u.sideSeconds/5),0):0,
  forbiddenHealing:doctrine?-8*a.healing.forbiddenCoverage.filter(h=>!h.globalOnly).reduce((n,h)=>n+(h.mobilePossible?.5:1),0):0,
  unservedHealing:doctrine?-4*a.healing.unserved.reduce((n,x)=>n+x.fraction,0):0,
  bombing:doctrine?-3*a.bombing.penalty:0,unsupportedHold:doctrine?-12*a.holdAudit.penalty:0,
  controlRelease:doctrine?-8*(a.controlAudit?.penalty||0):0,pushRisk:doctrine?-4*(a.pushAudit?.penalty||0):0,
  splash:doctrine?-14*(a.nativeSplash?.penalty||0):0,pushValue:doctrine?4*(a.pushAudit?.value||0):0,
 };};
 const score=(layout,weight=4)=>Object.values(scoreParts(layout,weight)).reduce((n,v)=>n+v,0);
 const profilesAt=layout=>{analyze(layout);return profileCache.get(signature(layout));};
 return {p,fp,members,analyze,profilesAt,score,scoreParts,cohesion,doctrine,contactPlan,burstAudit,admissible,contract};
}

// Structural Aegir proposals: a trunk and two sibling leaves, with alternative
// terminal identities and geometry. Not a mandatory topology or named formation.
function treeSeeds(ep,base,count){
 if(ep.members.length<3)return [];
 const rand=rng(56137),p=ep.p,legal=p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
 const ranked=ep.members.slice().sort((a,b)=>{
  const x=ep.fp.profile(a,base[a],false),y=ep.fp.profile(b,base[b],false);
  return x.onDps/Math.max(1,x.skillStats.atk)-y.onDps/Math.max(1,y.skillStats.atk);
 });
 const out=[];
 for(let trial=0;trial<count*15&&out.length<count;trial++){
  const order=ranked.slice();if(trial%3===1)[order[order.length-2],order[1]]=[order[1],order[order.length-2]];
  const l=structuredClone(base),used=new Set(l.filter((_,i)=>!ep.members.includes(i)).map(x=>x.key));
  let okay=true;
  for(let k=0;k<order.length;k++){
   const i=order[k],parent=k===order.length-1?order[k-2]:order[k-1];
   const opts=p.choices[i].filter(pos=>!used.has(pos.key)&&(k===0||frontOf(...xy(pos.key),pos.dir).join(',')===l[parent].key));
   if(!opts.length){okay=false;break;}l[i]=opts[Math.floor(rand()*opts.length)];used.add(l[i].key);
  }
  if(okay&&l.every((x,i)=>legal[i].has(x.key+':'+x.dir)))out.push(l);
 }return out;
}

export function engagementProposals(ep,initial,{count=4,sweeps=1}={}){
 const p=ep.p,seeds=[...new Map([...initial,...(ep.cohesion?leafFirstSeeds(ep,initial[0],20):treeSeeds(ep,initial[0],10))].map(l=>[signature(l),l])).values()];
 const ranked=seeds.filter(l=>ep.admissible(l)).map(l=>({l,v:ep.score(l)})).sort((a,b)=>b.v-a.v),out=[],audit=[];
 if(!ranked.length)throw Error('No admissible connected-tree candidate');
 for(let k=0;k<count;k++){
  const start=ranked[k%Math.min(4,ranked.length)].l,weight=[2,5,10,4][k%4];
  // Preserve the attained static stacking of each seed. Dynamic stacking remains
  // explicitly scored throughout repair; final real reward can reject this prior.
  // Once a leaf-first seed chose the terminals, trunk repair must not silently
  // consume/move them and turn the proposal back into a different single chain.
  const fixedLeaves=ep.cohesion&&ep.members.length?ep.members.filter(i=>!ep.analyze(start).units.some(u=>u.devour.ancestors.includes(i))):[];
  const working={...p,choices:p.choices.map((cc,i)=>fixedLeaves.includes(i)?[start[i]]:cc)};
  const preserve=l=>fixedLeaves.every(i=>l[i].key===start[i].key&&l[i].dir===start[i].dir&&!ep.analyze(l).units.some(u=>u.devour.ancestors.includes(i)));
  const floor=stackValue(p,start)-(ep.cohesion?[0,0,2,4][k%4]:0),adapter={p:working,proxy:()=>({...working,score:l=>preserve(l)?ep.score(l,weight):-Infinity})};
  const result=flexibleRepair(adapter,start,{floor,sweeps});
  const final=ep.cohesion?combatPairRepair(ep,result.layout,floor,weight,preserve):result.layout;
  out.push(final);audit.push({floor,tested:result.tested,staticValue:stackValue(p,final)});
 }
 return {layouts:[...new Map([...out,...ranked.slice(0,2).map(x=>x.l)].map(l=>[signature(l),l])).values()],audit};
}

// Coupled displacement lets a tank and its fire/healing support cross a plateau
// together. Stacking is still checked for EVERY proposal, not repaired afterwards.
function combatPairRepair(ep,start,floor,weight,preserve=()=>true){
 const p=ep.p,legal=p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
 let cur=start,value=ep.score(cur,weight);
 for(let i=0;i<cur.length;i++)for(let j=i+1;j<cur.length;j++){
  const rr=ep.analyze(cur).units;
  if(!rr[i].block&&!rr[j].block&&!rr[i].conditionalHealer&&!rr[j].conditionalHealer)continue;
  for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
   const l=cur.map((pos,k)=>k===i||k===j?{key:xy(pos.key).map((v,q)=>v+(q===0?dr:dc)).join(','),dir:pos.dir}:pos);
   if(new Set(l.map(x=>x.key)).size!==l.length||!l.every((pos,k)=>legal[k].has(pos.key+':'+pos.dir))||stackValue(p,l)<floor-1e-8)continue;
   if(!preserve(l))continue;const v=ep.score(l,weight);if(v>value){cur=l;value=v;}
  }
 }return cur;
}

