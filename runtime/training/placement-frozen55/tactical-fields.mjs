// Public-wave geometry only. These are proposal priors, never reward changes.
import {pushTiles} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/battle/displacement.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const xy=k=>k.split(',').map(Number);
export function intentionalHolder(p,fp,i){
 return p.active.includes('indomShip')&&/^chess_char_(2_12|5_13)_/.test(fp.sources[i].id);
}
export function pureMedic(r){return r.offDps+r.onDps+r.counterHit===0&&r.healer>0&&r.healKind==='targeted';}

// A finite slow field accumulates a wave near its upstream edge. Do not award
// equal crowd/contact to every square in the skill's geometric range.
export function controlField(route,profiles,mobile=[]){
 const cells=route.tiles.map(key=>({key,extra:0,control:0,sources:[]})),segments=[];
 profiles.forEach((r,i)=>{
  if(mobile[i]||!r.slowField)return;
  const f=r.slowField;
  for(const [phase,grid,slow,weight] of [['off',r.initial,f.off,1-r.uptime],['on',f.persistent?r.baseReveal:r.active,f.on,r.uptime]]){
   if(!(slow>0&&weight>0))continue;
   let k=0;
   while(k<cells.length){if(!grid.has(cells[k].key)){k++;continue;}const start=k;while(k<cells.length&&grid.has(cells[k].key))k++;const end=k;
    // Bounded by the actual movement reduction and finite skill duration.
    const factor=1/Math.max(.1,1-slow)-1,span=end-start;
    const budget=Math.min(route.tileTime*span*factor,phase==='on'&&Number.isFinite(r.duration)?r.duration:route.tileTime*span*factor)*weight;
    const den=span*(span+1)/2;
    for(let j=start;j<end;j++){const extra=budget*(end-j)/den;cells[j].extra=Math.max(cells[j].extra,extra);cells[j].control=Math.max(cells[j].control,slow*weight);cells[j].sources.push(i);}
    segments.push({source:i,phase,start:cells[start].key,end:cells[end-1].key,slow,weight,extraSeconds:budget,persistent:!!f.persistent});
   }
  }
 });
 return {cells:new Map(cells.map(c=>[c.key,c])),segments};
}

export function holdQuality({p,fp,route,layout,profiles,stop,damage,supporting,remaining,survival}){
 const i=stop.unit,r=profiles[i],planned= intentionalHolder(p,fp,i),medic=pureMedic(r);
 const total=p.model.routes.reduce((n,r)=>n+r.n,0)||1,weight=Math.max(.25,route.n/total);
 const secondsToKill=route.hp/Math.max(1,damage),hasSupport=damage>=route.hp/15;
 // A pure medic is not a tank assignment. This also catches a revived food
 // medic; planned devour downtime does not erase its future accidental block.
 const isolated=!planned&&secondsToKill>15;
 const penalty=weight*((medic?5:0)+(isolated?Math.min(4,secondsToKill/15):0))*clamp(remaining/Math.max(1,stop.capacity),medic?.5:0,1);
 return {unit:i,name:r.name,key:layout[i].key,cell:stop.cell,route:route.tiles[0],pureMedic:medic,intentional:planned,damage,supporting,secondsToKill,hasSupport,penalty,reason:medic?'医疗占据地面路线':isolated?'停怪处无法及时处理敌人':'有效阻挡'};
}

export function controlReleaseRisk({p,profiles,layout,mobile=[]}){
 const sites=[],total=p.model.routes.reduce((n,r)=>n+r.n,0)||1;
 for(const rt of p.model.routes){
  const field=controlField(rt,profiles,mobile);
  for(const s of field.segments.filter(s=>s.phase==='on')){
   const entry=field.cells.get(s.start),raw=profiles.reduce((n,r,i)=>n+(!mobile[i]&&(r.initial.has(s.start)||r.active.has(s.start))?r.dps:0),0);
   const damage=raw*Math.max(rt.tileTime,entry.extra),unhandled=clamp(1-damage/Math.max(1,rt.hp));
   sites.push({...s,route:rt.tiles[0],key:s.start,coveredDps:raw,unhandled,penalty:unhandled*Math.min(3,rt.peak6||1)*rt.n/total});
  }
 }
 return {sites,penalty:sites.reduce((n,s)=>n+s.penalty,0)};
}

export function pushTowardExitRisk({p,fp,profiles,layout}){
 const sites=[],total=p.model.routes.reduce((n,r)=>n+r.n,0)||1;
 profiles.forEach((r,i)=>{
  if(r.skillId!=='skchr_mostma_3')return;
  const force=fp.sources[i].sk.bb['attack@force']??fp.sources[i].sk.bb.force??0,origin=xy(layout[i].key);
  for(const rt of p.model.routes.filter(r=>!r.fly))for(let k=0;k+1<rt.tiles.length;k++){
   const key=rt.tiles[k];if(!r.active.has(key))continue;const at=xy(key),next=xy(rt.tiles[k+1]),v=[at[0]-origin[0],at[1]-origin[1]],d=Math.hypot(...v);if(!d)continue;
   const along=(v[0]*(next[0]-at[0])+v[1]*(next[1]-at[1]))/d;if(along<=0)continue;
   const moved=(rt.enemies||[]).reduce((n,e)=>n+e.n*pushTiles(force-(e.stats.massLevel||0)),0)/Math.max(1,rt.n);
   if(moved>0)sites.push({source:i,key,route:rt.tiles[0],distance:moved,along,penalty:moved*along*r.uptime*rt.n/total});
  }
 });return {sites,penalty:sites.reduce((n,s)=>n+s.penalty,0)};
}
