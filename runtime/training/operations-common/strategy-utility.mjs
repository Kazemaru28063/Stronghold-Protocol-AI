import {strategyFacts} from './strategy-facts.mjs';

// A frozen objective within ONE decision frame. Both acquisition gain and
// disposal loss use this same potential, never an unrelated priority number.
// This small stock term represents construction progress that is not yet
// fieldable. It is an explicit heuristic, not simulated combat or currency.
export function makeStrategicUtility(c,ctx){
 const targets=new Set(ctx.profile.targets.map(r=>r.baseId));
 const keys=new Set(ctx.profile.buyKeys),repeat=new Set(ctx.profile.repeatNames);
 const goals=Object.values(c.chess).filter(r=>!r.isGolden).flatMap(r=>{
  const recurring=repeat.has(r.canonicalFullName);
  return targets.has(r.baseId)||keys.has(r.canonicalFullName)||recurring?
   [{id:r.baseId,cap:recurring?3:1,credit:targets.has(r.baseId)?6:4}]:[];
 });
 function progress(o){
  if(o.public.round>=(o.public.bossRound||14)+1)return 0;
  const facts=strategyFacts(o,c),all=facts.units,counts=new Map();
  for(const p of all){const r=c.chess[p.id];counts.set(r.baseId,(counts.get(r.baseId)||0)+(r.isGolden?2:1));}
  const home=ctx.profile.homeId,names=facts.namesByBond.get(home)||new Set();
  const members=Math.min(ctx.profile.homeGoal||0,names.size);
  return goals.reduce((sum,g)=>sum+Math.min(g.cap,counts.get(g.id)||0)*g.credit,0)+members*2;
 }
 const total=(o,best)=>best.score+progress(o);
 return{progress,total,description:'roster score + fixed frame construction stock potential; no money or pair value'};
}

