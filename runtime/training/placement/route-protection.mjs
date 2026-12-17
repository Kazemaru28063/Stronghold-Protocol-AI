// Ordered map paths, not gate-to-goal lines or distances to the blue gate.
// A proposal prior only: no outcome, rollout seed or future RNG is read here.
import {data} from './environment.mjs';
import {stopSites} from './combat-geometry.mjs';
import {GEO} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
import {routeIncoming} from './review-web/native-lanes.mjs';
import {terrainDwell,terrainCell} from './terrain-guidance.mjs';
import {supportAt,hasTimedSupport} from './vital-support.mjs';
import {ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const coordinates=new Map();
const xy=k=>{if(!coordinates.has(k))coordinates.set(k,Object.freeze(k.split(',').map(Number)));return coordinates.get(k);};
const dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};

export function fixedProtectionRoutes(p){
 const rect=GEO.FIELD,inside=([r,c])=>r>=rect.r0&&r<=rect.r1&&c>=rect.c0&&c<=rect.c1;
 const paths=data.stages[p.s.stageId]?.groundPathsWithDevices||data.stages[p.s.stageId]?.groundPaths||{};
 const modeled=p.model.routes.filter(r=>!r.fly),out=[];
 // Active native paths already include continuous diagonal cell crossings and
 // contact geometry. Do not replace them with the older baked centre tiles.
 if(modeled.some(r=>r.polyline)){
  out.push(...modeled.map((r,i)=>({...r,id:r.start.join(',')+'->'+r.end.join(',')+':'+i,previewUsed:true})));
  for(const [id,points] of Object.entries(paths))if(points.length&&inside(points[0])&&inside(points.at(-1))&&!modeled.some(r=>r.start.join(',')===points[0].join(',')))out.push({id,tiles:points.slice(0,-1).map(x=>x.join(',')),n:0,previewUsed:false,fly:false,tileTime:2,hp:3000});
  return out;
 }
 for(const [id,points] of Object.entries(paths)){
  if(!points.length||!inside(points[0])||!inside(points.at(-1)))continue;
  const tiles=points.slice(0,-1).map(x=>x.join(',')),m=modeled.filter(r=>r.tiles[0]===tiles[0]);
  const n=m.reduce((a,r)=>a+r.n,0),mean=k=>(m.length?m:modeled).reduce((a,r)=>a+r[k],0)/Math.max(1,(m.length?m:modeled).length);
  out.push({id,tiles,n,enemies:m.flatMap(r=>r.enemies||[]),ranged:n?m.reduce((v,r)=>v+(r.ranged||0)*r.n,0)/n:0,range:Math.max(0,...m.map(r=>r.range||0)),firstSpawn:m.length?Math.min(...m.map(r=>r.firstSpawn??0)):null,previewUsed:n>0,fly:false,tileTime:mean('tileTime')||2,hp:n?m.reduce((v,r)=>v+r.hp*r.n,0)/n:3000});
 }
 if(!out.length)for(const r of p.model.routes)if(!out.some(x=>x.tiles.join('|')===r.tiles.join('|')))out.push({...r,id:r.tiles[0]+'->'+r.tiles.at(-1),previewUsed:true});
 return out;
}

