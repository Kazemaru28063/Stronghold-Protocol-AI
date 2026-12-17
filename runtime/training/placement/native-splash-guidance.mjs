// Native enemy adapters. Only shapes implemented by the copied original engine
// are described here; this does not invent a new enemy ability or wave.
import {stopSites} from './combat-geometry.mjs';
import {enemyTerrain,terrainDwell,terrainCell} from './terrain-guidance.mjs';
import {phaseAt} from './kit-timing.mjs';
import {impactDamage} from './burst-survival.mjs';
import {ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
import {attackStand,attackWindup} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/ai.js';
import {data} from './environment.mjs';
const xy=k=>k.split(',').map(Number);
const dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
export function splashShape(key){
 if(/^enemy_116[12]_(tidmag|magmot)/.test(key))return 'plus';
 if(/^enemy_1040_bombd/.test(key))return 'square';
 if(/^enemy_1112_emppnt/.test(key))return 'circle';
 return null;
}
export function splashVictim(shape,center,target){const a=xy(center),b=xy(target),dr=Math.abs(a[0]-b[0]),dc=Math.abs(a[1]-b[1]);return shape==='plus'?dr+dc<=1:shape==='circle'?Math.hypot(dr,dc)<=1.45:Math.max(dr,dc)<=1;}
// Public-route projection, not another combat engine. One enemy instance owns
// one cooldown: visiting several cells must not create simultaneous copies of
// its bomb. A shell repeats; a bomber drops once. Collateral ignores camouflage,
// while unblocking stealth still excludes an area victim in the native engine.
export function projectSplashPackets(p,layout,profiles,mobile=[],deathTimes=[]){
 const packets=[],horizon=p.s.wave.timeLimit||90;
 const alive=(i,t)=>deathTimes[i]==null||t<=deathTimes[i]+1e-8;
 for(const rt of p.model.routes){
  const stops=stopSites(rt,layout,profiles,mobile);
  const spawns=p.s.wave.spawns.filter(sp=>rt.routeIndices?.includes(sp.routeIndex)&&rt.enemies.some(e=>e.key===sp.enemyKey));
  for(const sp of spawns){
   const shape=splashShape(sp.enemyKey);if(!shape)continue;
   const foe=rt.enemies.find(e=>e.key===sp.enemyKey),single=/^enemy_1040_bombd/.test(sp.enemyKey),shell=/^enemy_1112_emppnt/.test(sp.enemyKey);
   for(let q=0;q<(sp.count||1);q++){
    let time=(sp.time||0)+q*(sp.interval||0),next=time+(single?1:0),remaining=1,spent=false;
    for(const tile of rt.tiles){
     if(time>=horizon||spent||remaining<.03)break;
     const stop=stops.get(tile),holder=stop?.unit,held=stop&&alive(holder,time)?Math.min(6,stop.capacity*2):0,env=enemyTerrain(rt,foe.key,tile);let end=Math.min(horizon,time+terrainDwell(rt,tile)+held);
     const visible=i=>(rt.fly||!(phaseAt(profiles[i],time)>.5?profiles[i].skillLiftoff:profiles[i].baseLiftoff))&&(!(profiles[i].stats.flags?.stealth||profiles[i].stats.flags?.camou)||holder===i);
     const choices=profiles.flatMap((r,i)=>!mobile[i]&&visible(i)&&dist(tile,layout[i].key)<=(foe.stats.rangeRadius||2)+(single?0:ALLY_COLLIDER_RADIUS)?[i]:[]).sort((a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
     if(choices.some(i=>alive(i,time))){
      const interval=Math.max(.15,(foe.stats.bat||2)*100/Math.max(10,(foe.stats.aspd||100)+(env?.aspd||0)));
      const native={def:data.enemies[foe.key],profile:{},s:{interval}},stand=attackStand(native),wind=single?0:attackWindup(native);
      for(let cast=Math.max(time+wind,next),attempt=0;cast<end&&attempt++<Math.ceil(horizon/.15);cast+=interval){
       // A repeated artillery shot must choose again after the decoy dies,
       // even when that happens inside this same route cell.
       const living=choices.filter(i=>alive(i,cast)),target=living.includes(holder)?holder:living[0];
       if(target===undefined)break;
       const impact=cast+(shell?3:single?.267+dist(tile,layout[target].key)/5:0);
       // Ranged attacks stop walking for the native attack animation. Separated
       // finite decoys can buy successive attack stops; this is not air block.
       if(!held&&!single)end=Math.min(horizon,end+stand.wind+stand.rest);
       for(let i=0;i<profiles.length;i++){
        if(mobile[i]||!alive(i,impact)||(profiles[i].stats.flags?.stealth&&holder!==i)||!rt.fly&&(phaseAt(profiles[i],impact)>.5?profiles[i].skillLiftoff:profiles[i].baseLiftoff)||!splashVictim(shape,layout[target].key,layout[i].key))continue;
        const r=profiles[i],st=phaseAt(r,impact)>.5?r.skillStats:r.stats,amount=impactDamage(st,{...foe.stats,atk:foe.atk*(env?.atkMul??1),dmgType:shell||single?'phys':foe.stats.dmgType});
        if(impact<horizon)packets.push({unit:i,time:impact,amount,probability:remaining,primary:i===target,replaceNormal:single,enemy:foe.key,instance:rt.id+':'+sp.routeIndex+':'+sp.time+':'+q,route:rt.tiles[0],target,tile,mechanism:single?'single-bomb':shell?'delayed-shell':'cross-attack'});
       }
       next=cast+interval;if(single){spent=true;break;}
      }
     }
     const fire=profiles.reduce((n,r,i)=>{if(mobile[i]||!alive(i,time))return n;const on=phaseAt(r,time),seconds=Math.max(0,Math.min(end,deathTimes[i]??end)-time);return n+((!rt.fly||r.baseAir?r.initial.has(tile)?r.offDps*(1-on):0:0)+(!rt.fly||r.skillAir?r.active.has(tile)?r.onDps*on:0:0))*seconds;},0);
     remaining*=Math.exp(-(fire+(terrainCell(rt,tile)?.damage||0)*(end-time))/Math.max(1,foe.hp*1.8));time=end;
    }
   }
  }
 }
 return packets.sort((a,b)=>a.time-b.time);
}
export function nativeSplashExposure(p,layout,profiles,mobile=[]){
 const clusters=[],pressure=profiles.map(()=>0),exposure=profiles.map(()=>[]),total=p.model.routes.reduce((n,r)=>n+r.n,0)||1;
 const peak=Math.max(1,...profiles.map(r=>r.dps));let penalty=0;
 for(const rt of p.model.routes){
  const stops=stopSites(rt,layout,profiles,mobile);
  for(const foe of rt.enemies||[]){
   const shape=splashShape(foe.key);if(!shape)continue;
   const range=foe.stats.rangeRadius||2.5,seen=new Set();let remaining=1;
   for(let k=0;k<rt.tiles.length;k++){
    const tile=rt.tiles[k],holder=stops.get(tile)?.unit;
    const visible=i=>!(profiles[i].stats.flags?.stealth||profiles[i].stats.flags?.camou)||holder===i;
    const choices=profiles.flatMap((r,i)=>!mobile[i]&&visible(i)&&dist(tile,layout[i].key)<=range+(/^enemy_1040_bombd/.test(foe.key)?0:ALLY_COLLIDER_RADIUS)?[i]:[]).sort((a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
    const target=choices.includes(holder)?holder:choices[0];
    if(target!==undefined){
     const victims=profiles.flatMap((r,i)=>!mobile[i]&&(!(r.stats.flags?.stealth)||holder===i)&&splashVictim(shape,layout[target].key,layout[i].key)?[i]:[]),sig=target+':'+victims.join(',');
     if(!seen.has(sig)){
      seen.add(sig);const firstArrival=rt.firstSpawn+k*rt.tileTime,early=1-.5*k/Math.max(1,rt.tiles.length-1);
      const importance=i=>.3+profiles[i].dps/peak+(profiles[i].healer>0||profiles[i].regen>0?.7:0)+(p.gs[i].some(g=>g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND')?.5:0);
      const secondary= victims.filter(i=>i!==target);
      const value=secondary.reduce((n,i)=>n+importance(i),0)*remaining*early*foe.n/total;
      clusters.push({target,victims,tile,route:rt.tiles[0],enemy:foe.key,shape,firstArrival,remaining,penalty:value});penalty+=value;
      for(const i of secondary){
       const env=enemyTerrain(rt,foe.key,tile),st=profiles[i].stats,atk=foe.atk*(env?.atkMul??1),raw=foe.stats.dmgType==='arts'?atk*Math.max(.05,1-st.res/100)*(st.artsTakenMul??1):Math.max(atk*.05,atk-st.def)*(st.physTakenMul??1);
       const rate=raw*(st.dmgTakenMul??1)/Math.max(.15,(foe.stats.bat||2)*100/Math.max(10,(foe.stats.aspd||100)+(env?.aspd||0)))*Math.min(3,rt.peak6||1)*remaining;
       pressure[i]=Math.max(pressure[i],rate);exposure[i].push({route:rt.tiles[0],incoming:rate,firstArrival,enemy:foe.key});
      }
     }
    }
    const fire=profiles.reduce((n,r,i)=>n+(!mobile[i]&&(r.initial.has(tile)||r.active.has(tile))&&(!rt.fly||r.baseAir||r.skillAir)?r.dps:0),0);
    remaining*=Math.exp(-(fire+(terrainCell(rt,tile)?.damage||0))*terrainDwell(rt,tile)/Math.max(1,rt.hp*1.8));
   }
  }
 }
 return {penalty,clusters,pressure,exposure};
}
