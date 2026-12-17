// Placement ordering priors, never reward labels or hard survival constraints.
import {stopSites,canAttackCell} from './combat-geometry.mjs';
import {triggerContact} from './skill-opportunity.mjs';
const xy=q=>q.key.split(',').map(Number),dist=(a,b)=>Math.hypot(...xy(a).map((x,i)=>x-xy(b)[i]));
export function constructionTactics156(p,ep,initial){
 const profiles=p.recs.map((_,i)=>ep.fp.profile(i,initial[i],false)),cache=p.recs.map(()=>new Map());
 const sacrifice=i=>p.active.includes('indomShip')&&ep.fp.sources[i].def?.charId==='char_237_gravel';
 const total=p.model.routes.reduce((n,r)=>n+r.n,0)||1;
 const power=profiles.map(r=>Math.max(0,r.offDps*(1-r.uptime)+r.onDps*r.uptime)+250*(r.control||0));
 const peak=Math.max(1,...power);
 const need=profiles.map((r,i)=>sacrifice(i)?0:Math.min(2,power[i]/peak+(r.healPhases?.length ? .4 : 0)+.15));
 const terrain=new Map(p.model.environment?.tiles?.map(t=>[t.key,t.terrain])||[]);
 const rowNeeds=p.gs.flatMap((gs,unit)=>gs.filter(g=>g.bbStr?.conditionkey==='character_same_row').map(g=>({unit,count:g.bb.check_count||3,garrisonId:g.garrisonId})));
 function at(i,q){
  const key=q.key+':'+q.dir;if(cache[i].has(key))return cache[i].get(key);
  const r=ep.fp.profile(i,q,false),stops=[],exposure=[],triggerRoutes=[];
  let cover=0,threat=0,early=0;
  for(const rt of p.model.routes){
   const ss=stopSites(rt,[q],[r]);for(const [cell,v]of ss)stops.push({cell,route:rt,capacity:v.capacity});
   let covered=0,trigger=false,minD=Infinity;
   for(let k=0;k<rt.tiles.length;k++){
    const cell=rt.tiles[k],off=canAttackCell(r,rt,cell),on=canAttackCell(r,rt,cell,{skill:true});
    if(off||on)covered+=((off?r.offDps*(1-r.uptime):0)+(on?r.onDps*r.uptime:0))/Math.max(1,peak);
    if(triggerContact(r,0,{route:rt,cell,own:-1},[r]))trigger=true;
    const d=dist(q,{key:cell});minD=Math.min(minD,d);
   }
   const weight=rt.n/total;cover+=weight*covered/Math.max(1,rt.tiles.length);
   if(trigger)triggerRoutes.push(rt.id);
   const reach=rt.range||2,ranged=rt.ranged||0;
   threat+=weight*ranged*Math.max(0,1-minD/Math.max(.1,reach+1));
   const first=rt.tiles.findIndex(cell=>dist(q,{key:cell})<1.1);if(first>=0)early+=weight*(1-first/Math.max(1,rt.tiles.length-1));
   exposure.push({route:rt.id,trigger,weight});
  }
  const automatic=['SP_FULL','ALWAYS'].includes(r.triggerRule)||r.triggerHeal||r.triggerAllies;
  const needsEnemy=r.timing&&!automatic&&!r.attackRecovery&&!['NEVER','MANUAL'].includes(r.triggerRule);
  const triggerShare=automatic?1:exposure.filter(x=>x.trigger).reduce((n,x)=>n+x.weight,0);
  const safety=-threat*need[i]-(p.highCells?.has(q.key)?0:early*.65*need[i]);
  const unary=(needsEnemy?cover*(.2+.8*triggerShare):cover)+safety+(sacrifice(i)?early*.5:0);
  const result={r,stops,unary,coverage:cover,safety,triggerShare,threat,early,need:need[i],healer:r.healPhases?.some(h=>h.rate>0),terrain:terrain.get(q.key)};
  cache[i].set(key,result);return result;
 }
 function relation(a,ap,b,bp){
  const x=at(a,ap),y=at(b,bp);let support=0,fire=0,wrongHeal=0;
  const heal=(h,hp,t,tp)=>{let n=0;for(const ph of h.r.healPhases||[])if(ph.rate>0&&(ph.kind==='regen'||!t.r.noHeal)&&(ph.global||ph.grid.has(tp.key))){const v=Math.min(1,ph.rate/Math.max(1,t.r.stats.maxHp*.05))*(ph.weight??1);if(sacrifice(t===x?a:b)){wrongHeal+=v;continue;}n+=v*t.need;}return n;};
  support+=heal(x,ap,y,bp)+heal(y,bp,x,ap);
  for(const [holder,shooter,j]of [[x,y,b],[y,x,a]])for(const s of holder.stops){
   if(sacrifice(holder===x?a:b))continue;
   const covered=canAttackCell(shooter.r,s.route,s.cell)||canAttackCell(shooter.r,s.route,s.cell,{skill:true});
   if(covered)fire+=Math.min(1,power[j]/peak)*(s.route.n/total);
   // Control protects the arrival to the real blocking point, not merely a
   // random stretch of the route. This is still an ordering prior, not credit.
   const stop=s.route.tiles.indexOf(s.cell),approach=s.route.tiles.slice(Math.max(0,stop-3),stop+1);
   if(approach.length&&shooter.r.control>0)fire+=Math.min(1,shooter.r.control)*approach.filter(k=>shooter.r.initial.has(k)||shooter.r.active.has(k)).length/approach.length*(s.route.n/total);
  }
  return {support,fire,wrongHeal};
 }
 function placementPrior(i,q,layout,mode=0){
  const x=at(i,q);let score=x.unary;
  for(let j=0;j<layout.length;j++)if(layout[j]){const v=relation(i,q,j,layout[j]);score+=(mode===1?2:1)*v.support+(mode===2?2:1)*v.fire-3*v.wrongHeal;}
  for(const req of rowNeeds){const source=req.unit===i?q:layout[req.unit];if(!source)continue;const count=layout.filter(x=>x&&xy(x)[0]===xy(source)[0]).length+(layout[i]?0:xy(q)[0]===xy(source)[0]?1:0);if(count>=req.count)score+=.3;}
  return score;
 }
 const resource={merchants:ep.fp.sources.flatMap((s,i)=>s.def.subProfessionId==='merchant'||s.pr.merchantCost!=null||s.pr.merchantInterval!=null?[{unit:i,rate:(s.pr.merchantCost??Math.abs(s.def.trait?.bb?.cost??3))/(s.pr.merchantInterval??s.def.trait?.bb?.interval??3)}]:[]),repeatedDeathUnits:profiles.flatMap((_,i)=>sacrifice(i)?[i]:[]),trapOwners:ep.fp.sources.flatMap((s,i)=>/wang/.test(s.sk.id)?[i]:[])};
 resource.conflicts=resource.merchants.length&&(resource.repeatedDeathUnits.length||resource.trapOwners.length)?[{kind:'shared-deployment-resource',merchantUnits:resource.merchants.map(x=>x.unit),repeatedDeathUnits:resource.repeatedDeathUnits,trapOwners:resource.trapOwners,resolution:'fixed roster: expose conflict; cannot repair shop selection by moving units'}]:[];
 function inheritedPower(edges){
  const next=new Map(edges.map(e=>[e.source,e.target]));
  return profiles.map((r,i)=>{if(!next.has(i))return power[i];let j=i,atkFinal=0,blockCnt=0;const seen=new Set([i]);
   while(next.has(j)){j=next.get(j);if(seen.has(j))break;seen.add(j);atkFinal+=ep.fp.sources[j].base.atk||0;blockCnt+=ep.fp.sources[j].base.blockCnt||0;}
   const fed=ep.fp.profile(i,initial[i],false,{atkFinal,blockCnt});return Math.max(0,fed.offDps*(1-fed.uptime)+fed.onDps*fed.uptime)+250*(fed.control||0);
  });
 }
 return {at,relation,placementPrior,inheritedPower,power,need,rowNeeds,resource,cache,scope:'Public route, native attack/trigger/block geometry and healer coverage; priors only, not causal value.'};
}
