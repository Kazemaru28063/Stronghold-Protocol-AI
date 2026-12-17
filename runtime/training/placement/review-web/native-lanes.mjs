// Shared by the planner and its flat-map display. No guessed equal gate split.
import {continuousRouteCells} from './contact-cells.mjs';
const num=(n,d=0)=>Number.isFinite(n)?n:d;
export const nativeSpawnKey=(enemyKey,mods={})=>JSON.stringify([enemyKey,...['hpMul','atkMul','defMul','resMul','speedMul','supplyHpMul'].map(k=>mods[k]??1)]);
export function nativeLanes(wave,enemies,overrides={},motionFacts={},nativeStats={}){
 const lanes=new Map();
 for(const sp of wave.spawns||[]){
  const rt=wave.routes?.[sp.routeIndex];if(!rt?.start||!rt.end)continue;
  const enemy=enemies[sp.enemyKey],st={...enemy?.stats,...(wave.overrides||overrides)?.[sp.enemyKey]?.stats},hovering=motionFacts[sp.enemyKey]?.hovering??enemy?.abilities?.some(a=>(a.textRaw||a.text||'').includes('近地悬浮')),fly=motionFacts[sp.enemyKey]?.air??(rt.motion==='FLY'||enemy?.isFlyEnemy||st.motion==='FLY'||hovering);
  const key=rt.start.join(',')+':'+!!fly+':'+rt.motion+':'+JSON.stringify(rt.checkpoints||[]),a=lanes.get(key)||{id:key,start:rt.start,end:rt.end,fly:!!fly,motion:rt.motion,sourceRoute:rt,n:0,hpTotal:0,attackTotal:0,firstSpawn:Infinity,lastSpawn:0,arrivals:[],enemies:[],routeIndices:[],rangedCount:0,range:0};
  const spawnKey=nativeSpawnKey(sp.enemyKey,sp.mods),actual=nativeStats[spawnKey];
  // supplyHpMul is not an ordinary enemy's HP multiplier. Native spawn kits
  // apply it to special hit-count bodies; use their prepared stats when present.
  const n=num(sp.count,1),hp=actual?.maxHp??num(st.maxHp,1000)*num(sp.mods?.hpMul,1)*(motionFacts[sp.enemyKey]?.hitCount?num(sp.mods?.supplyHpMul,1):1),atk=actual?.atk??num(st.atk)*num(sp.mods?.atkMul,1),ranged=['RANGED','ALL'].includes(enemy?.applyWay);
  a.n+=n;a.hpTotal+=n*hp;a.attackTotal+=n*atk;a.rangedCount+=ranged?n:0;a.range=Math.max(a.range,ranged?num(st.rangeRadius,2):0);a.firstSpawn=Math.min(a.firstSpawn,num(sp.time));a.lastSpawn=Math.max(a.lastSpawn,num(sp.time)+(n-1)*num(sp.interval));
  if(!a.routeIndices.includes(sp.routeIndex))a.routeIndices.push(sp.routeIndex);
  for(let k=0;k<n;k++)a.arrivals.push(num(sp.time)+k*num(sp.interval));
  a.enemies.push({key:sp.enemyKey,spawnKey,n,hp,atk,stats:{...st,...actual,atk},ranged,initialAir:!!fly,hovering:!!hovering,unblockable:motionFacts[sp.enemyKey]?.unblockable||false,blockWeight:motionFacts[sp.enemyKey]?.blockWeight??1,immune:motionFacts[sp.enemyKey]?.immune||[],statusResistance:motionFacts[sp.enemyKey]?.statusResistance||0,mods:sp.mods||{},bounty:sp.bounty||null,bountyId:sp.mods?.bountyId||null,tag:sp.tag||null,firstSpawn:num(sp.time),nativeKit:motionFacts[sp.enemyKey]?.nativeKit||null});lanes.set(key,a);
 }
 const all=[...lanes.values()],total=all.reduce((n,a)=>n+a.n,0);
 return all.map(a=>({...a,hp:a.hpTotal/Math.max(1,a.n),ranged:a.rangedCount/Math.max(1,a.n),share:a.n/Math.max(1,total),peak6:Math.max(0,...a.arrivals.map(t=>a.arrivals.filter(v=>v>=t&&v<t+6).length))}));
}
export function traceNativeRoute(points){const out=[];for(let i=0;i+1<points.length;i++){const [r,c]=points[i],[rr,cc]=points[i+1],n=Math.max(1,Math.abs(rr-r),Math.abs(cc-c));for(let k=0;k<=n;k++){const q=[Math.round(r+(rr-r)*k/n),Math.round(c+(cc-c)*k/n)];if(out.at(-1)?.join(',')!==q.join(','))out.push(q);}}return out;}
export function attachNativeLanes(model,wave,enemies,stage,geometry=null){
 const lanes=nativeLanes(wave,enemies,{},geometry?.enemyMotions,geometry?.enemyStats),routes=[];
 for(const lane of lanes){const rt=lane.sourceRoute,key=rt.start.join(',')+'->'+rt.end.join(','),polyline=geometry?.paths.get(JSON.stringify([rt.motion,rt.start,rt.checkpoints||[],rt.end]));
  const exact=polyline&&continuousRouteCells(polyline),path=exact?exact.tiles.map(k=>k.split(',').map(Number)):rt.motion==='FLY'?traceNativeRoute([rt.start,...(rt.checkpoints||[]),rt.end]):(stage?.groundPathsWithDevices||stage?.groundPaths)?.[key];
  const matches=model.routes.filter(r=>r.fly===lane.fly&&r.tiles[0]===lane.start.join(','));if(!path&&!matches.length)continue;
  const own=path?.filter(([r,c])=>r>=9&&r<=12&&c>=2&&c<=10).map(p=>p.join(','));if(own?.length>1&&own.at(-1)===rt.end.join(','))own.pop();
  const tileTime=Math.max(.4,Math.min(6,1/Math.max(.05,lane.enemies.reduce((n,e)=>n+e.n*(e.stats.moveSpeed||1)*(geometry?.enemyStats?.[e.spawnKey]?1:e.mods.speedMul||1),0)/Math.max(1,lane.n)*.5)));
  routes.push({...matches[0],...lane,tiles:own||matches[0].tiles,tileTime,...(polyline?{polyline,blockable:geometry.blockable}:{} )});}
 const ground=new Map(),index=new Map();routes.forEach((r,i)=>r.tiles.forEach((key,k)=>{if(!index.has(key))index.set(key,[]);index.get(key).push([i,k]);if(!r.fly){const x=ground.get(key)||{flow:0,prog:0};x.flow+=r.n;x.prog=Math.max(x.prog,k/Math.max(1,r.tiles.length-1));ground.set(key,x);}}));
 return {...model,...(geometry?.meleeLanding?{meleeLanding:geometry.meleeLanding}:{}),routes,ground,index,flyTotal:routes.filter(r=>r.fly).reduce((n,r)=>n+r.n,0),lanePressure:lanes,nativePressureVersion:geometry?'native-continuous-contact-v2':'native-lanes-v1'};
}
export function routeIncoming(route,profile,fallback,tile=null){
 if(!route.enemies?.length)return fallback;
 return route.enemies.reduce((n,e)=>{const env=tile?route.environment?.enemies.find(x=>x.key===e.key)?.cells.find(c=>c.key===tile):null,s=profile.stats,atk=e.atk*(env?.atkMul??1),damage=e.stats.dmgType==='true'?atk:e.stats.dmgType==='arts'?atk*Math.max(.05,1-(s.res||0)/100)*(s.artsTakenMul??1):Math.max(atk*.05,atk-(s.def||0))*(s.physTakenMul??1);return n+e.n*damage*(s.dmgTakenMul??1)/Math.max(.15,(e.stats.bat||2)*100/Math.max(10,(e.stats.aspd||100)+(env?.aspd||0)));},0)/Math.max(1,route.n);
}
