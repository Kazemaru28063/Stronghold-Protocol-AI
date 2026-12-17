// Public terrain guidance. Native devices/damage remain the combat authority.
// State is positional and route ordered; infection alone survives leaving a tile.
const num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const aspd=v=>Math.abs(v)<1?v*100:v;
const delta={UP:[1,0],DOWN:[-1,0],LEFT:[0,-1],RIGHT:[0,1]};
export function environmentOf(stage,tiles){
 const sp=stage.special||{},dev=role=>(stage.devices||[]).find(d=>d.role===role)?.raw?.skill?.bb||{};
 const m=sp.mire||{},md=dev('mireController'),d=sp.deepsea?.bb||dev('tideController'),i=sp.infection?.bb||{};
 return {version:60,tiles,mire:{interval:num(m.intervalSec,1)||1,aspd:aspd(num(m.aspdPerStack??md.attack_speed,-.05)),move:num(m.moveMulPerStack??md.move_speed,-.05),max:num(m.maxStacks??md.max_stack_cnt,10),heavy:num(m.heavyWeight??md.value,3)},
  deepsea:{damage:num(d['sea_drown[enemy].damage'],40),aspd:aspd(num(d['sea_drown[enemy].attack_speed'],-.6)),move:num(d['sea_drown[enemy].move_speed'],.6)},
  infection:{damage:num(i.damage,70),atk:num(i.atk,.2),aspd:aspd(num(i.attack_speed,20)),duration:num(i.duration,300)||300}};
}
export function mireStacks(m,time,heavy=false){return Math.min(m.max,(1+Math.floor(Math.max(0,time)/m.interval))*(heavy?2:1));}
export function meanMireStacks(m,horizon){
 let area=0;for(let k=0;k<m.max;k++){const dt=Math.max(0,Math.min(horizon,(k+1)*m.interval)-k*m.interval);area+=dt*(k+1);}
 area+=Math.max(0,horizon-m.max*m.interval)*m.max;return area/Math.max(.001,horizon);
}
export function allyTerrain(env,key,{horizon=90,air=false,retainedInfection=false}={}){
 const terrain=env?.tiles.find(t=>t.key===key)?.terrain,mods={},flags={};let damage=0;
 if(terrain==='infection'&&(!air||retainedInfection)){mods.atkPct=env.infection.atk;mods.aspd=env.infection.aspd;damage=env.infection.damage;}
 if(!air&&terrain==='mire')mods.aspd=env.mire.aspd*meanMireStacks(env.mire,horizon);
 if(!air&&terrain==='smog')flags.stealth=true;
 return {terrain:terrain||null,mods,flags,damage,airIgnored:air&&!retainedInfection,approximation:terrain==='mire'?'mean-stationary-ramp':null};
}
export function attachTerrain(model,geometry){
 const env=geometry.environment;if(!env)return model;
 const tileMap=new Map(env.tiles.map(t=>[t.key,t.terrain]));
 const routes=model.routes.map(rt=>{
  const enemies=rt.enemies.map(e=>{
   const cells=[];let last=null,mireTime=0,infectedUntil=-Infinity,elapsed=0;
   for(let k=0;k<rt.tiles.length;k++){
    const key=rt.tiles[k],terrain=rt.fly?null:tileMap.get(key),water=terrain==='deepsea'&&!geometry.enemyMotions[e.key]?.immuneDrown;
    if(terrain!==last)mireTime=0;
    const heavy=(e.stats.massLevel||0)>=env.mire.heavy;
    if(terrain==='infection')infectedUntil=elapsed+env.infection.duration;
    const infection=infectedUntil>elapsed,stack=terrain==='mire'?mireStacks(env.mire,mireTime,heavy):0;
    let movement=water?env.deepsea.move:stack?Math.max(.05,1+env.mire.move*stack):1;
    const wind=model.airflow?.get(key),prev=rt.tiles[Math.max(0,k-1)].split(',').map(Number),next=rt.tiles[Math.min(rt.tiles.length-1,k+1)].split(',').map(Number),v=next.map((x,j)=>x-prev[j]),dir=delta[wind?.dir],dot=dir?(v[0]*dir[0]+v[1]*dir[1])/Math.max(.001,Math.hypot(...v)):0;
    if(wind&&Math.abs(dot)>.7)movement*=1+num(wind.bb[`blower_s_enemy[${dot>0?'equal':'opposite'}].move_speed`]);
    const seconds=rt.tileTime/Math.max(.05,movement),native=geometry.enemyMotions[e.key],hitCount=!!native?.hitCount;
    const aspdDelta=(water?env.deepsea.aspd:stack?env.mire.aspd*stack:0)+(infection?env.infection.aspd:0),dotDps=(water?env.deepsea.damage:0)+(infection?env.infection.damage:0);
    cells.push({key,terrain:terrain||null,atkMul:infection?1+env.infection.atk:1,aspd:aspdDelta,seconds,moveMul:movement,damage:hitCount?(dotDps>0?1:0):dotDps,hitCount,mireStacks:stack,arrival:elapsed,infection});
    elapsed+=seconds;if(terrain==='mire')mireTime+=seconds;last=terrain;
   }
   return {key:e.key,n:e.n,cells};
  });
  const cells=rt.tiles.map(key=>{const states=enemies.map(e=>({n:e.n,state:e.cells.find(c=>c.key===key)})),mean=f=>states.reduce((n,x)=>n+x.n*f(x.state),0)/Math.max(1,rt.n);return {key,seconds:mean(c=>c.seconds),damage:mean(c=>c.damage),atkMul:mean(c=>c.atkMul),aspd:mean(c=>c.aspd),moveMul:mean(c=>c.moveMul),infection:states.some(x=>x.state.infection)};});
  return {...rt,environment:{cells,enemies}};
 });
 return {...model,environment:env,routes};
}
export function enemyTerrain(route,enemyKey,key){return route.environment?.enemies.find(e=>e.key===enemyKey)?.cells.find(c=>c.key===key);}
export function terrainCell(route,key){return route.environment?.cells.find(c=>c.key===key);}
export function terrainDwell(route,key){return terrainCell(route,key)?.seconds??route.tileTime;}
export function enemyTerrainDamage(route,key,seconds){return (terrainCell(route,key)?.damage||0)*seconds;}
