// Small capacity/arrival queue for preparation guidance, not a combat engine.
// Every ground-deployed body is considered; neither profession nor unit name
// decides who blocks. Earlier path stations claim enemies before later ones.
import {data} from './environment.mjs';
import {stopSites,canAttackCell} from './combat-geometry.mjs';
import {phaseAt} from './kit-timing.mjs';
import {controlField} from './tactical-fields.mjs';
import {coldDamageFactor} from './control-opportunity.mjs';
import {nativeSpawnKey} from './review-web/native-lanes.mjs';
import {terrainDwell,terrainCell} from './terrain-guidance.mjs';
export function blockingFlow({p,layout,profiles:rr,mobile=[],life=[],survival=[],onVisit=null}){
 const horizon=p.s.wave.timeLimit||90,slots=rr.map(r=>Array(Math.max(0,Math.min(30,Math.ceil(Math.max(r.block||0,r.skillBlock||0))))).fill(-Infinity));
 const reports=p.model.routes.map(rt=>({route:rt.tiles[0],routeId:rt.id,fly:!!rt.fly,n:0,exit:0,controlHeld:0,killed:0,stations:[...stopSites(rt,layout,rr,mobile)].map(([cell,s])=>({...s,cell,arrivals:0,blocked:0,timeoutHeld:0,unsupportedSeconds:0,holdSeconds:0,damageWhileHeld:0,cleared:0,claims:[],weight:1-s.index/Math.max(1,rt.tiles.length-1)}))}));
 const contexts=p.model.routes.map((rt,i)=>({rt,report:reports[i],stations:new Map(reports[i].stations.map(s=>[s.cell,s])),fields:new Map()})),queue=[];
 let serial=0;
 for(const c of contexts)for(const sp of p.s.wave.spawns.filter(sp=>c.rt.routeIndices?.includes(sp.routeIndex)&&c.rt.enemies.some(e=>e.key===sp.enemyKey))){
  const foe=data.enemies[sp.enemyKey],stats={...foe.stats,...p.s.wave.overrides?.[sp.enemyKey]?.stats},prepared=c.rt.enemies.find(e=>e.spawnKey===nativeSpawnKey(sp.enemyKey,sp.mods));
  const hp=prepared?.hp??stats.maxHp*(sp.mods?.hpMul??1);
  for(let k=0;k<(sp.count||1);k++){queue.push({id:serial++,c,index:0,time:(sp.time||0)+k*(sp.interval||0),spawnTime:(sp.time||0)+k*(sp.interval||0),hp});c.report.n++;}
 }
 const fieldAt=(c,time)=>{const t=Math.floor(time/2)*2;if(!c.fields.has(t))c.fields.set(t,controlField(c.rt,rr,mobile,t));return c.fields.get(t);};
 // Process arrivals from all gates in chronological order. Each body has one
 // shared slot calendar, including when two routes merge into the same cell.
 while(queue.length){
  let first=0;for(let k=1;k<queue.length;k++)if(queue[k].time<queue[first].time||queue[k].time===queue[first].time&&queue[k].id<queue[first].id)first=k;
  const q=queue.splice(first,1)[0],{c}=q,{rt,report}=c;
  if(q.hp<=0){report.killed++;continue;}if(q.time>=horizon){report.controlHeld++;continue;}
  if(q.index>=rt.tiles.length){report.exit++;continue;}
  const tile=rt.tiles[q.index],station=c.stations.get(tile),holder=station&&rr[station.unit];
  const capacity=holder?.skillLiftoff?(phaseAt(holder,q.time,q.spawnTime)>.5?station.onCapacity:station.offCapacity):station?.capacity;
  const slot=station?slots[station.unit].findIndex((t,i)=>i<Math.max(1,Math.floor(capacity||0))&&capacity>0&&t<=q.time):-1,own=slot>=0?station.unit:-1;
  const cell=fieldAt(c,q.time).cells.get(tile);
  const dps=(terrainCell(rt,tile)?.damage||0)+rr.reduce((n,r,i)=>{
   if(mobile[i])return n;const engaged=r.fortress&&slots[i].some(end=>end>q.time),active=phaseAt(r,q.time,q.spawnTime),off=canAttackCell(r,rt,tile,{own:own===i,blocked:own>=0,engaged}),on=canAttackCell(r,rt,tile,{skill:true,own:own===i,blocked:own>=0,engaged});
   return n+((off?r.offDps*(1-active):0)+(on?r.onDps*active:0))*(survival[i]??1)*coldDamageFactor(p,i,cell?.cold?.coldFraction||0)+(own===i?r.reflectDps||0:0);
  },0);
  const residence=cell?.extra||0;let dwell=terrainDwell(rt,tile)+residence;
  if(station){station.arrivals++;
   if(slot>=0){
    const bound=Math.min(horizon-q.time,Math.max(.1,life[own]??rr[own].stats.maxHp/Math.max(1,rr[own].incoming))),killTime=dps>0?q.hp/dps:Infinity,hold=Math.min(bound,killTime);
    slots[own][slot]=q.time+hold;station.blocked++;station.holdSeconds+=hold;station.damageWhileHeld+=Math.min(q.hp,dps*hold);
    station.claims.push({enemy:q.id,unit:own,slot,start:q.time,end:q.time+hold});
    dwell+=hold;if(killTime<=bound)station.cleared++;
    if(killTime>bound&&q.time+bound>=horizon-.1)station.timeoutHeld++;
    if(killTime>30)station.unsupportedSeconds+=hold;
   }
  }
  if(onVisit)onVisit({route:rt,cell:tile,own,start:q.time,end:Math.min(horizon,q.time+Math.min(dwell,dps>0?q.hp/dps:Infinity))});
  q.hp-=dps*dwell;q.time+=dwell;q.index++;
  if(q.hp>0&&q.time>=horizon&&own<0&&residence>0)report.controlHeld++;
  else queue.push(q);
 }
 return reports.map(r=>({...r,stations:r.stations.map(s=>({...s,share:s.arrivals?s.blocked/s.arrivals:0}))}));
}
