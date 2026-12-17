import {extraDamage,phaseDps} from './selfselect-kits.mjs';
import {activeSeconds,contactCastWindows} from './kit-timing.mjs';
import {stopSites} from './combat-geometry.mjs';
import {data} from './environment.mjs';
// First adapters with spatially separate callback damage. Their future vortex
// or travelling sword is never evidence for the owner's auto-cast condition.
export const needsContactSchedule=r=>r.timing&&!r.attackRecovery&&['skchr_clemnt_2','skchr_chen3_3'].includes(r.skillId);
export function triggerContact(r,i,{route,cell,own},profiles){
 if(own===i)return true;
 if(route.fly&&!r.baseAir&&!r.triggerAir)return false;
 const grid=['ACTIVE_RANGE','SKILL_RANGE','CUSTOM_RANGE'].includes(r.triggerRule)?r.triggerRange:r.initial;
 if(!grid.has(cell))return false;
 return own>=0||!route.enemies?.length||route.enemies.some(e=>!data.enemies[e.key]?.acTypes?.includes('INVISIBLE'))||profiles.some(q=>q.passiveReveal&&(q.baseReveal||q.initial).has(cell));
}
export function contactScheduleCollector(profiles,mobile=[],horizon=90){
 const tracked=profiles.flatMap((r,i)=>needsContactSchedule(r)&&!mobile[i]?[i]:[]),windows=profiles.map(()=>[]),visits=new Map();
 return {tracked,onVisit(v){
  const key=v.route.id+'|'+v.cell;if(!visits.has(key))visits.set(key,[]);visits.get(key).push({start:v.start,end:v.end});
  for(const i of tracked)if(triggerContact(profiles[i],i,v,profiles))windows[i].push({start:v.start,end:v.end,route:v.route.id,cell:v.cell,own:v.own===i});
 },apply(){
  return profiles.map((r,i)=>{
   if(!tracked.includes(i))return r;
   const castWindows=contactCastWindows(r,windows[i],horizon),firstCast=castWindows[0]?.start??Infinity,uptime=castWindows.reduce((n,w)=>n+w.end-w.start,0)/horizon;
   // The combat guide otherwise samples only the FIRST arrival on a route.
   // Delayed casts must be valued against later enemies actually held there.
   const contactPhases=new Map([...visits].map(([key,vs])=>{let total=0,active=0;for(const v of vs){total+=v.end-v.start;for(const w of castWindows)active+=Math.max(0,Math.min(v.end,w.end)-Math.max(v.start,w.start));}return [key,total>0?Math.min(1,active/total):0];}));
   const coverage=new Map([...new Set([...r.initial,...r.active,...r.extraOff?.ground?.keys()||[],...r.extraOn?.ground?.keys()||[]])].map(k=>[k,(r.initial.has(k)?r.offDps*(1-uptime):0)+(r.active.has(k)?r.onDps*uptime:0)+extraDamage(r,k)*(1-uptime)+extraDamage(r,k,{skill:true})*uptime]));
   return {...r,castWindows,contactPhases,firstCast,uptime,coverage,control:r.control*(r.uptime>0?uptime/r.uptime:0),triggerOpportunity:castWindows.length>0,triggerRoutes:[...new Set(windows[i].map(w=>w.route))],dps:phaseDps(r,uptime)};
  });
 }};
}
// A ready skill is not an active skill. These are possible trigger windows from
// the actual public paths, not a guarantee that a particular enemy survives.
export function applySkillOpportunities(p,profiles,layout){
 const horizon=p.s.wave.timeLimit||90,stops=p.model.routes.map(rt=>({rt,sites:stopSites(rt,layout,profiles)}));
 const result=profiles.map((r,i)=>{
  if(!r.timing)return {...r,firstCast:r.firstReady,triggerOpportunity:true};
  const rule=r.damageTrigger?'TAKE_DAMAGE':r.triggerRule||'DEFAULT',windows=[];
  if(['SP_FULL','ALWAYS'].includes(rule)||r.triggerHeal||r.triggerAllies||r.healer>0||r.regen>0)windows.push({at:0,reason:'ready-or-ally-need'});
  else if(!['NEVER','MANUAL'].includes(rule))for(const {rt,sites} of stops){
   const unfiltered=rule==='SKILL_RANGE'||rule==='CUSTOM_RANGE',grid=['ACTIVE_RANGE','SKILL_RANGE','CUSTOM_RANGE'].includes(rule)?r.triggerRange:r.initial;
   const eligible=unfiltered||!rt.fly||r.baseAir||r.triggerAir;
   const visible=cell=>rule==='SKILL_RANGE'||rt.enemies?.some(e=>!data.enemies[e.key]?.acTypes?.includes('INVISIBLE'))||!rt.enemies?.length||profiles.some(q=>q.passiveReveal&&q.initial.has(cell))||sites.has(cell);
   const own=[...sites.values()].filter(s=>s.unit===i&&(!rt.fly||!r.skillLiftoff||s.offCapacity>0)).map(s=>s.cell);
   const k=rt.tiles.findIndex(cell=>rule==='TAKE_DAMAGE'?own.includes(cell):eligible&&grid.has(cell)&&visible(cell)||own.includes(cell));
   if(k>=0)windows.push({at:(rt.firstSpawn||0)+k*rt.tileTime,route:rt.id,key:rt.tiles[k],reason:own.includes(rt.tiles[k])?'own-block':'trigger-grid'});
   if(rule==='TAKE_DAMAGE'&&rt.ranged>0){const pos=layout[i].key.split(',').map(Number),j=rt.tiles.findIndex(cell=>{const q=cell.split(',').map(Number);return Math.hypot(q[0]-pos[0],q[1]-pos[1])<=(rt.range||0)+.25;});if(j>=0)windows.push({at:(rt.firstSpawn||0)+j*rt.tileTime,route:rt.id,key:rt.tiles[j],reason:'enemy-shot'});}
  }
  const firstContact=Math.min(Infinity,...windows.map(w=>w.at)),firstCast=Number.isFinite(firstContact)?Math.max(r.firstReady+(r.attackRecovery?firstContact:0),firstContact):Infinity;
  const uptime=Number.isFinite(firstCast)?activeSeconds(firstCast,r.duration,r.cooldown,horizon)/horizon:0;
  const active=new Set(r.active),conditionalBlockedRange=new Set();
  if(r.alliedBlockedRange&&Number.isFinite(firstCast))for(const {rt,sites} of stops)if(!rt.fly||r.skillAir)for(const s of sites.values()){active.add(s.cell);conditionalBlockedRange.add(s.cell);}
  const coverage=new Map([...new Set([...r.initial,...active])].map(key=>[key,(r.initial.has(key)?r.offDps*(1-uptime):0)+(active.has(key)?r.onDps*uptime:0)]));
  for(const k of new Set([...r.extraOff?.ground?.keys()||[],...r.extraOn?.ground?.keys()||[]]))coverage.set(k,(coverage.get(k)||0)+extraDamage(r,k)*(1-uptime)+extraDamage(r,k,{skill:true})*uptime);
  const healPhases=r.healPhases?.map(h=>({...h,weight:h.contactPhase==='off'?1-uptime:h.contactPhase==='on'?h.weight*(r.uptime>0?uptime/r.uptime:0):h.weight}));
  return {...r,firstCast,uptime,active,originalActive:r.active,coverage,healPhases,conditionalBlockedRange,triggerOpportunity:Number.isFinite(firstCast),triggerWindows:windows,dps:r.selfSelect?phaseDps(r,uptime):r.offDps*(1-uptime)+r.onDps*uptime};
 });
 return result;
}
