// Native FireWeapon/KillOthers adapter. These are random whole-field hits, not
// splash and not ordinary range-limited/taunt-directed attacks. This bounds
// possible ammo from the supplied real normal flyers; exact grabs, interrupt
// timing, kills and RNG still belong exclusively to the unchanged simulator.
import {data} from './environment.mjs';
const cache=new WeakMap(),clamp=x=>Math.max(0,Math.min(1,x));
export function globalVolleyFacts(p){
 if(cache.has(p))return cache.get(p);
 const spawns=(p.s.planningWave||p.s.wave).spawns;
 const emitters=spawns.flatMap(sp=>{const e=data.enemies[sp.enemyKey],grab=e?.skills?.find(s=>s.prefabKey==='KillOthers'),fire=e?.skills?.find(s=>s.prefabKey==='FireWeapon');return grab&&fire?Array.from({length:sp.count||1},(_,k)=>{const first=(sp.time||0)+k*(sp.interval||0);return{enemy:sp.enemyKey,count:1,first,atk:(e.stats.atk||0)*(sp.mods?.atkMul||1),scale:fire.bb.atk_scale||1,interval:fire.cooldown||10,firstShot:first+Math.max(grab.initCooldown||5,fire.initCooldown||5)+(grab.bb.duration||4)+.5,cap:Math.max(1,e.raw?.sp?.maxSp||3),captureRadius:(grab.bb.range_radius||1.5)*2.5};}):[];});
 const prey=spawns.filter(sp=>{const e=data.enemies[sp.enemyKey];return e?.isFlyEnemy&&e.rank==='NORMAL'&&!e.isBoss;}).reduce((n,sp)=>n+(sp.count||1),0);
 const n=emitters.reduce((v,e)=>v+e.count,0),result=emitters.map(e=>({...e,shots:prey*(e.count/Math.max(1,n)),preyBudget:prey}));cache.set(p,result);return result;
}
function tail(n,prob,need){let sum=0;for(let k=Math.max(0,need);k<=n;k++){let choose=1;for(let j=1;j<=k;j++)choose=choose*(n-j+1)/j;sum+=choose*prob**k*(1-prob)**(n-k);}return clamp(sum);}
export function globalVolleyExposure(p,profiles){
 const horizon=p.s.wave.timeLimit||90,facts=globalVolleyFacts(p).filter(e=>e.shots>0&&e.firstShot<horizon),pressure=profiles.map(()=>0),fatalProbability=profiles.map(()=>0),sites=[];
 const eligible=profiles.flatMap((r,i)=>r&&(!r.stats.flags?.stealth&&!r.stats.flags?.camou||r.baseBlockFly||r.skillBlockFly)&&!r.stats.flags?.untargetable&&!r.stats.flags?.sleep?[i]:[]);
 const totalShots=facts.reduce((n,f)=>n+f.shots,0),cap=Math.max(1,...facts.map(f=>f.cap));
 for(const f of facts){if(!eligible.length)continue;const whole=Math.floor(totalShots/cap),rest=totalShots-whole*cap,casts=whole+Number(rest>0),first=f.firstShot;
  for(const i of eligible){const r=profiles[i],st=r.stats,packet=Math.max(f.atk*f.scale*.05,f.atk*f.scale-(st.def||0))*(st.physTakenMul??1)*(st.dmgTakenMul??1),expectedHits=f.shots/eligible.length;
   // A whole-field source invalidates an otherwise zero-pressure rear cell.
   // Expected HPS and instantaneous repeated-hit risk remain separate.
   pressure[i]+=packet*expectedHits/Math.max(1,horizon-first);
   // Expected ammo may be split across emitters, but one emitter can capture
   // several flyers. Keep that possible 3-hit burst without multiplying the
   // total ammo budget by the number of emitters.
   const needed=Math.max(1,Math.ceil(st.maxHp/Math.max(1,packet))),perCast=tail(cap,1/eligible.length,needed),remainder=rest>0?tail(Math.ceil(rest),1/eligible.length,needed)*rest/Math.ceil(rest):0,pooledFatal=1-(1-perCast)**whole*(1-remainder),fatal=1-(1-pooledFatal)**(f.shots/Math.max(1,totalShots));
   fatalProbability[i]=1-(1-fatalProbability[i])*(1-fatal);
   sites.push({unit:i,name:r.name,enemy:f.enemy,kind:'globalRandomVolley',packet,expectedHits,possibleCasts:casts,firstArrival:first,fatalProbability:fatal,ignoresTaunt:true,global:true,preyBudget:f.preyBudget,pressure:packet*expectedHits/Math.max(1,horizon-first)});
  }
 }
 return{facts,sites,pressure,fatalProbability,limitation:'Possible ammo budget from the actual normal flyers, split across real emitters. Expected grabs are not guaranteed; early kills, control, interruptions, death and per-shot random reselection are resolved only by native simulation. No adjacency/splash penalty or taunt protection is invented.'};
}
