// Bombd locks a target tile and splashes its eight neighbours. This is a coarse
// exposure prior; the original engine owns targeting, launch, landing and stealth.
export function concealedDuringAirMix(p,layout,profiles,i){
 const r=profiles[i],concealed=r.stats.flags?.stealth||r.stats.flags?.camou;
 if(!concealed)return false;
 const hasGround=p.s.wave.spawns.some(s=>p.s.wave.routes[s.routeIndex]?.motion!=='FLY');
 const mayBlock=hasGround&&Math.max(r.block||0,r.skillBlock||0)>0&&p.model.routes.some(rt=>!rt.fly&&rt.tiles.includes(layout[i].key));
 return !mayBlock;
}
export function bombExposure(p,layout,profiles){
 const waves=p.s.wave.spawns.filter(s=>/enemy_1040_bombd|enemy_1112_emppnt/.test(s.enemyKey));
 if(!waves.length)return {penalty:0,clusters:[]};
 const air=p.model.routes.filter(r=>r.fly),clusters=[],seen=new Set();
 const xy=k=>k.split(',').map(Number),dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
 const peak=Math.max(1,...profiles.map(r=>r.dps));let penalty=0;
 for(const route of air){
  const sources=waves.filter(s=>p.s.wave.routes[s.routeIndex]?.start.join(',')===route.tiles[0]);
  if(!sources.length)continue;
  const shell=sources.some(s=>/emppnt/.test(s.enemyKey));
  for(const tile of route.tiles){
   const candidates=profiles.flatMap((r,i)=>!concealedDuringAirMix(p,layout,profiles,i)&&dist(tile,layout[i].key)<=2.5?[i]:[]);
   if(!candidates.length)continue;
   candidates.sort((a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
   const target=candidates[0],at=xy(layout[target].key),victims=profiles.flatMap((r,i)=>{
    const z=xy(layout[i].key),hit=shell?Math.hypot(z[0]-at[0],z[1]-at[1])<=1.45:Math.max(Math.abs(z[0]-at[0]),Math.abs(z[1]-at[1]))<=1;
    return !(r.stats.flags?.stealth&&concealedDuringAirMix(p,layout,profiles,i))&&hit?[i]:[];
   });
   const sig=target+':'+victims.join(',');if(!seen.has(sig)){
    seen.add(sig);const value=victims.reduce((n,i)=>n+.25+profiles[i].dps/peak+Math.min(1,profiles[i].healer/300),0);
    penalty+=Math.max(0,value-1)*(shell?1.5:1);clusters.push({target,victims,tile,mechanism:shell?'delayed-shell':'single-bomb'});
   }
   // Bombers have one cast; shells continue firing while moving/retargeting.
   // Later dense clusters must remain visible even when an initial decoy is safe.
   if(!shell)break;
  }
 }
 return {penalty,clusters};
}
