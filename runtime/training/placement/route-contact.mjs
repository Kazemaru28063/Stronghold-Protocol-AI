// Contact geometry uses the native smoothed route, not a Bresenham tile-centre
// approximation. A diagonal can touch a ground operator on an adjacent tile.
import {nativeProfileBattle} from './boss-preview.mjs';
import {BLOCK_RADIUS_SQ} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
import {environmentOf} from './terrain-guidance.mjs';
import {nativeEnemyContract} from './enemy-contract.mjs';
import {nativeSpawnKey} from './review-web/native-lanes.mjs';
const xy=k=>k.split(',').map(Number),sig=rt=>JSON.stringify([rt.motion,rt.start,rt.checkpoints||[],rt.end]);
export function nativeRouteGeometry(e){
 const b=nativeProfileBattle(e);b._spawnStageDevices();
 const boss=e.scenario?.kind==='boss'||e.scenario?.kind==='hidden',right=e.scenario?.bossSide==='R',map=p=>boss?[p[0]+7,right?20-p[1]:p[1]]:p;
 const paths=new Map();
 for(const rt of b.opts.routes){
  const points=[rt.start,...rt.checkpoints||[],rt.end],polyline=[];
  for(let i=1;i<points.length;i++){
   const a=points[i-1],z=points[i],part=rt.motion==='FLY'?[a,z]:b.grid.waypoints(...a,...z);
   if(!part)continue;for(const p of part)if(!polyline.length||p.join(',')!==polyline.at(-1).join(','))polyline.push(p);
  }
  paths.set(sig({...rt,start:map(rt.start),end:map(rt.end),checkpoints:(rt.checkpoints||[]).map(map)}),polyline.map(map));
 }
 const meleeLanding=e.scenario?.midCoverDemand?.route==='kazimierz'?new Set():null;
 if(meleeLanding)for(let r=b.rect.r0;r<=b.rect.r1;r++)for(let c=b.rect.c0;c<=b.rect.c1;c++){
  if(b.grid.canStand(r,c,{ranged:false}))meleeLanding.add(map([r,c]).join(','));
 }
 const blockable=[];for(let r=b.rect.r0;r<=b.rect.r1;r++)for(let c=b.rect.c0;c<=b.rect.c1;c++)if(b.grid.tile(r,c).height==='LOW'&&b.grid.tile(r,c).pass==='ALL'&&!b.grid.isBlocked(r,c))blockable.push(map([r,c]).join(','));
 // Motion along a path and target class differ: a hovering enemy walks the
 // ground path but is an air target until its native kit actually grounds it.
 const enemyMotions={},enemyStats={};
 const pending=[...b.opts.spawns||[]];
 for(const sp of pending){
  const statKey=nativeSpawnKey(sp.enemyKey,sp.mods);if(enemyStats[statKey])continue;
  const u=b.spawnEnemy(sp.enemyKey,{...sp,countInTotal:false,inTotal:false});
  if(u){enemyStats[statKey]=Object.fromEntries(['maxHp','atk','def','res','aspd','bat','moveSpeed','rangeRadius','massLevel'].map(k=>[k,u.s[k]??u.base[k]]).filter(([,v])=>Number.isFinite(v)));
   enemyMotions[sp.enemyKey]??={air:u.isFlying,motion:u.motion,hovering:!!u.s.flags.float,unblockable:!!u.s.flags.unblockable,blockWeight:u.blockWeight??1,immune:[...new Set([...u.def?.immune||[],...u.mem.ab?.immune||[]])],statusResistance:b.resistOf(u),hitCount:!!(u.s.flags.hitCount||u.s.flags.hitCountArts),immuneDrown:!!u.mem.immuneDrown,nativeKit:nativeEnemyContract(u)};
   for(const enemyKey of u.def.raw?.summons||[])if(!enemyMotions[enemyKey])pending.push({...sp,enemyKey});
  }
 }
 if(b.errorCount)throw Error('Native enemy target-class extraction failed');
 const tiles=[];for(let r=b.rect.r0;r<=b.rect.r1;r++)for(let c=b.rect.c0;c<=b.rect.c1;c++){const terrain=b.grid.tile(r,c).terrain;if(terrain)tiles.push({key:map([r,c]).join(','),terrain});}
 return {paths,...(meleeLanding?{meleeLanding}:{}),blockable:new Set(blockable),enemyMotions,enemyStats,environment:environmentOf(b.stage,tiles)};
}
export function routePolyline(geometry,rt){return geometry.paths.get(sig(rt));}

export {continuousRouteCells} from './review-web/contact-cells.mjs';
export function firstGroundContact(polyline,key,radius2=BLOCK_RADIUS_SQ.ground){
 const center=xy(key);let traveled=0;
 for(let i=1;i<polyline.length;i++){
  const a=polyline[i-1],z=polyline[i],d=[z[0]-a[0],z[1]-a[1]],v=[a[0]-center[0],a[1]-center[1]],length2=d[0]**2+d[1]**2,len=Math.sqrt(length2);
  const c=v[0]**2+v[1]**2-radius2;if(c<0)return {point:a,cell:a.map(Math.round).join(','),distance:traveled};
  const bb=2*(v[0]*d[0]+v[1]*d[1]),disc=bb*bb-4*length2*c;
  if(length2>0&&disc>0){const t=(-bb-Math.sqrt(disc))/(2*length2);if(t>=0&&t<1){const point=a.map((x,k)=>x+d[k]*Math.min(1,t+1e-6));return {point,cell:point.map(Math.round).join(','),distance:traveled+len*t};}}
  traveled+=len;
 }
 return null;
}
