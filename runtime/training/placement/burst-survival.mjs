// Short-window preparation risk. Healing throughput is not stored as spare HP.
// Native spawn counts/timing and scaled enemy attributes bound simultaneous fire.
import {data} from './environment.mjs';
import {stopSites} from './combat-geometry.mjs';
import {supportAt,hasTimedSupport} from './vital-support.mjs';
import {enemyTerrain} from './terrain-guidance.mjs';
import {ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
import {defensiveStatsAt} from './kit-timing.mjs';
const xy=k=>k.split(',').map(Number);
const distance=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function impactDamage(st,foe,mods={}){
 const atk=(foe.atk||0)*(mods.atkMul??1),arts=foe.dmgType==='arts',trueDmg=foe.dmgType==='true';
 const mitigation=trueDmg?atk:arts?atk*Math.max(.05,1-(st.res||0)/100)*(st.artsTakenMul??1):Math.max(atk*.05,atk-(st.def||0))*(st.physTakenMul??1);
 return mitigation*(st.dmgTakenMul??1);
}
export function burstEnvelope({hp,hits,healRate=0,regenRate=0,healInterval=1,selfPerHit=0,selfInterval=1,window=2,shieldHits=0,shieldBreakHeal=0}){
 // Arrivals at zero are resolved before an arbitrary first heal; later pulses
 // are bounded by HP and cannot revive an already killed unit.
 const ev=hits.map(h=>({t:h.time,damage:h.amount}));
 if(healRate>0)for(let t=Math.max(.05,healInterval);t<=window;t+=Math.max(.05,healInterval))ev.push({t,heal:healRate*healInterval});
 if(selfPerHit>0)for(let t=Math.max(.05,selfInterval);t<=window;t+=Math.max(.05,selfInterval))ev.push({t,heal:selfPerHit});
 ev.sort((a,b)=>a.t-b.t||(b.damage||0)-(a.damage||0));let h=hp,min=hp,last=0;
 for(const e of ev){h=Math.min(hp,h+regenRate*Math.max(0,e.t-last));last=e.t;let damage=e.damage||0;if(damage>0&&shieldHits>0){shieldHits--;damage=0;h=Math.min(hp,h+shieldBreakHeal);}h=Math.min(hp,h+(e.heal||0))-damage;min=Math.min(min,h);if(h<=0)return {fatal:true,minHp:h,margin:h/hp};}
 return {fatal:false,minHp:min,margin:min/hp};
}
export function burstSurvival({p,fp,layout,profiles,mobile,heal,regen,reveal=[],devour=[],nativeSplashAudit=false,supportPlan=null,healing=null,splashPackets=[]}){
 const reports=profiles.map((r,i)=>({unit:i,name:r.name,reliability:1,risk:0,margin:1,events:[]}));
 for(const route of p.model.routes){
  const stops=stopSites(route,layout,profiles,mobile),start=route.tiles[0];
  const spawns=p.s.wave.spawns.filter(sp=>{const rt=p.s.wave.routes[sp.routeIndex];return rt?.start.join(',')===start&&(rt.motion==='FLY')===route.fly;});
  const threat=spawns.flatMap((sp,spawnIndex)=>Array.from({length:sp.count||1},(_,k)=>({sp,instance:spawnIndex+':'+k,at:(sp.time||0)+k*(sp.interval||0),enemy:data.enemies[sp.enemyKey]}))).filter(x=>x.enemy);
  for(let i=0;i<profiles.length;i++){
   if(mobile[i])continue;const r=profiles[i],pos=layout[i].key;
   if(p.active.includes('indomShip')&&/^chess_char_2_12_/.test(fp.sources[i].id))continue;
   // Planned food deaths cannot be treated as a failure of the durable terminal.
   if(p.active.includes('egirShip')&&devour.some((a,j)=>j!==i&&a.ancestors?.includes(i)))continue;
   const site=[...stops.values()].find(s=>s.unit===i),holding=!!site;
   // The native AOEAttack kit makes one secondary packet around its blocked
   // target, even on off-path ground. It is not a ranged attack classification.
   const splash= nativeSplashAudit?threat.filter(x=>x.enemy.skills?.some(s=>s.prefabKey==='AOEAttack')&&[...stops.values()].some(h=>h.unit!==i&&h.capacity>=3&&distance(layout[h.unit].key,pos)<=1)).map(x=>({...x,splashScale:x.enemy.talents?.bb?.['AOEAttack.atk_scale']||x.enemy.skills.find(s=>s.prefabKey==='AOEAttack')?.bb?.atk_scale||1})):[];
   if(!holding&&!splash.length&&!threat.some(x=>['RANGED','ALL'].includes(x.enemy.applyWay)&&route.tiles.some(k=>distance(k,pos)<=(x.enemy.stats.rangeRadius||0)+ALLY_COLLIDER_RADIUS)))continue;
   const stealth=r.stats.flags?.stealth||r.stats.flags?.camou;
   const arrivals=[...threat.filter(x=>holding&&!route.fly||['RANGED','ALL'].includes(x.enemy.applyWay)&&!stealth),...splash];
   if(!arrivals.length)continue;
   // Six seconds of accumulation is a conservative bound for a held cluster;
   // only actual spawn times are used, never fabricated enemy multipliers.
   let peak=[];
   for(const a of arrivals){let group=arrivals.filter(x=>x.at>=a.at&&x.at<a.at+6);
    const damage=x=>impactDamage(defensiveStatsAt(r,x.at+(site?.index||0)*route.tileTime),{...x.enemy.stats,atk:x.enemy.stats.atk*(x.splashScale||1)},x.sp.mods);
    // A block-one operator can still be shot by several unblocked ranged foes.
    // Keep melee capacity and the ranged concentration envelope independent.
    // First-hit splash excludes its primary target in the native kit. A foe
    // that might attack either this holder or a neighbor is one attacker, not
    // two. Simultaneous zero-interval spawns retain distinct instance IDs.
    const distinct=new Map();for(const x of group)if(!distinct.has(x.instance)||damage(x)>damage(distinct.get(x.instance)))distinct.set(x.instance,x);
    const ordered=[...distinct.values()].sort((a,b)=>damage(b)-damage(a)),ranged=x=>x.splashScale||['RANGED','ALL'].includes(x.enemy.applyWay);
    group=[...ordered.filter(ranged).slice(0,3),...ordered.filter(x=>!ranged(x)).slice(0,holding?Math.max(1,Math.ceil(Math.max(r.block,r.skillBlock))):0)];
    if(group.reduce((n,x)=>n+damage(x),0)>peak.reduce((n,x)=>n+damage(x),0))peak=group;
   }
   if(!peak.length)continue;
   const firstCell=site?.cell||route.tiles.find(k=>distance(k,pos)<=(route.range||0)+ALLY_COLLIDER_RADIUS);
   const hits=peak.flatMap(x=>{const foe={...x.enemy.stats,...p.s.wave.overrides?.[x.sp.enemyKey]?.stats},env=enemyTerrain(route,x.sp.enemyKey,firstCell);foe.atk*=(x.splashScale||1)*(env?.atkMul??1);const amount=impactDamage(defensiveStatsAt(r,x.at+(site?.index||0)*route.tileTime),foe,x.sp.mods),interval=Math.max(.15,(foe.bat||2)*100/Math.max(10,(foe.aspd||100)+(env?.aspd||0)));
    return Array.from({length:x.splashScale?1:Math.ceil(2/interval)},(_,k)=>({time:k*interval,amount}));});
   if(r.terrainDamage>0)for(let time=1;time<=2;time++)hits.push({time,amount:r.terrainDamage});
   const threatenedAt=site?.index??Math.max(0,route.tiles.findIndex(k=>distance(k,pos)<=(route.range||0)+ALLY_COLLIDER_RADIUS));
   const arrival=Math.min(...peak.map(x=>x.at))+threatenedAt*route.tileTime;
   const vital=hasTimedSupport(supportPlan,healing)?supportAt(profiles,supportPlan,healing,i,arrival):null;
   const maxHp=vital?.maxHp??r.stats.maxHp,hps=vital?.heal??heal[i],rps=vital?.regen??regen[i];
   const firstGroup=Math.min(...peak.map(x=>x.at))<=Math.min(...threat.map(x=>x.at))+1e-6;
   const shieldHits=firstGroup?r.initialShieldHits||0:0;
   const outcome=burstEnvelope({hp:maxHp,hits,healRate:r.noHeal?0:hps,regenRate:rps+(r.passiveSelfHps||0),healInterval:Math.max(.25,...profiles.flatMap((h,j)=>h.healGrid?.has(pos)&&h.healer>0&&!mobile[j]?[h.stats.interval]:[])),selfPerHit:fp.sources[i].pr.selfHeal||0,selfInterval:r.stats.interval,window:2,shieldHits,shieldBreakHeal:r.shieldBreakHeal||0});
   const supported=profiles.reduce((n,a,j)=>n+(j!==i&&(a.initial.has(site?.cell)||a.active.has(site?.cell))?a.dps:0),0);
   const exposed=holding?1:.65,rawRisk=outcome.fatal?1:clamp((.45-outcome.margin)/.45),risk=rawRisk*exposed;
   // Even large HPS cannot cancel a fatal opening volley. Keep a nonzero prior
   // for control/shields that this coarse envelope does not represent.
   const reliability=clamp(1-.8*risk,.2,1),out=reports[i];
   if(risk>out.risk){out.risk=risk;out.margin=outcome.margin;out.reliability=reliability;out.events=[{route:start,holding,concurrent:peak.length,window:2,arrival,damage:hits.reduce((n,h)=>n+h.amount,0),maxHp,hpInspire:vital?.hpBonus||0,healingPerSecond:hps,regenerationPerSecond:rps,fatalOpening:outcome.fatal,supportedDps:supported,mechanisms:peak.some(x=>x.splashScale)?['native-first-hit-splash']:['normal-attack']}];}
  }
 }
 // Secondary shells/bombs are not AOEAttack melee kits. Keep their actual
 // projected packet timing: HPS cannot cancel a lethal first volley.
 for(let i=0;i<profiles.length;i++){
  if(mobile[i]||p.active.includes('indomShip')&&/^chess_char_2_12_/.test(fp.sources[i].id)||p.active.includes('egirShip')&&devour.some((a,j)=>j!==i&&a.ancestors?.includes(i)))continue;
  const own=splashPackets.filter(x=>x.unit===i&&x.probability>=.1),r=profiles[i];
  for(const first of own){
   const group=own.filter(x=>x.time>=first.time&&x.time<=first.time+2),vital=hasTimedSupport(supportPlan,healing)?supportAt(profiles,supportPlan,healing,i,first.time):null,hp=vital?.maxHp??r.stats.maxHp;
   const outcome=burstEnvelope({hp,hits:group.map(x=>({time:x.time-first.time,amount:x.amount})),healRate:r.noHeal?0:vital?.heal??heal[i],regenRate:(vital?.regen??regen[i])+(r.passiveSelfHps||0),healInterval:Math.max(.25,...profiles.flatMap((h,j)=>h.healGrid?.has(layout[i].key)&&h.healer>0&&!mobile[j]?[h.stats.interval]:[])),window:2});
   const probability=Math.max(...group.map(x=>x.probability)),risk=(outcome.fatal?1:clamp((.45-outcome.margin)/.45))*probability;
   if(risk>reports[i].risk){reports[i]={...reports[i],risk,reliability:clamp(1-.8*risk,.2,1),margin:outcome.margin,events:[{route:first.route,holding:false,concurrent:new Set(group.map(x=>x.instance)).size,window:2,arrival:first.time,damage:group.reduce((n,x)=>n+x.amount,0),maxHp:hp,hpInspire:vital?.hpBonus||0,healingPerSecond:vital?.heal??heal[i],regenerationPerSecond:vital?.regen??regen[i],fatalOpening:outcome.fatal,mechanisms:[...new Set(group.map(x=>x.mechanism))],probability}]};}
  }
 }
 return {units:reports,penalty:reports.reduce((n,r)=>n+r.risk,0),limitation:'Conservative two-second attack envelope plus projected native splash packets. Cooldown phase, conditional shields, control and revival remain resolved by the engine.'};
}
