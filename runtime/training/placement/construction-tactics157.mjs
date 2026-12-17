import {constructionTactics156} from './construction-tactics156.mjs';
const xy=q=>q.key.split(',').map(Number);
export function constructionTactics157(p,ep,initial){
 const base=constructionTactics156(p,ep,initial),cache=p.recs.map(()=>new Map()),enemy=ep.fp.enemy;
 function at(i,q){const key=q.key+':'+q.dir;if(cache[i].has(key))return cache[i].get(key);
  const x=base.at(i,q),r=x.r,physical=Math.max(enemy.atk*.05,enemy.atk-(r.stats.def||0)),arts=enemy.atk*Math.max(.05,1-(r.stats.res||0)/100),hit=physical*(1-enemy.arts)+arts*enemy.arts;
  const hits=r.stats.maxHp/Math.max(1,hit),fragility=1/(1+hits/3);
  const sacrifice=p.active.includes('indomShip')&&ep.fp.sources[i].def?.charId==='char_237_gravel';
  const exposure=-(x.threat+(p.highCells?.has(q.key)?0:x.early*.65))*base.need[i]*fragility;
  const holding=sacrifice?0:x.stops.reduce((n,s)=>n+Math.min(1,s.capacity/2)*(s.route.n/Math.max(1,p.model.routes.reduce((a,b)=>a+b.n,0))),0)*(1-fragility)*.6;
  const unary=x.unary-x.safety+exposure+holding;
  const out={...x,unary,fragility,holding,expectedHits:hits};cache[i].set(key,out);return out;
 }
 function placementPrior(i,q,layout,mode){let v=base.placementPrior(i,q,layout,mode)+at(i,q).unary-base.at(i,q).unary;
  // A separate recipe arranges row conditions incrementally, rather than only
  // noticing the reward after a third unit accidentally lands in the row.
  if(mode===3)for(const req of base.rowNeeds){const source=req.unit===i?q:layout[req.unit];if(!source)continue;const count=layout.filter(x=>x&&xy(x)[0]===xy(source)[0]).length;if(count<req.count&&xy(q)[0]===xy(source)[0])v+=.6;}
  return v;
 }
 return {...base,at,placementPrior,scope:base.scope+' Durability-conditioned exposure, explicit holding and row-completion recipe.'};
}