// Exported pure checker permits hand-constructed bent/two-entry map tests.
export function checkRouteProtection({routes,layout,profiles,healing,mobile,critical,enemy,firstSpawn=0,intentionalKnockout=[],cohesion=false,reveal=[],doctrine=false,supportPlan=null,healingPlan=null}){
 const n=profiles.length,risks=Array(n).fill(0),reports=[];
 const power=profiles.map((r,i)=>mobile[i]?0:r.dps),peak=Math.max(1,...power);
 const importance=profiles.map((r,i)=>mobile[i]?0:Math.min(3,power[i]/peak*1.8+r.control*1.2+Math.min(1,(r.healer+r.regen)/300)+critical[i])*(intentionalKnockout[i]?.15:1));
 const aggro=(i,j)=>((profiles[j].stats.taunt||0)-(profiles[i].stats.taunt||0))||xy(layout[j].key)[1]-xy(layout[i].key)[1]||xy(layout[i].key)[0]-xy(layout[j].key)[0];
 for(const route of routes){
  const {tiles,tileTime}=route,localEnemy={...enemy,ranged:route.ranged??enemy.ranged,range:route.range??enemy.range};
  if(route.previewUsed===false&&!(route.n>0)){reports.push({id:route.id,tiles,n:0,previewUsed:false,zone:null,zoneIndex:-1,prefix:[],danger:[],reach:tiles.map(()=>0)});continue;}
  const stops=cohesion?stopSites(route,layout,profiles,mobile):new Map();
  const fire=tiles.map(tile=>profiles.reduce((v,r,i)=>{const own=cohesion?stops.get(tile)?.unit===i:layout[i].key===tile&&r.block>0;
   return v+(mobile[i]?0:((r.initial.has(tile)||own)&&(!doctrine||!route.fly||r.baseAir)?r.offDps*(1-r.uptime):0)+((r.active.has(tile)||own)&&(!doctrine||!route.fly||r.skillAir)?r.onDps*r.uptime:0)+(own&&r.counterHit?r.counterHit/Math.max(r.counterInterval,enemy.interval||2)*r.uptime:0));},0));
  if(cohesion&&enemy.stealth)fire.forEach((v,k)=>{const disclosed=reveal.some(s=>s?.has(tiles[k]))?1:Math.min(1,(stops.get(tiles[k])?.capacity||0)/Math.max(1,route.n||3));fire[k]=v*(1-enemy.stealth*(1-disclosed));});
  const onRoad=layout.map(pos=>route.fly?-1:tiles.indexOf(pos.key));
  const holders=tiles.map((tile,k)=>cohesion?(stops.has(tile)?[stops.get(tile).unit]:[]):profiles.map((r,i)=>({i,r})).filter(({i,r})=>!mobile[i]&&onRoad[i]===k&&r.block>0).map(({i})=>i));
  const zonePower=fire.map((v,k)=>v*(1+(holders[k].length?.8:0)));
  const maxFire=Math.max(1,...zonePower);
  const zoneIndex=zonePower.findIndex(v=>v>=maxFire*.55&&v>1);
  const threats=Array.from({length:n},()=>[]);
  // Cumulative filtering before each tile; an upstream blocker helps only in
  // proportion to its expected survival. This never declares a road impassable.
  let remaining=1;const reach=[];
  for(let k=0;k<tiles.length;k++){
   const tile=tiles[k];reach.push(remaining);
   const melee=holders[k];
   const ranged=localEnemy.ranged>0?profiles.map((_,i)=>i).filter(i=>!mobile[i]&&(!doctrine||!profiles[i].stats.flags?.stealth&&!profiles[i].stats.flags?.camou||melee.includes(i))&&dist(tile,layout[i].key)<=localEnemy.range+ALLY_COLLIDER_RADIUS).sort(aggro):[];
   for(const i of melee)threats[i].push({k,kind:'接触阻挡',share:1-localEnemy.ranged,reach:remaining});
   // A blocker takes priority if in range; otherwise actual starting aggro order.
   const first=melee.find(i=>ranged.includes(i))??ranged[0];
   if(first!==undefined){
    threats[first].push({k,kind:'远程索敌',share:localEnemy.ranged,reach:remaining});
    const tank=profiles[first],durable=tank.stats.maxHp/Math.max(1,tank.incoming-healing[first]);
    const second=ranged.find(i=>i!==first);
    if(second!==undefined&&durable<6)threats[second].push({k,kind:'承伤者倒下后的远程风险',share:localEnemy.ranged*.5,reach:remaining});
   }
   let hold=0;
   for(const i of melee){const r=profiles[i];hold=Math.max(hold,Math.min(6,r.stats.maxHp/Math.max(1,r.incoming*2-healing[i])));}
   remaining*=Math.exp(-(fire[k]+(terrainCell(route,tile)?.damage||0))*(terrainDwell(route,tile)+hold)/Math.max(1,route.hp*1.8));
  }
  const danger=[];
  for(let i=0;i<n;i++){
   if(mobile[i]||importance[i]<.12||!threats[i].length)continue;
   const r=profiles[i],t=threats[i][0],arrival=(route.firstSpawn??firstSpawn)+t.k*tileTime;
   const firstFire=tiles.findIndex(tile=>r.initial.has(tile)&&r.offDps>1||r.active.has(tile)&&r.onDps>1);
   const lead=firstFire<0?0:Math.max(0,(t.k-firstFire)*tileTime);
   const before=zoneIndex<0||t.k<=zoneIndex;
   // Attack-recovery skills need contact first. Time-recovery skills can charge
   // during approach. Both must survive until their useful window, not just cast.
   const readyWait=r.attackRecovery?Math.max(0,r.firstReady-lead):Math.max(0,r.firstReady-arrival);
   const skillReliance=r.onDps>r.offDps*1.5;
   const horizon=Math.max(5,before&&zoneIndex>=0?(zoneIndex-t.k)*tileTime+4:4,skillReliance?Math.min(20,readyWait+4):4);
   const incoming=routeIncoming(route,r,r.incoming,tiles[t.k])*Math.max(.2,t.share)*Math.min(2.5,1+(route.n||3)/12)+(r.terrainDamage||0);
   const vital=hasTimedSupport(supportPlan,healingPlan)?supportAt(profiles,supportPlan,healingPlan,i,arrival):null;
   const hps=(vital?vital.heal+vital.regen:healing[i])+(lead>0?r.selfHps:0);
   const loss=Math.max(0,incoming-hps)*horizon/Math.max(1,vital?.maxHp??r.stats.maxHp);
   const unsafe=clamp((loss-.35)/1.4)*t.reach;
   const severity=unsafe*(before?1.4:.55)*(1+Math.min(1,readyWait/10));
   risks[i]=Math.max(risks[i],severity); // one dangerous entrance cannot be averaged away
   if(severity>.12)danger.push({unit:i,name:r.name,key:layout[i].key,threatTile:tiles[t.k],index:t.k,kind:t.kind,beforeZone:before,
    zone:zoneIndex<0?null:tiles[zoneIndex],firstFire:firstFire<0?null:tiles[firstFire],leadSeconds:lead,skillWait:readyWait,
    healing:healing[i],reach:t.reach,risk:severity,importance:importance[i]});
  }
  reports.push({id:route.id,tiles,n:route.n,firstSpawn:route.firstSpawn,previewUsed:route.previewUsed,zone:zoneIndex<0?null:tiles[zoneIndex],zoneIndex,
   prefix:zoneIndex<0?tiles:tiles.slice(0,zoneIndex+1),danger,reach});
 }
 const penalty=risks.reduce((v,r,i)=>v+r*importance[i],0);
 return {penalty,risks,importance,routes:reports,mobile:profiles.flatMap((r,i)=>mobile[i]?[{unit:i,name:r.name}]:[]),intentionalKnockout:profiles.flatMap((r,i)=>intentionalKnockout[i]?[r.name]:[]),
  limitation:'路径与开场索敌指导；非精确战斗预测。移动、复活、特殊索敌、召唤物保护和多波时间重合由原游戏演算决定。'};
}

