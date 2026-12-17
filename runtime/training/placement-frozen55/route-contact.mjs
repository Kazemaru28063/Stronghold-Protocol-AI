// Contact geometry uses the native smoothed route, not a Bresenham tile-centre
// approximation. A diagonal can touch a ground operator on an adjacent tile.
import {nativeProfileBattle} from './boss-preview.mjs';
import {BLOCK_RADIUS_SQ} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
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
 const blockable=[];for(let r=b.rect.r0;r<=b.rect.r1;r++)for(let c=b.rect.c0;c<=b.rect.c1;c++)if(b.grid.tile(r,c).height==='LOW'&&b.grid.tile(r,c).pass==='ALL'&&!b.grid.isBlocked(r,c))blockable.push(map([r,c]).join(','));
 return {paths,blockable:new Set(blockable)};
}
export function routePolyline(geometry,rt){return geometry.paths.get(sig(rt));}

export {continuousRouteCells} from './review-web/contact-cells.mjs';
export function firstGroundContact(polyline,key){
 const center=xy(key),radius2=BLOCK_RADIUS_SQ.ground;let traveled=0;
 for(let i=1;i<polyline.length;i++){
  const a=polyline[i-1],z=polyline[i],d=[z[0]-a[0],z[1]-a[1]],v=[a[0]-center[0],a[1]-center[1]],length2=d[0]**2+d[1]**2,len=Math.sqrt(length2);
  const c=v[0]**2+v[1]**2-radius2;if(c<0)return {point:a,cell:a.map(Math.round).join(','),distance:traveled};
  const bb=2*(v[0]*d[0]+v[1]*d[1]),disc=bb*bb-4*length2*c;
  if(length2>0&&disc>0){const t=(-bb-Math.sqrt(disc))/(2*length2);if(t>=0&&t<1){const point=a.map((x,k)=>x+d[k]*Math.min(1,t+1e-6));return {point,cell:point.map(Math.round).join(','),distance:traveled+len*t};}}
  traveled+=len;
 }
 return null;
}
