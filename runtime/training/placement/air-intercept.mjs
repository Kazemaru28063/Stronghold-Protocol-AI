// A proposal prior for damaging, non-splash flyers. Early useful interception
// removes enemy attack windows. It is never a reward/settlement modification.
import {data,signature} from './environment.mjs';
import {canAttackCell} from './combat-geometry.mjs';
import {coldDamageFactor} from './control-opportunity.mjs';
import {controlField} from './tactical-fields.mjs';
import {phaseAt} from './kit-timing.mjs';
import {terrainDwell} from './terrain-guidance.mjs';
import {splashShape} from './native-splash-guidance.mjs';
import {trainingPower} from './training-types.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),xy=k=>k.split(',').map(Number);
const dist=(a,b)=>Math.hypot(...xy(a).map((v,i)=>v-xy(b)[i]));
const factsCache=new WeakMap();
export function interceptThreats(p){
 if(factsCache.has(p))return factsCache.get(p);
 const rows=[],grouped=new Map();
 for(const route of p.model.routes){if(!route.fly)continue;
  for(const e of route.enemies||[]){const def=data.enemies[e.key],global=def?.skills?.some(s=>s.prefabKey==='FireWeapon');
   if(splashShape(e.key)||!(e.atk>0)||!e.ranged&&!global)continue;
   const key=route.id+':'+e.key+':'+e.hp+':'+e.atk;
   if(grouped.has(key))grouped.get(key).enemy.n+=e.n;
   else{const row={route,enemy:{...e},global:!!global};grouped.set(key,row);rows.push(row);}
  }
 }
 factsCache.set(p,rows);return rows;
}
export function airIntercept(p,fp,layout,profiles,{mobile=[],survival=[],detail=true}={}){
 const facts=interceptThreats(p);if(!facts.length)return{value:0,sites:[],routes:[],limitation:'No damaging non-splash flying target.'};
 const total=Math.max(1,p.model.routes.reduce((n,r)=>n+r.n,0)),sites=[],reports=[];let value=0;
 const empty={initial:new Set(),active:new Set(),coldEffects:[],offDps:0,onDps:0,stats:{interval:1},skillStats:{interval:1}};
 const rr=profiles.map(r=>r||empty),fields=new Map();
 for(const {route:rt,enemy:e,global}of facts){
  if(!fields.has(rt))fields.set(rt,controlField(rt,rr,mobile));const field=fields.get(rt);
  const timeline=rt.arrivals?.length?rt.arrivals.slice().sort((a,b)=>a-b)[Math.floor(rt.arrivals.length/2)]:rt.firstSpawn||0;
  let alive=1,earlyKills=0,activeSeconds=0,baselineSeconds=0,time=timeline,firstFire=null;
  const powers=rr.map((r,i)=>profiles[i]&&!mobile[i]?[trainingPower(fp.sources[i],r,rt),trainingPower(fp.sources[i],r,rt,true)]:[0,0]);
  for(let k=0;k<rt.tiles.length;k++){
   const key=rt.tiles[k],cell=field.cells.get(key),duration=Math.min(Math.max(0,(p.s.wave.timeLimit||90)-time),terrainDwell(rt,key)+(cell?.extra||0));if(!(duration>0))break;
   let fire=0;const contributors=[];
   rr.forEach((r,i)=>{if(!profiles[i]||mobile[i])return;const on=phaseAt(r,time),power=((canAttackCell(r,rt,key)?powers[i][0]*(1-on):0)+(canAttackCell(r,rt,key,{skill:true})?powers[i][1]*on:0))*(survival[i]??1)*(r.bodyAttackFraction??1)*coldDamageFactor(p,i,cell?.cold?.coldFraction||0);
    fire+=power;if(power>0)contributors.push(i);
   });
   if(fire>0&&firstFire===null)firstFire=k;
   const after=alive*Math.exp(-fire*duration/Math.max(1,e.hp*1.8)),killed=alive-after,progress=k/Math.max(1,rt.tiles.length-1);
   // Movement slowing alone does not interrupt attacks. Only known actual
   // freeze suppresses this attack-window estimate; unmodelled stuns stay native.
   const disabled=fire>0?clamp(cell?.cold?.fraction||0):0;
   const exposed=rr.some((r,i)=>layout[i]&&!mobile[i]&&!r.stats.flags?.stealth&&!r.stats.flags?.camou&&!r.stats.flags?.untargetable&&(global||dist(key,layout[i].key)<=(e.stats.rangeRadius||0)+ALLY_COLLIDER_RADIUS));
   if(exposed){activeSeconds+=(alive+after)*.5*duration*(1-disabled);baselineSeconds+=terrainDwell(rt,key);}
   earlyKills+=killed*(1-progress);if(detail)sites.push({key,enemy:e.key,route:rt.id,fire,contributors,disabled,aliveBefore:alive,aliveAfter:after,earlyKill:killed*(1-progress)});
   alive=after;time+=duration;
  }
  const meanHp=rr.filter(r=>r.stats.maxHp>0).reduce((n,r)=>n+r.stats.maxHp,0)/Math.max(1,rr.filter(r=>r.stats.maxHp>0).length),threat=clamp(e.atk*baselineSeconds/Math.max(1,meanHp)/(e.stats.bat||2),0,3),weight=e.n/total*threat;
  const denied=baselineSeconds>0?clamp(1-activeSeconds/baselineSeconds):0;
  const contribution=weight*(10*earlyKills+4*denied-4*alive);value+=contribution;
  reports.push({enemy:e.key,route:rt.id,n:e.n,global,firstFire,earlyKills,remaining:alive,activeSeconds,baselineSeconds,weight,value:contribution});
 }
 return{value,sites,routes:reports,limitation:'Bounded public-path estimate, genuine phase AA and real cold eligibility. Ordinary ground block gives no air hold. Slow does not suppress attacks. Survival remains separate; the native engine chooses winners.'};
}

