// Bounded role estimates, not a future skill-axis simulator. Only native enemy
// contacts or an available auto-cast can supply a substitute opportunity.
import {activeSeconds} from './kit-timing.mjs';
import {stopSites} from './combat-geometry.mjs';
import {routeIncoming} from './review-web/native-lanes.mjs';
const xy=k=>k.split(',').map(Number),distance=(a,b)=>Math.hypot(...xy(a).map((v,i)=>v-xy(b)[i])),clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function substituteOpportunity(p,i,pos,r){
 const form=r.alternateForm;if(!form)return null;
 const horizon=p.s.wave.timeLimit||90,ground=p.model.routes.filter(rt=>!rt.fly&&rt.n>0);
 let contact=Infinity,incoming=0;
 for(const rt of ground){const stop=[...stopSites(rt,[pos],[r]).values()][0],k=stop?.index??rt.tiles.findIndex(key=>r.initial.has(key));
  if(k>=0)contact=Math.min(contact,(rt.firstSpawn||0)+k*rt.tileTime);
  if(stop)incoming=Math.max(incoming,routeIncoming(rt,r,r.incoming,stop.cell)*Math.min(2,stop.capacity,rt.peak6||1));
 }
 const firstCast=Number.isFinite(contact)?Math.max(r.firstReady,contact):Infinity;
 const skillSwitch=form.autoAfterSkill&&r.triggerOpportunity!==false?firstCast+r.duration:Infinity;
 let bodyLife=incoming>0?r.stats.maxHp/Math.max(1,incoming-r.passiveSelfHps):Infinity;
 let lethalSwitch=Number.isFinite(bodyLife)?contact+bodyLife:Infinity;
 // An already-running lock can postpone a lethal transition to S2's end.
 if(form.autoAfterSkill&&lethalSwitch>=firstCast&&lethalSwitch<skillSwitch)lethalSwitch=skillSwitch;
 const first=Math.min(skillSwitch,lethalSwitch)+form.switchDelay;
 // A possible early lethal hit is not evidence of an endless stream of body
 // deaths. In particular, do not recycle an S2 doll every few melee hits while
 // ignoring healing, control and the new body's skill recharge.
 const bodyWindow=form.autoAfterSkill?r.duration+r.cooldown:Math.max(form.duration,bodyLife);
 const cycle=form.duration+2*form.switchDelay+bodyWindow;
 const seconds=Number.isFinite(first)?activeSeconds(first,form.duration,Math.max(.1,cycle-form.duration),horizon):0;
 // Ordinary blocked melee does not hit a zero-block substitute. Ranged fire
 // and area attacks still can: do not turn a useful switch into immortality.
 let rangedPressure=0,burst=0;
 for(const rt of p.model.routes)for(const e of rt.enemies||[]){if(!e.ranged||!(e.atk>0))continue;
  const radius=e.nativeKit?.rangeRadius??e.stats.rangeRadius??0;if(!rt.tiles.some(key=>distance(key,pos.key)<=radius+.25))continue;
  const hit=e.stats.dmgType==='arts'?e.atk*Math.max(.05,1-r.stats.res/100):e.stats.dmgType==='true'?e.atk:Math.max(e.atk*.05,e.atk-r.stats.def),n=Math.min(3,e.n,rt.peak6||1);
  rangedPressure+=hit*n/Math.max(.1,e.stats.bat||2);burst=Math.max(burst,hit*n);
 }
 const reliability=clamp(r.stats.maxHp/Math.max(1,rangedPressure*form.duration),.1,1)*(burst>=r.stats.maxHp?.25:1),fraction=seconds/horizon*reliability;
 return {unit:i,name:r.name,key:pos.key,first:Number.isFinite(first)?first:null,seconds,fraction,reliability,bodyFraction:1-seconds/horizon,rangedPressure,burst,block:0,coldItemProc:false,grid:form.grid,slow:form.slow,
  dps:r.stats.atk*form.damageRatio*(r.stats.dmgDealtMul??1)*(r.stats.artsDealtMul??1),reason:!Number.isFinite(first)?'no-body-contact-or-cast':lethalSwitch<skillSwitch?'body-contact-switch':'skill-end-switch'};
}
export function formField(p,layout,profiles){
 const units=profiles.flatMap((r,i)=>{const x=r.substitute||substituteOpportunity(p,i,layout[i],r);return x?[x]:[];}),cells=[];let value=0,penalty=0,total=Math.max(1,p.model.routes.reduce((n,r)=>n+r.n,0));
 for(const u of units){
  for(const rt of p.model.routes.filter(r=>!r.fly&&r.n>0))for(const key of rt.tiles){if(!u.grid.has(key)||!(u.fraction>0))continue;
   const resist=rt.enemies.reduce((n,e)=>n+e.n*Math.max(.05,1-e.stats.res/100),0)/Math.max(1,rt.n),damage=u.dps*resist*u.fraction;
   const allied=profiles.reduce((n,r,j)=>n+(j!==u.unit?((r.initial.has(key)?r.offDps*(1-r.uptime):0)+(r.active.has(key)?r.onDps*r.uptime:0)):0),0),weight=rt.n/total/Math.max(1,rt.tiles.length);
   const useful=damage+allied>=rt.hp/30,slow=u.slow*u.fraction,benefit=weight*(Math.log1p(damage/150)+slow*Math.log1p(allied/250)),stranded=useful?0:weight*slow;
   value+=benefit;penalty+=stranded;cells.push({unit:u.unit,key,route:rt.id,damage,slow,allied,penalty:stranded});
  }
 }
 return {units:units.map(({grid,...u})=>({...u,grid:[...grid]})),cells,value,penalty,limitation:'Native substitute pulse/slow, zero blocking, no cold-item attack proc. Contact/auto-cast opportunity and ranged survival are bounded priors; exact transitions, healing and skill axes remain in native simulation.'};
}
