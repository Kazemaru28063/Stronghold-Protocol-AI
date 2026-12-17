// Public-kit survival guidance, not battle labels. HP inspiration is a buffer;
// redistribution conserves living recipients' HP and never revives a dead unit.
import {phaseAt} from './kit-timing.mjs';
export const skillFractionAt=(r,time)=>r.timing?phaseAt(r,time,0,.001):r.uptime;
export const hasTimedSupport=(plan,healing)=>!!(plan?.hpLinks?.length||plan?.redistribution?.length||healing?.links?.some(l=>l.delay>0));
export function supportAt(profiles,plan,healing,i,time,alive=null){
 const on=skillFractionAt(profiles[i],time),own=profiles[i];
 let maxHp=own.stats.maxHp*(1-on)+own.skillStats.maxHp*on,hpBonus=0,heal=0,regen=0;
 for(const l of plan?.hpLinks||[])if(l.target===i&&(!alive||alive[l.source]))hpBonus=Math.max(hpBonus,l.hp*(l.reliability??1)*skillFractionAt(profiles[l.source],time));
 for(const l of healing?.links||[])if(l.target===i&&(!alive||alive[l.source])){
  const source=profiles[l.source],active=skillFractionAt(source,time),within=(time-source.firstReady)%Math.max(.001,source.duration+source.cooldown),delayed=l.delay>0&&(time<source.firstReady+l.delay||within<l.delay);
  const weight=l.phase==='on'?(delayed?0:active):l.phase==='off'?1-active:1;
  const amount=(l.rate??l.amount)*weight;
  if(l.kind==='regen')regen+=amount;else heal+=amount;
 }
 return {maxHp:maxHp+hpBonus,hpBonus,heal,regen};
}
export function redistributeHealth(hp,maxHp,indices){
 const alive=indices.filter(i=>hp[i]>0),total=alive.reduce((n,i)=>n+hp[i],0),capacity=alive.reduce((n,i)=>n+maxHp[i],0);
 if(alive.length<2||!(capacity>0))return;
 const ratio=Math.min(1,total/capacity);
 for(const i of alive)hp[i]=Math.max(1,Math.min(maxHp[i],maxHp[i]*ratio));
}
export function projectVitalSupport({profiles,plan,healing,pressure,contact,arrivals,horizon}){
 if(!hasTimedSupport(plan,healing))return null;
 const n=profiles.length,hp=profiles.map(r=>r.stats.maxHp),maxHp=hp.slice(),dead=Array(n).fill(null),transferred=Array(n).fill(0),bonus=Array(n).fill(0),ticks=Array((plan.redistribution||[]).length).fill(-1);
 for(let time=0;time<horizon;time++){
  const dt=Math.min(1,horizon-time),alive=hp.map(v=>v>0),state=profiles.map((_,i)=>supportAt(profiles,plan,healing,i,time,alive));
  for(let i=0;i<n;i++){
   if(!alive[i])continue;
   hp[i]*=state[i].maxHp/maxHp[i];maxHp[i]=state[i].maxHp;bonus[i]+=state[i].hpBonus*dt;
   if(time+dt<=(arrivals[i]??Infinity))continue;
   hp[i]-=pressure[i]*dt;
   if(hp[i]<=0){dead[i]=time+dt;continue;}
   const self=(profiles[i].passiveSelfHps||0)+(profiles[i].hitSelfHps||0)*Math.min(1,contact[i]/3);
   hp[i]=Math.min(maxHp[i],hp[i]+(state[i].heal+state[i].regen+self)*dt);
  }
  (plan.redistribution||[]).forEach((pool,j)=>{
   const r=profiles[pool.source],at=time+dt,elapsed=at-r.firstReady,cycle=r.duration+r.cooldown;
   if(!(hp[pool.source]>0)||skillFractionAt(r,at-.001)<.99||elapsed<pool.interval)return;
   const within=Number.isFinite(cycle)?elapsed%cycle:elapsed,tick=Math.floor((within+1e-9)/pool.interval),serial=Number.isFinite(cycle)?Math.floor(elapsed/cycle)*10000+tick:tick;
   if(tick<1||serial===ticks[j])return;ticks[j]=serial;
   const before=hp.slice();redistributeHealth(hp,maxHp,pool.targets);
   pool.targets.forEach(i=>{transferred[i]+=hp[i]-before[i];});
  });
 }
 return {life:profiles.map((_,i)=>dead[i]===null?horizon:Math.max(0,dead[i]-(arrivals[i]??0))),death:dead,
  averageHpBonus:bonus.map(v=>v/horizon),transferHps:transferred.map(v=>v/horizon),
  limitation:'One-second public-pressure projection with timed buffs and HP-conserving redistribution. Native packets, healing targets, control, revival and skill triggers are resolved by the engine.'};
}