// Joint control/fire/heal anchors compete with existing placements. No manual
// summons, recorded positions, report seeds or character-name preferences enter.
export function airInterceptProposals(ep,start,{limit=8}={}){
 const {p,fp}=ep;if(ep.members.length||!interceptThreats(p).length)return[];
 const base=ep.profilesAt(start),facts=interceptThreats(p),pool=new Map();
 const aa=r=>(r.baseAir?r.offDps*(1-r.uptime):0)+(r.skillAir?r.onDps*r.uptime:0);
 const controls=base.map((r,i)=>({i,v:r.controlAir?((r.coldEffects||[]).reduce((n,e)=>n+e.duration*e.chance,0)+(r.control||0)):0})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,2);
 const fires=base.map((r,i)=>({i,v:aa(r)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
 for(const {route:rt}of facts){for(const fraction of [0,.2,.4]){
  const key=rt.tiles[Math.floor((rt.tiles.length-1)*fraction)],leaders=controls.length?controls:[fires[0]];
  for(const leader of leaders){if(!leader)continue;let layout=start.slice(),assignments=[];
   const order=[leader.i,...fires.map(x=>x.i),...base.map((r,i)=>({i,v:(r.healPhases||[]).reduce((n,h)=>n+h.rate*h.weight,0)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).map(x=>x.i)];
   const seen=new Set();for(const i of order){if(seen.has(i))continue;seen.add(i);
    const choices=p.choices[i].map(pos=>{const r=fp.profile(i,pos,false),on=r.uptime,fire=(r.baseAir&&r.initial.has(key)?r.offDps*(1-on):0)+(r.skillAir&&r.active.has(key)?r.onDps*on:0),cover=(r.initial.has(key)||r.active.has(key))&&base[i].controlAir;
     const healing=(r.healPhases||[]).reduce((v,h)=>v+h.rate*h.weight*layout.reduce((n,q,j)=>n+(j!==i&&aa(base[j])>0&&(h.global||h.grid.has(q.key))?1:0),0),0);
     return{pos,v:Math.log1p(fire)*2+(i===leader.i&&cover?4:0)+Math.log1p(healing)};
    }).sort((a,b)=>b.v-a.v);
    for(const {pos}of choices){const ls=relocateMany(p,start,[...assignments,{unit:i,pos}]);if(!ls||!ep.admissible(ls))continue;layout=ls;assignments.push({unit:i,pos});break;}
   }
   if(ep.admissible(layout))pool.set(signature(layout),layout);
  }
 }}
 return[...pool.values()].map(layout=>({layout,v:ep.score(layout)+airIntercept(p,fp,layout,ep.profilesAt(layout),{detail:false}).value})).sort((a,b)=>b.v-a.v).slice(0,limit).map(x=>x.layout);
}
