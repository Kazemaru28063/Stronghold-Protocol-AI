// Small capacity/arrival queue for preparation guidance, not a combat engine.
// Every ground-deployed body is considered; neither profession nor unit name
// decides who blocks. Earlier path stations claim enemies before later ones.
import {data} from './environment.mjs';
import {stopSites} from './combat-geometry.mjs';
import {phaseAt} from './kit-timing.mjs';
import {controlField} from './tactical-fields.mjs';
export function blockingFlow({p,layout,profiles:rr,mobile=[],life=[],survival=[]}){
 const reports=[];
 for(const rt of p.model.routes.filter(r=>!r.fly)){
  const stops=stopSites(rt,layout,rr,mobile),stations=new Map([...stops].map(([key,s])=>[key,{...s,arrivals:0,blocked:0,timeoutHeld:0,unsupportedSeconds:0,weight:1-s.index/Math.max(1,rt.tiles.length-1)}]));
  const slots=new Map([...stations].map(([key,s])=>[key,new Array(Math.max(1,Math.min(30,Math.floor(s.capacity)))).fill(-Infinity)]));
  const spawns=p.s.wave.spawns.filter(sp=>rt.routeIndices?.includes(sp.routeIndex)).flatMap(sp=>{
   const foe=data.enemies[sp.enemyKey],stats={...foe.stats,...p.s.wave.overrides?.[sp.enemyKey]?.stats},hp=stats.maxHp*(sp.mods?.hpMul??1)*(sp.mods?.supplyHpMul??1);
   return Array.from({length:sp.count||1},(_,k)=>({time:(sp.time||0)+k*(sp.interval||0),hp}));
  }).sort((a,b)=>a.time-b.time);
  const horizon=p.s.wave.timeLimit||90,field=controlField(rt,rr,mobile);let exit=0;
  for(const spawn of spawns){let time=spawn.time,hp=spawn.hp;
   for(const tile of rt.tiles){
    if(time>=horizon||hp<=0)break;const station=stations.get(tile),slot=station?slots.get(tile).findIndex(t=>t<=time):-1;
    const own=slot>=0?station.unit:-1;
    const dps=rr.reduce((n,r,i)=>{
     if(mobile[i])return n;const active=phaseAt(r,time,spawn.time),off=r.initial.has(tile)||own===i,on=r.active.has(tile)||own===i;
     return n+((off?r.offDps*(1-active):0)+(on?r.onDps*active:0))*(survival[i]??1)+(own===i?r.reflectDps||0:0);
    },0);
    let dwell=rt.tileTime+(field.cells.get(tile)?.extra||0);
    if(station){station.arrivals++;
     if(slot>=0){
      const bound=Math.min(horizon-time,Math.max(.1,life[own]??rr[own].stats.maxHp/Math.max(1,rr[own].incoming))),killTime=dps>0?hp/dps:Infinity,hold=Math.min(bound,killTime);
      slots.get(tile)[slot]=time+hold;station.blocked++;dwell+=hold;
      if(killTime>bound&&time+bound>=horizon-.1)station.timeoutHeld++;
      if(killTime>30)station.unsupportedSeconds+=hold;
     }
    }
    hp-=dps*dwell;time+=dwell;
   }if(hp>0&&time<horizon)exit++;
  }
  reports.push({route:rt.tiles[0],n:spawns.length,exit,stations:[...stations.values()].map(s=>({...s,share:s.arrivals?s.blocked/s.arrivals:0}))});
 }
 return reports;
}
