// Optional covenant additions to the generic combat geometry. No rollout outcome
// or RNG is consulted. Unsupported callback hit rates remain explicitly approximate.
import {data} from './environment.mjs';
import {aegirMembers,aegirIdentityCount} from './aegir-members.mjs';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function siracusaAddition(p,sources,profiles){
 const active=p.active.includes('siracusaShip');
 const members=sources.flatMap((s,i)=>p.bonds[i].includes('siracusaShip')?[i]:[]);
 const count=new Set(members.map(i=>sources[i].name)).size;
 const bb=data.bonds.siracusaShip.buffs.find(b=>b.bbStr?.key==='act2autochess_bond_eff_siracusa')?.bb||{};
 const layers=p.s.layers.siracusaShip||0;
 const window=(bb.base_duration||0)+(bb.duration_per_stack||0)*layers+(bb.end_duration||0);
 const duty=clamp(window/(p.s.wave.timeLimit||90));
 const perHit=(bb.prob||0)*((bb.base_damage||0)+(bb.damage_per_stack||0)*layers)*duty;
 return profiles.map((r,i)=>{
  if(!active||count<(bb.power_bond_char_cnt||6)||!members.includes(i))return {...r,procDps:{off:0,on:0}};
  const s=sources[i],pr=s.pr,attack=s.sk.spec.attack||{},target={...pr,...s.sk.spec.targeting,...(s.sk.spec.attack?.hitAllBlocked?{hitAllBlocked:true}:{})};
  // Primary NORMAL hits are eligible; splash riders, DoT and bond additions aren't.
  const rate=(st,profile,a={})=>profile.noAttack||a.noAttack||['heal','none'].includes(a.dmgType||profile.dmgType)?0:
   (a.hits||profile.hits||1)*Math.max(1,a.maxTargets||profile.maxTargets||1,profile.allInRange?2.5:1,profile.hitAllBlocked?Math.min(2.5,st.blockCnt):1)/st.interval;
  let off=pr.noAttackUnlessSkill?0:rate(r.stats,pr),on=rate(r.skillStats,target,attack);
  if(pr.funnel)off+=1/r.stats.interval; // one regular drone in addition to caster
  if(s.sk.id==='skchr_whitw2_3')on=(1+(s.sk.bb['attack@cnt']||0))*.8/r.skillStats.interval;
  const offDps=r.offDps+off*perHit,onDps=r.onDps+on*perHit;
  const coverage=new Map([...new Set([...r.initial,...r.active])].map(k=>[k,(r.initial.has(k)?offDps*(1-r.uptime):0)+(r.active.has(k)?onDps*r.uptime:0)]));
  return {...r,offDps,onDps,coverage,dps:offDps*(1-r.uptime)+onDps*r.uptime,procDps:{off:off*perHit,on:on*perHit},procWindow:window};
 });
}

export function devourAvailability(p,sources,profiles,devour,layout){
 const awake=profiles.map(()=>1),members=aegirMembers(p);
 if(!p.active.includes('egirShip'))return awake;
 const bb=data.bonds.egirShip.buffs.find(b=>b.bbStr?.key==='act1autochess_bond_eff_egir')?.bb||{};
 const marks=profiles.map(()=>0);devour.forEach(d=>d.ancestors.forEach(i=>marks[i]++));
 const knocked=profiles.flatMap((r,i)=>marks[i]*Math.max(0,(bb.damage_value||5000)-r.stats.def)>=r.stats.maxHp?[i]:[]);
 const order=knocked.filter(i=>members.includes(i)).sort((a,b)=>{const x=layout[a].key.split(',').map(Number),y=layout[b].key.split(',').map(Number);return x[1]-y[1]||x[0]-y[0];});
 const quota=aegirIdentityCount(p,sources)>=(bb.power_bond_char_cnt||5)?bb.max_free_respawn_cnt||0:0;
 const instant=new Set(order.slice(0,quota));
 for(const i of knocked)if(!instant.has(i))awake[i]=Math.max(.1,1-(sources[i].base.respawnTime||60)/(p.s.wave.timeLimit||90));
 return awake;
}
