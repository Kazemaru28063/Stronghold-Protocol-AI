import {data} from './environment.mjs';
// Small adapters for actual event hooks. Text mentioning cold is not proof that
// every ordinary attack applies it (Snow Hunter is a skill-start talent).
export function decorateControl(p,fp,profiles){
 const bb=data.bonds.kjeragShip?.buffs.find(b=>b.bb?.['bond_eff_kjerag[storm].interval']>0)?.bb||{};
 const members=new Set(p.recs.filter((_,i)=>p.bonds[i].includes('kjeragShip')).map(x=>x.name)).size;
 const wind=p.active.includes('kjeragShip')&&members>=(bb.power_bond_char_cnt||6)?{first:bb['bond_eff_kjerag[storm].interval'],interval:bb['bond_eff_kjerag[storm].interval'],duration:(bb['bond_eff_kjerag[storm].base_time']||0)+(bb['bond_eff_kjerag[storm].time_per_stack']||0)*(p.s.layers.kjeragShip||0)}:null;
 return profiles.map((r,i)=>{
  const src=fp.sources[i],effects=[],add=(phase,duration,chance=1,kind='attack',air=null)=>{if(duration>0&&chance>0)effects.push({phase,duration,chance,kind,air:air??(phase==='on'?r.skillAir:r.baseAir)});};
  const t=src.def.talents?.[0]?.bb||{},s=src.sk.bb;
  if(src.def.charId==='char_206_gnosis'){add('off',t.cold||1);add('on',t.cold||1);}
  if(src.def.charId==='char_4211_snhunt')add('cast',t.cold||3,1,'cast',r.baseAir);
  if(r.skillId==='skchr_gnosis_2')add('cast',s.cold||2.5,1,'cast',true);
  if(r.skillId==='skchr_svash2_2')add('cast',s.cold,1,'cast',true);
  if(r.skillId==='skchr_kjera_2')add('on',s['attack@cold'],s['attack@prob']||0);
  const status=src.pr.onHitStatus;
  if(status?.key==='cold'){add('off',status.duration,status.prob??1);add('on',status.duration,status.prob??1);}
  for(const item of p.s.roster[i].items||[]){const id=typeof item==='string'?item:item.id;
   if(!/^chess_item_5_02_e_[ab]$/.test(id))continue;
   const ib=data.items[id]?.buffs?.find(b=>b.bb?.cold>0)?.bb;
   if(ib){add('off',ib.cold,ib.prob);add('on',ib.cold,ib.prob);}
  }
  return {...r,coldEffects:effects,coldWind:wind,controlAir:!!(r.baseAir||r.skillAir||r.callbackAirControl),slowField:r.slowField?{...r.slowField,air:true}:null};
 });
}

export function coldResidence(route,profiles,tile,time,mobile=[]){
 const relevant=route.enemies||[],vulnerable=relevant.filter(e=>!e.immune?.some(k=>['frozen','freeze','cold'].includes(k))),eligible=relevant.length?vulnerable.reduce((n,e)=>n+e.n,0)/Math.max(1,route.n):1;
 const durationFactor=relevant.length?vulnerable.reduce((n,e)=>n+e.n*(1-(e.statusResistance||0)),0)/Math.max(1,vulnerable.reduce((n,e)=>n+e.n,0)):1;
 if(!eligible)return {fraction:0,coldFraction:0,sources:[],probabilistic:false};
 let rate=0,weightedDuration=0,probabilistic=false;const sources=[];
 profiles.forEach((r,i)=>{if(mobile[i]||r.triggerOpportunity===false&&r.coldEffects?.every(e=>e.phase!=='off'))return;
  for(const e of r.coldEffects||[]){if(route.fly&&!e.air)continue;
   if(e.kind==='attack'&&!(e.phase==='on'?r.onDps:r.offDps))continue;
   const grid=e.phase==='off'?r.initial:e.phase==='cast'?(r.triggerRange||r.initial):r.active;
   if(!grid.has(tile)||e.phase!=='off'&&time<(r.firstCast??r.firstReady))continue;
   const on=e.phase==='off'?1-r.uptime:e.phase==='on'?r.uptime:1;
   const interval=e.kind==='cast'?Math.max(1,r.cooldown):Math.max(.1,(e.phase==='on'?r.skillStats:r.stats).interval);
   const v=e.chance/interval*on*(r.bodyAttackFraction??1);if(!(v>0))continue;rate+=v;weightedDuration+=v*e.duration*durationFactor;sources.push(i);probabilistic||=e.chance<1;
  }
 });
 const duration=rate?weightedDuration/rate:0,wind=profiles.find(r=>r.coldWind)?.coldWind;
 // Cold pairs are consumed by freeze. Random procs and startup never establish
 // guaranteed permanent blocking; this is expected movement residence only.
 let fraction=1-Math.exp(-rate*(1-Math.exp(-rate*duration))*duration/2),windAssisted=false;
 if(wind?.interval>0&&time>=wind.first){
  const windDuration=wind.duration*durationFactor;
  // Native cold pairing keeps the LONGER duration. A short item proc on top
  // of the long six-member wind can create a long freeze; it does not require
  // two more item procs within the item's own short duration.
  const pairChance=1-Math.exp(-rate*windDuration);
  // One pairing per gust: integrate the remaining wind duration at the first
  // successful proc. A late proc must not receive a whole gust of freezing.
  const pairedResidence=rate>0?Math.max(0,windDuration-pairChance/rate)/wind.interval:0;
  fraction=Math.max(fraction,pairedResidence);windAssisted=rate>0;
  if(windDuration>=2*wind.interval)fraction=Math.max(fraction,Math.min(.9,windDuration/(2*wind.interval)*.8));
 }
 const coldFraction=Math.max(1-Math.exp(-rate*duration),wind?.interval>0&&time>=wind.first?Math.min(1,wind.duration*durationFactor/wind.interval):0);
 return {fraction:Math.min(probabilistic&&!windAssisted?.65:.9,Math.max(0,fraction))*eligible,coldFraction:coldFraction*eligible,sources:[...new Set(sources)],probabilistic,windAssisted};
}
export function coldDamageFactor(p,i,coldFraction=0){
 if(!p.active.includes('kjeragShip')||!p.bonds[i].includes('kjeragShip'))return 1;
 const bb=data.bonds.kjeragShip?.buffs?.find(b=>b.bb?.base_damage_scale)?.bb||{},base=bb.base_damage_scale||1;
 return 1+Math.max(0,((bb.base_ex_damage_scale||base)+(bb.ex_damage_scale_per_stack||0)*(p.s.layers.kjeragShip||0))/base-1)*Math.max(0,Math.min(1,coldFraction));
}