export function protectionProblem(p,fp,{cohesion=false,doctrine=false}={}){
 const routes=doctrine&&p.model.routes.every(r=>r.fly)?p.model.routes.map((r,i)=>({...r,id:'air-'+i,previewUsed:true})):fixedProtectionRoutes(p),mobile=p.bonds.map(b=>p.active.includes('raidShip')&&b.includes('raidShip'));
 const firstSpawn=Math.min(...p.s.wave.spawns.map(s=>s.time||0));
 const range=Math.max(0,...p.s.wave.spawns.map(s=>['RANGED','ALL'].includes(data.enemies[s.enemyKey]?.applyWay)?data.enemies[s.enemyKey]?.stats?.rangeRadius||2:0));
 const critical=p.gs.map(gs=>gs.some(g=>g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND')?.35:0);
 const intentionalKnockout=p.gs.map(gs=>gs.some(g=>/selfdead/.test(g.effectKey)&&String(g.bbStr?.bond_id||'').split(',').some(id=>p.active.includes(id))));
 return {mobile,routes,check:(layout,profiles,healing,{reveal=[],stealth=0,supportPlan=null,healing:healingPlan=null}={})=>checkRouteProtection({routes,layout,profiles,healing,mobile,critical,intentionalKnockout,firstSpawn,cohesion,reveal,doctrine,supportPlan,healingPlan,enemy:{...fp.enemy,range,stealth}})};
}
