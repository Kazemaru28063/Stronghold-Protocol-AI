// Public-loadout timing estimates. No rollout state or future RNG.
export function activeSeconds(first,duration,cooldown,horizon){
 if(!(duration>0)||first>=horizon)return 0;
 if(!Number.isFinite(duration))return Math.max(0,horizon-first);
 let total=0;for(let t=Math.max(0,first),n=0;t<horizon&&n<200;t+=Math.max(.01,duration+cooldown),n++)total+=Math.min(duration,horizon-t);
 return total;
}
export function phaseAt(r,time,firstContact=0,window=4){
 if(!r.timing)return r.uptime;
 if(r.castWindows)return Math.max(0,Math.min(1,r.castWindows.reduce((n,w)=>n+Math.max(0,Math.min(time+window,w.end)-Math.max(time,w.start)),0)/Math.max(.001,window)));
 const first=r.firstCast??(r.firstReady+(r.attackRecovery?firstContact:0)),end=time+window;
 return Math.max(0,Math.min(1,(activeSeconds(first,r.duration,r.cooldown,end)-activeSeconds(first,r.duration,r.cooldown,time))/window));
}
// Ready SP is retained while no selectable target is present. Recheck after
// EVERY skill, rather than extending one early contact into a whole battle.
export function contactCastWindows(r,windows,horizon){
 const merged=[];
 for(const w of windows.filter(w=>w.end>w.start).sort((a,b)=>a.start-b.start)){
  const last=merged.at(-1);if(last&&w.start<=last.end)last.end=Math.max(last.end,w.end);else merged.push({start:w.start,end:w.end});
 }
 const casts=[];let ready=Math.max(0,r.firstReady||0);
 for(const w of merged){
  let start=Math.max(ready,w.start);
  while(start<Math.min(w.end,horizon)&&casts.length<200){
   const end=Math.min(horizon,start+r.duration);casts.push({start,end});
   ready=start+Math.max(.01,r.duration+r.cooldown);start=Math.max(ready,w.start);
  }
 }
 return casts;
}
// A phalanx's off-skill guard is not available during its skill. This is only
// a conservative short-window choice around a public possible cast, not an axis.
export function defensiveStatsAt(r,time){
 return r.phalanxGuard&&r.triggerOpportunity!==false&&phaseAt(r,time,0,2)>0?r.skillStats:r.stats;
}
export function ammoBudget({skill,source,bonds,active,layers,laterano,members,extra=0}){
 if(skill.kind!=='ammo')return null;
 let n=skill.spec.ammo??skill.bb['attack@trigger_time']??8;
 if(/^skchr_excu2_/.test(skill.id)){
  const t=source.def.talents?.[1]?.bb||{};
  n+=Math.min(t.add_count_max_stack??4,members)*(t.add_count??1);
 }
 n+=extra;
 if(active&&bonds.includes('lateranoShip'))n=Math.floor(n*(1+(laterano.base_ammo_percent||0)+(laterano.ammo_percent_per_stack||0)*layers)+1e-9);
 return {bullets:n,perAttack:skill.id==='skchr_angel2_3'?5:1};
}
