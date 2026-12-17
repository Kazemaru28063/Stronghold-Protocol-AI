// Mechanical capability adapters, not operator-name rewards. Native combat is
// authoritative. Extra damage stays spatially separate from ordinary attacks.
export const selfSelectSkills=new Set(['skchr_wang_3','skchr_clemnt_2','skchr_chen3_3','skchr_mantra_1']);
const vec={UP:[1,0],RIGHT:[0,1],DOWN:[-1,0],LEFT:[0,-1]},xy=k=>k.split(',').map(Number);
const cross=[[0,0],[1,0],[-1,0],[2,0],[-2,0],[0,1],[0,-1],[0,2],[0,-2]],sides=[[1,0],[0,1],[-1,0],[0,-1]];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function stoneSite({owner,active,legal,walkable,occupied=new Set(),routes=[]}){
 let best=null;
 for(const key of legal){if(occupied.has(key)||key===owner.key)continue;const [r,c]=xy(key),free=sides.map(([a,b])=>`${r+a},${c+b}`).filter(k=>!occupied.has(k)&&k!==owner.key&&(legal.has(k)||walkable.has(k)));
  if(!free.length)continue;const cover=new Set(cross.map(([a,b])=>`${r+a},${c+b}`)),on=active.has(key);
  const flow=routes.reduce((n,rt)=>n+rt.tiles.reduce((v,k,t)=>v+(cover.has(k)?(rt.n||1)*(1-.35*t/Math.max(1,rt.tiles.length-1))/Math.max(1,rt.tiles.length):0),0),0);
  const score=flow*(1+(on?.35:0)+.15*Math.min(3,free.length));
  if(!best||score>best.score)best={key,dir:'RIGHT',score,cover,free,on};
 }return best;
}
export function extraDamage(r,tile,{skill=false,fly=false}={}){return (skill?r.extraOn:r.extraOff)?.[fly?'air':'ground']?.get(tile)||0;}
export function phaseDps(r,uptime=r.uptime){
 const average=m=>m?.size?[...m.values()].reduce((n,v)=>n+v,0)/m.size:0;
 return r.offDps*(1-uptime)+r.onDps*uptime+average(r.extraOff?.ground)*(1-uptime)+average(r.extraOn?.ground)*uptime;
}
export function augmentSelfSelect(r,{src,pos,p,arena}){
 if(p.s.selfSelectBasic===false||!selfSelectSkills.has(src.sk.id))return r;
 const sk=src.sk,bb=sk.bb,[row,col]=xy(pos.key),[dr,dc]=vec[pos.dir],all=[...arena.keys()],arts=atk=>p.model.armor.reduce((n,a)=>n+a.w*atk*Math.max(.05,1-a.res/100),0),phys=atk=>p.model.armor.reduce((n,a)=>n+a.w*Math.max(.05*atk,atk-a.def),0);
 r.extraOff={ground:new Map(),air:new Map()};r.extraOn={ground:new Map(),air:new Map()};
 const add=(phase,keys,value,air=true)=>{for(const k of keys){r[phase].ground.set(k,(r[phase].ground.get(k)||0)+value);if(air)r[phase].air.set(k,(r[phase].air.get(k)||0)+value);}};
 r.selfSelect={version:2,skill:sk.id,approximation:true};
 if(sk.id==='skchr_wang_3'){
  const legal=new Set([...arena].filter(([,t])=>t.deployable).map(([k])=>k)),walkable=new Set([...arena].filter(([,t])=>t.passable).map(([k])=>k));
  const site=stoneSite({owner:pos,active:r.active,legal,walkable,routes:p.model.routes});
  if(site){const scale=src.id.endsWith('_b')?3.2:2.9,base=arts(r.stats.atk*scale)/3.5,on=arts(r.skillStats.atk*scale)/3.5;
   add('extraOff',site.cover,base);add('extraOn',site.cover,on*(site.on?1+.35*Math.min(3,site.free.length):1));
   r.selfSelect.stone={key:site.key,free:site.free,on:site.on};}
  // S3 disables the owner's arrows. Its damage is from the chosen stone area.
  r.onDps=0;
 }else if(sk.id==='skchr_clemnt_2'){
  let travel=3;for(let d=1;d<=4;d++){const t=arena.get(`${row+dr*d},${col+dc*d}`);if(!t?.passable||t.high||t.hole){travel=Math.min(travel,Math.max(0,d-.9));break;}}
  const center=[row+dr*travel,col+dc*travel],cells=all.filter(k=>dist(xy(k),center)<=1.5),moving=Math.max(0,1-travel/2/Math.max(1,r.duration));
  // Native CAST disarms the body for the first ten seconds of S2. The
  // separately modelled vortex still ticks; body attacks only resume afterward.
  r.onDps*=Math.max(0,1-10/Math.max(1,r.duration));
  // Erosion is a damage gauge, not 200 HP damage per second. Its burst and
  // resistances stay native; do not add the gauge directly to physical DPS.
  add('extraOn',cells,phys(r.skillStats.atk*(bb['attack@physical_atk_scale']||0))*moving);
  // Moving cabin only takes ground enemies; final vortex slows both layers.
  r.control=Math.max(r.control,.7*r.uptime*moving);r.callbackAirControl=true;r.callbackControlRange=new Set(cells);r.supportCover=new Set(cells);
  r.slowField={off:0,on:.7*moving,persistent:false};r.selfSelect.cabin={center,travel,groundOnly:true,bodyDisarmedSeconds:10,weightCapacity:bb['attack@max_passenger_mass']||8,erosionPerSecond:bb['attack@water_element']||200,erosionBurstDeferred:true};
  // Native addTriggerRange uses the skill attack grid, including selectable air
  // targets. The vortex endpoint itself is NOT an auto-cast trigger range.
  r.triggerAir=true;
 }else if(sk.id==='skchr_chen3_3'){
  let r0=row,c0=col,vr=dr,vc=dc;const seen=new Set(),counts=new Map(),dt=.1,seconds=Math.min(30,r.duration);
  const blocked=()=>{const t=arena.get(`${Math.round(r0+vr*.4)},${Math.round(c0+vc*.4)}`);return !t||t.high||t.gate;};
  for(let t=0;t<seconds;t+=dt){for(let turns=0;turns<4&&blocked();turns++){[vr,vc]=[-vc,vr];seen.clear();}if(!blocked()){r0+=vr*1.5*dt;c0+=vc*1.5*dt;}
   for(const key of all)if(!seen.has(key)&&dist(xy(key),[r0,c0])<=1.3){seen.add(key);counts.set(key,(counts.get(key)||0)+1);}}
  // ATK floor only. Current-HP percentage and 300k boss per-hit cancellation
  // are left to the native teacher, never counted as guaranteed damage.
  const hit=arts(r.skillStats.atk*(bb.projectile_min_atk_scale||5.3));
  for(const [k,n] of counts)add('extraOn',[k],hit*Math.min(n,4)/Math.max(1,seconds));
  r.selfSelect.sword={radius:1.3,percentHpDeferred:true,cells:counts.size};
  // Native auto-cast sees the forward skill grid, not the future sword path.
  r.triggerAir=true;
 }else if(sk.id==='skchr_mantra_1'){
  const interval=r.stats.interval*(sk.cost+1),fill=arts(r.stats.atk*(bb.atk_scale||1))*(bb.ep_damage_ratio||0)/Math.max(.1,interval);
  // Element buildup competes with a ten-second burst lock. No immobility or
  // blocking credit: palsy consumes incoming attacks, it is not a freeze.
  const burstRate=1/(Math.max(1,(['boss','hidden'].includes(p.s.kind)?2000:1000)/Math.max(.01,fill))+10);
  add('extraOff',r.initial,6000*burstRate);r.selfSelect.element={fillPerSecond:fill,burstRate,attackRecovery:true,immobilizes:false};
 }
 const keys=new Set([...r.initial,...r.active,...r.extraOff.ground.keys(),...r.extraOn.ground.keys()]);
 r.coverage=new Map([...keys].map(k=>[k,(r.initial.has(k)?r.offDps*(1-r.uptime):0)+(r.active.has(k)?r.onDps*r.uptime:0)+extraDamage(r,k)*(1-r.uptime)+extraDamage(r,k,{skill:true})*r.uptime]));
 r.dps=phaseDps(r);
 return r;
}
