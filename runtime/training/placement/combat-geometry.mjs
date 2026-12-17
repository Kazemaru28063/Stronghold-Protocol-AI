// Generic preparation geometry: no covenant IDs or character-name preferences.
// A 0.7071 ground block radius reaches the preceding path cell; range selection
// rounds the enemy's position. The holder can attack its own blocked target.
const coordinates=new Map();
import {routeIncoming} from './review-web/native-lanes.mjs';
import {firstGroundContact} from './route-contact.mjs';
import {terrainDwell,terrainCell} from './terrain-guidance.mjs';
import {coldResidence} from './control-opportunity.mjs';
import {BLOCK_RADIUS_SQ,ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
const xy=k=>{if(!coordinates.has(k))coordinates.set(k,Object.freeze(k.split(',').map(Number)));return coordinates.get(k);};
const distance=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
export function stopSites(route,layout,profiles,mobile=[]){
 const sites=new Map();
 if(route.enemies?.length&&route.enemies.every(e=>e.unblockable))return sites;
 layout.forEach((p,i)=>{
  const k=route.tiles.indexOf(p.key),r=profiles[i];
  const nominalOff=route.fly?(r.baseBlockFly?r.block:0):(r.baseLiftoff?0:r.block),nominalOn=route.fly?(r.skillBlockFly?r.skillBlock:0):(r.skillLiftoff?0:r.skillBlock);
  // Some native enemies consume 3/4 FREE block slots. A block-1 medic or
  // guard is not an interception point for them. For a mixed route retain the
  // eligible share; heavy units also occupy multiple slots, rather than one.
  const effective=nominal=>{if(!route.enemies?.length)return nominal;const eligible=route.enemies.filter(e=>!e.unblockable&&nominal>=(e.blockWeight??1)),n=eligible.reduce((n,e)=>n+e.n,0),work=eligible.reduce((n,e)=>n+e.n*(e.blockWeight??1),0);return work>0?nominal*n/Math.max(1,route.n)*n/work:0;};
  const off=effective(nominalOff)*(r.blockAvailability??1),on=effective(nominalOn)*(r.blockAvailability??1),capacity=off*(1-r.uptime)+on*r.uptime;
  if(mobile[i]||capacity<=0)return;
  const contact=route.polyline&&(route.fly||!route.blockable||route.blockable.has(p.key))?firstGroundContact(route.polyline,p.key,route.fly?BLOCK_RADIUS_SQ.fly:BLOCK_RADIUS_SQ.ground):null;
  if(route.polyline?!contact:k<0)return;
  const at=contact?route.tiles.indexOf(contact.cell):Math.max(0,k-1),cell=route.tiles[at];if(at<0)return;
  // Competing adjacent blockers are resolved by distance in the engine. Preserve
// the earlier claimant as a conservative first-stop approximation.
  const value={unit:i,cell,overflow:p.key,index:at,capacity,offCapacity:off,onCapacity:on,airBlock:!!route.fly,...(contact?{contact:contact.point,distance:contact.distance,offCenter:k<0}:{} )};
  if(!sites.has(cell))sites.set(cell,value);
  else{const old=sites.get(cell);if((value.distance??Infinity)<(old.distance??Infinity)){value.alternates=[old,...old.alternates||[]];delete old.alternates;sites.set(cell,value);}else(old.alternates??=[]).push(value);}
 });
 return sites;
}

// Conditional worldwide support (Fartooth S2) is a separate target predicate:
// sharing a square with somebody else's blocked enemy is not sufficient.
export function canAttackCell(r,route,tile,{skill=false,own=false,blocked=false,engaged=false}={}){
 if(route.fly&&!(skill?r.skillAir:r.baseAir))return false;
 if(own)return true;
 // A fortress already holding an enemy selects only its blocked targets in
 // native acquireTargets. The local engine still resolves their splash; do not
 // invent a single-target damage nerf here or allow simultaneous distant fire.
 if((skill?(r.skillFortress??r.fortress):(r.baseFortress??r.fortress))&&engaged)return false;
 if(!skill)return r.initial.has(tile);
 if(!r.active.has(tile))return false;
 return !r.conditionalBlockedRange?.has(tile)||r.originalActive?.has(tile)||blocked;
}

export function routeDemand({routes,layout,profiles,mobile,enemy,reveal=[],doctrine=false}){
 const pressure=profiles.map(()=>0),contact=profiles.map(()=>0),phaseContact=profiles.map(()=>({off:0,on:0}));
 const exposure=profiles.map(()=>[]),allStops=[];
 const total=Math.max(1,routes.reduce((v,r)=>v+(r.n||0),0));
 const aggro=(a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0];
 for(const rt of routes){
  if(!(rt.n>0))continue;
  const stops=stopSites(rt,layout,profiles,mobile),weight=(rt.n||0)/total;
  const typicalSpawn=rt.arrivals?.length?rt.arrivals.slice().sort((a,b)=>a-b)[Math.floor(rt.arrivals.length/2)]:(rt.firstSpawn||0);
  allStops.push(...[...stops.values()].flatMap(s=>[s,...s.alternates||[]]).map(s=>({...s,route:rt.tiles[0],weight})));
  let remaining=1;const local=profiles.map(()=>0),arrivals=profiles.map(()=>Infinity),window=profiles.map(()=>({off:0,on:0}));
  for(const tile of rt.tiles){
   const stop=stops.get(tile),holding=stop?profiles[stop.unit]:null;
   const dwell=terrainDwell(rt,tile)+(stop?Math.min(8,holding.stats.maxHp/Math.max(1,routeIncoming(rt,holding,holding.incoming,tile)*1.5),stop.capacity*3):0);
   // Blocking reveals the held enemies only, not the entire invisible wave.
   const revealed=reveal.some(s=>s?.has(tile))?1:stop?Math.min(1,stop.capacity/Math.max(1,(rt.n||1)*remaining)):0;
   const visible=1-(enemy.stealth||0)*(1-revealed);
   let fire=terrainCell(rt,tile)?.damage||0;
   profiles.forEach((r,i)=>{
    if(mobile[i])return;
    const own=stop?.unit===i,off=canAttackCell(r,rt,tile,{own,blocked:!!stop}),on=canAttackCell(r,rt,tile,{skill:true,own,blocked:!!stop});
    fire+=((off?r.offDps*(1-r.uptime):0)+(on?r.onDps*r.uptime:0))*visible;
    if(off)window[i].off+=dwell*remaining*visible;
    if(on)window[i].on+=dwell*remaining*visible;
   });
   const ranged=rt.ranged??enemy.ranged,reach=rt.range??enemy.range,arrival=(rt.firstSpawn??0)+rt.tiles.indexOf(tile)*rt.tileTime;
   // Sustained incoming is reduced by actual eligible control; opening burst
   // packets remain a separate HP-buffer check and are not paid for by HPS.
   const frozen=doctrine?coldResidence(rt,profiles,tile,typicalSpawn+rt.tiles.indexOf(tile)*rt.tileTime,mobile).fraction:0,attackFraction=Math.max(.1,1-frozen);
   if(stop){const i=stop.unit;local[i]=Math.max(local[i],routeIncoming(rt,profiles[i],profiles[i].incoming,tile)*Math.min(2.5,stop.capacity,rt.peak6||rt.n)*remaining*(1-ranged)*attackFraction);if(local[i]>0)arrivals[i]=Math.min(arrivals[i],arrival);}
   if(ranged>0){
    const candidates=profiles.flatMap((r,i)=>!mobile[i]&&(!doctrine||!r.stats.flags?.stealth&&!r.stats.flags?.camou||stop?.unit===i)&&distance(tile,layout[i].key)<=reach+ALLY_COLLIDER_RADIUS?[i]:[]).sort(aggro);
    const first=candidates.includes(stop?.unit)?stop.unit:candidates[0];
    if(first!==undefined){
     local[first]=Math.max(local[first],routeIncoming(rt,profiles[first],profiles[first].incoming,tile)*ranged*remaining*attackFraction);
     arrivals[first]=Math.min(arrivals[first],arrival);
     const second=candidates.find(i=>i!==first);
     if(second!==undefined&&profiles[first].stats.maxHp/Math.max(1,profiles[first].incoming)<6)
      local[second]=Math.max(local[second],profiles[second].incoming*enemy.ranged*.5*remaining);
    }
   }
   remaining*=Math.exp(-fire*dwell/Math.max(1,rt.hp*1.8));
  }
  for(let i=0;i<profiles.length;i++){
   // Do not dilute a light lane's incoming damage by the other gate's count.
   pressure[i]+=local[i];
   phaseContact[i].off+=Math.min(3,window[i].off/2)*weight;
   phaseContact[i].on+=Math.min(3,window[i].on/2)*weight;
   if(local[i]>0)exposure[i].push({route:rt.tiles[0],incoming:local[i],firstArrival:arrivals[i]});
  }
 }
 profiles.forEach((r,i)=>{contact[i]=phaseContact[i].off*(1-r.uptime)+phaseContact[i].on*r.uptime;});
 return {pressure,contact,phaseContact,exposure,stops:allStops};
}
