// Public-loadout timing estimates. No rollout state or future RNG.
export function activeSeconds(first,duration,cooldown,horizon){
 if(!(duration>0)||first>=horizon)return 0;
 if(!Number.isFinite(duration))return Math.max(0,horizon-first);
 let total=0;for(let t=Math.max(0,first),n=0;t<horizon&&n<200;t+=Math.max(.01,duration+cooldown),n++)total+=Math.min(duration,horizon-t);
 return total;
}
export function phaseAt(r,time,firstContact=0,window=4){
 if(!r.timing)return r.uptime;
 const first=r.firstReady+(r.attackRecovery?firstContact:0),end=time+window;
 return Math.max(0,Math.min(1,(activeSeconds(first,r.duration,r.cooldown,end)-activeSeconds(first,r.duration,r.cooldown,time))/window));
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
