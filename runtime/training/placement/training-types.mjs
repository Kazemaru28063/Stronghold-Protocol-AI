// Read-only adapters for the production enemy kits. A category is a selection
// label, not a replacement for the concrete enemy, its forms or its route.
import {data} from './environment.mjs';
import {canAttackCell,stopSites} from './combat-geometry.mjs';
import {phaseAt} from './kit-timing.mjs';
import {elementSupportPhases,supportRate} from './training-support.mjs';
const xy=k=>k.split(',').map(Number),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(...xy(a).map((x,i)=>x-xy(b)[i]));
const hitKeys=/^enemy_(1196_msfyin|1198_msfshu|1200_msfjin|1202_msfzhi|1204_msfhu|1208_msfji|1210_msfden)(?:_2)?$/;
const cache=new Map();
const powers=new WeakMap();
export function trainingEnemyFacts(key){
 if(cache.has(key))return cache.get(key);
 const d=data.enemies[key]||{},bb=d.talents?.bb||{},str=d.talents?.bbStr||{},find=(pattern)=>Object.entries(bb).find(([k])=>pattern.test(k))?.[1]||0;
 const childKey=str['DeadSpawn.enemy_key'],child=childKey&&hitKeys.test(childKey)?data.enemies[childKey]:null;
 const shell=/^enemy_1288_duskls|^enemy_1292_duskld|^enemy_9010_acpupp/.test(key);
 const f={key,name:d.name||key,types:d.acTypes||[],hitCount:hitKeys.test(key),artsOnly:/^enemy_1204_msfhu/.test(key),unblockable:hitKeys.test(key)||key==='enemy_9010_acpupp',
  hits:hitKeys.test(key)?d.stats.maxHp:shell?bb['Revive[Trigger].prop_max_hp']||0:0,
  child:child?{key:childKey,name:child.name,count:Math.max(1,bb['DeadSpawn.cnt']||1),hits:child.stats.maxHp,artsOnly:/^enemy_1204_msfhu/.test(childKey),variable:/^enemy_1207_sfji/.test(key)}:null,
  shell,shellStealth:/^enemy_1288_duskls|^enemy_1292_duskld/.test(key),refraction:find(/^refracting.magic_resistance$/i),
  stealth:(d.abilities||[]).some(a=>/隐匿/.test(a.textRaw||a.text||'')),element:(d.acTypes||[]).includes('ELEMENT')||Object.keys(bb).some(k=>/ep_damage_ratio/.test(k)),
  elementRatio:Math.max(0,...Object.entries(bb).filter(([k])=>/ep_damage_ratio/.test(k)).map(([,v])=>v)),
  pulse:/^enemy_1234_dsubrl/.test(key)?{radius:d.stats.rangeRadius||1.6,interval:1,ratio:1,noAttack:true,ignoreCamouflage:true}:null,
  bleed:bb['Bleeding.attack@bleeding_damage']>0?{damage:bb['Bleeding.attack@bleeding_damage'],duration:bb['Bleeding.attack@duration']}:null,
  zone:/^enemy_1272_nhtank/.test(key)?{radius:1.7,lowOnlyTarget:true,kind:'pollution'}:/^enemy_10122_uacann_2/.test(key)?{radius:1.5,kind:'burning'}:key==='enemy_9006_actoxi'?{radius:.8,kind:'killerPoison'}:null,
  blockWeight:/^enemy_1320_wdrrl_2$/.test(key)?3:key==='enemy_1302_ymtro_2'?4:1,
  changesToAir:/^enemy_1172_dugago/.test(key),floating:(d.abilities||[]).some(a=>/近地悬浮/.test(a.textRaw||a.text||''))};
 cache.set(key,f);return f;
}
export function trainingWave(s){
 const w=s.planningWave||s.wave||{},labels=[s.wave?.pick?.type,s.nativeWave?.pick?.type],enemies=[...new Set((w.spawns||[]).map(x=>x.enemyKey))].map(trainingEnemyFacts);
 const types=[...new Set([...labels,...enemies.flatMap(e=>e.types)].filter(x=>data.factions.types[x]))];
 return {types:types.map(id=>({id,name:data.factions.types[id].name})),selected:s.wave?.pick?.type||s.nativeWave?.pick?.type||null,enemies,source:'Production pick, complete actual wave and native kit adapters; no enemy replacement.'};
}
export function trainingHitRate(src,r,skill=false,{artsOnly=false,targets=1}={}){
 const pr=src.pr||{},attack=skill?src.sk.spec.attack||{}:{},target=skill?{...pr,...src.sk.spec.targeting,...attack}:pr,st=skill?r.skillStats:r.stats,type=attack.dmgType||target.dmgType;
 if(pr.noAttackUnlessSkill&&!skill||target.noAttack||['heal','none'].includes(type)||artsOnly&&!['arts','true'].includes(type))return 0;
 let count=Math.min(targets,Math.max(1,target.maxTargets||1,target.allInRange?targets:1,target.hitAllBlocked?Math.min(targets,st.blockCnt||1):1));
 let rate=(attack.hits||target.hits||1)*count/Math.max(.1,st.interval);
 if(pr.funnel)rate+=count/Math.max(.1,st.interval);
 if(skill&&src.sk.id==='skchr_whitw2_3')rate=(1+(src.sk.bb['attack@cnt']||0))*.8/Math.max(.1,st.interval);
 return rate;
}
// Convert estimated damage throughput into work on the concrete target. A
// death-spawn creates extra hit work; it is NOT ordinary low-HP health damage.
// This deliberately conservative equivalent is candidate guidance only.
export function trainingPower(src,r,route,skill=false,{silenced=false,excludeChildren=false}={}){
 let byProfile=powers.get(src);if(!byProfile)powers.set(src,byProfile=new WeakMap());let byRoute=byProfile.get(r);if(!byRoute)byProfile.set(r,byRoute=new WeakMap());let saved=byRoute.get(route);if(!saved)byRoute.set(route,saved=new Map());const cacheKey=skill+':'+silenced+':'+excludeChildren;if(saved.has(cacheKey))return saved.get(cacheKey);
 const raw=skill?r.onDps:r.offDps;if(!(raw>0))return 0;
 const attack=skill?src.sk.spec.attack||{}:{},type=attack.dmgType||src.pr.dmgType;
 const result=(route.enemies||[]).reduce((n,e)=>{
  const f=trainingEnemyFacts(e.key),res=e.stats.res||0;
  const resRatio=type==='arts'&&f.refraction&&!silenced?Math.max(.05,1-clamp(res+f.refraction,0,100)/100)/Math.max(.05,1-res/100):1;
  const damage=raw*resRatio,hit=trainingHitRate(src,r,skill,{artsOnly:f.artsOnly}),hp=Math.max(1,e.hp),supply=e.mods?.supplyHpMul||1;
  if(f.hitCount)return n+e.n*hp*hit/Math.max(1,Math.round(hp/supply));
  const child=excludeChildren?null:f.child,childRate=child?trainingHitRate(src,r,skill,{artsOnly:child.artsOnly,targets:Math.min(child.count,route.peak6||1)}):0;
  // Descendants inherit round HP buffs but explicitly exclude supply HP buffs.
  const childHits=child?Math.max(1,Math.round(child.hits*(e.mods?.hpMul||1))):f.shell?f.hits:0;
  const extra=childHits?childHits*(child?.count||1)/Math.max(.001,child?childRate:hit):0;
  const effective=extra?hp/(hp/Math.max(.001,damage)+extra):damage;
  return n+e.n*effective;
 },0)/Math.max(1,route.n);
 saved.set(cacheKey,result);return result;
}
export function trainingField(p,fp,layout,profiles,roles){
 const wave=trainingWave(p.s),cells=[],risks=[],elements=[],total=Math.max(1,p.model.routes.reduce((n,r)=>n+r.n,0));let value=0,penalty=0;
 const contact=profiles.map((r,i)=>Math.min(1,p.model.routes.reduce((n,rt)=>n+rt.n/total*rt.tiles.reduce((v,cell)=>v+(canAttackCell(r,rt,cell)||canAttackCell(r,rt,cell,{skill:true})?rt.tileTime:0),0),0)/5));
 const epPhases=profiles.map((r,i)=>elementSupportPhases(fp.sources[i],r));
 for(const [ri,rt]of p.model.routes.entries()){
  if(!rt.n)continue;const share=rt.n/total,stops=stopSites(rt,layout,profiles,roles.map(r=>r.mobile));
  for(const [k,cell]of rt.tiles.entries()){
   const at=(rt.firstSpawn||0)+k*rt.tileTime;let damage=0,hits=0;
   for(let i=0;i<profiles.length;i++)if(layout[i]&&!roles[i].mobile){const r=profiles[i],on=phaseAt(r,at),off=canAttackCell(r,rt,cell),active=canAttackCell(r,rt,cell,{skill:true});
    damage+=(off?trainingPower(fp.sources[i],r,rt)*(1-on):0)+(active?trainingPower(fp.sources[i],r,rt,true)*on:0);
    hits+=(off?trainingHitRate(fp.sources[i],r)*(1-on):0)+(active?trainingHitRate(fp.sources[i],r,true)*on:0);
   }
   const timed=rt.enemies.some(e=>{const f=trainingEnemyFacts(e.key);return f.hitCount||f.child||f.shell;}),refracted=rt.enemies.some(e=>trainingEnemyFacts(e.key).refraction>0);
   if(timed||refracted){const contribution=share*Math.log1p(damage/Math.max(50,rt.hp/20))/Math.max(1,rt.tiles.length);value+=contribution;cells.push({key:cell,route:ri,damage,hits,kind:timed?'frequency':'refraction',value:contribution});}
  }
  for(const e of rt.enemies){const f=trainingEnemyFacts(e.key);if(!f.pulse&&!f.zone&&!f.bleed)continue;
   for(let i=0;i<profiles.length;i++){if(!layout[i]||roles[i].mobile||roles[i].intentionalDeath)continue;const r=profiles[i];
    const near=rt.tiles.filter(k=>dist(k,layout[i].key)<=(f.pulse?.radius||e.stats.rangeRadius||1)+.25);if(!near.length||f.pulse&&r.stats.flags?.stealth)continue;
    let pressure=0;
    if(f.pulse)pressure=e.atk*Math.max(.05,1-r.stats.res/100)/f.pulse.interval;
    if(f.bleed&&[...stops.values()].some(st=>st.unit===i))pressure+=f.bleed.damage*Math.max(.05,1-r.stats.res/100);
    // Zone primary selection remains the native engine's job. This proximity
    // estimate never treats taunt as protection against an untargeted pulse.
    if(f.zone)pressure+=f.zone.kind==='pollution'?50:f.zone.kind==='burning'?150:e.atk*.15;
    const heal=profiles.reduce((n,q,j)=>n+(q.healPhases||[]).reduce((v,ph)=>v+supportRate(ph,layout,profiles,i,{contact:contact[j]}),0),0)+r.passiveSelfHps;
    const exposure=near.length*rt.tileTime,uncovered=Math.max(0,pressure-heal),importance=.3+Math.min(2,r.dps/1000)+(r.healer>0?.5:0),loss=e.n/total*importance*clamp(uncovered*Math.min(6,exposure)/Math.max(1,r.stats.maxHp),0,2);
    penalty+=loss;risks.push({unit:i,key:layout[i].key,enemy:e.key,kind:f.pulse?'walkingPulse':f.zone?'persistentZone':'bleed',pressure,heal,exposure,penalty:loss});
   }
  }
  // Gauge estimates use real elemental ratios and actual candidate selection.
  // A pulse hits everyone in radius; a normal attack uses blocker/taunt/order.
  for(const e of rt.enemies){const f=trainingEnemyFacts(e.key);if(!(f.elementRatio>0))continue;
   const exposure=Array(profiles.length).fill(0);
   for(const cell of rt.tiles){const radius=f.pulse?.radius||e.stats.rangeRadius||.8,eligible=layout.flatMap((pos,i)=>!roles[i].mobile&&!profiles[i].stats.flags?.stealth&&dist(cell,pos.key)<=radius+.25?[i]:[]);
    const stop=stops.get(cell);eligible.sort((a,b)=>Number(stop?.unit===b)-Number(stop?.unit===a)||(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]);
    if(!eligible.length)continue;const victims=f.pulse?eligible:/^enemy_116[12]_(tidmag|magmot)/.test(e.key)?eligible.filter(i=>xy(layout[i].key).reduce((n,x,k)=>n+Math.abs(x-xy(layout[eligible[0]].key)[k]),0)<=1):[eligible[0]];
    for(const i of victims)exposure[i]+=rt.tileTime;
   }
   for(let i=0;i<profiles.length;i++){if(exposure[i]<=0||roles[i].intentionalDeath)continue;
    const rate=e.atk*f.elementRatio/(f.pulse?.interval||Math.max(.5,e.stats.bat||2)),recovery=epPhases.reduce((n,phases,j)=>n+phases.reduce((v,ph)=>{if(!ph.grid.has(layout[i].key)||ph.direct&&profiles[i].noHeal)return v;const count=layout.filter((pos,k)=>ph.grid.has(pos.key)&&(!ph.direct||!profiles[k].noHeal)).length;return v+ph.rate*ph.weight/(ph.count===Infinity?1:Math.max(1,count/Math.max(1,ph.count)));},0),0);
    const deficit=Math.max(0,rate-recovery),burstRisk=clamp(deficit*Math.min(8,exposure[i])/1000,0,2),importance=.3+Math.min(2,profiles[i].dps/1000)+(profiles[i].healer>0?.5:0),loss=e.n/total*importance*burstRisk;
    penalty+=loss;elements.push({unit:i,key:layout[i].key,enemy:e.key,rate,recovery,exposure:exposure[i],burstRisk,penalty:loss});
   }
  }
 }
 return {...wave,cells,risks,elements,value,penalty,limitation:'Proposal estimates only: hit events, round-scaled children, refraction RES, sustained exposure and separate elemental recovery. Exact damage riders, silence timing, elemental bursts, reveal, aggro, deaths and form transitions are resolved by the unchanged native battle.'};
}
