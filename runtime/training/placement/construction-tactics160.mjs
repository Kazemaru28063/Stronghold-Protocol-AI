import {constructionTactics158} from './construction-tactics158.mjs';
export function constructionTactics160(p,ep,initial){
 const base=constructionTactics158(p,ep,initial),peak=Math.max(1,...base.power);
 const sacrifice=i=>p.active.includes('indomShip')&&ep.fp.sources[i].def?.charId==='char_237_gravel';
 function at(i,q){
  const x=base.at(i,q),share=x.stops.reduce((n,s)=>n+s.route.n/Math.max(1,p.model.routes.reduce((a,b)=>a+b.n,0)),0);
  // A ranged damage dealer's block count is capacity, not a reason to tank.
  const exposedFire=sacrifice(i)?0:Math.min(1,share)*x.fragility*(base.power[i]/peak)*2;
  const selfRate=(x.r.healPhases||[]).reduce((n,h)=>n+((h.global||h.grid?.has(q.key))?h.rate*(h.weight??1):0),0);
  const independent=Math.min(.8,selfRate/Math.max(1,x.r.stats.maxHp*.05));
  const medicalNeed=sacrifice(i)?0:Math.max(.05,(x.threat+Math.min(1,share))*x.fragility*(1-independent));
  return {...x,exposedFire,medicalNeed,unary:x.unary-exposedFire};
 }
 function relation(a,ap,b,bp){
  const old=base.relation(a,ap,b,bp),x=at(a,ap),y=at(b,bp);
  const heal=(h,t,i)=>sacrifice(i)?0:(h.r.healPhases||[]).reduce((n,ph)=>n+(ph.rate>0&&(ph.kind==='regen'||!t.r.noHeal)&&(ph.global||ph.grid.has(t.r.key))?Math.min(1,ph.rate/Math.max(1,t.r.stats.maxHp*.05))*(ph.weight??1)*t.medicalNeed:0),0);
  // Profiles do not carry the deployment key; use the actual target tile.
  x.r={...x.r,key:ap.key};y.r={...y.r,key:bp.key};
  return {...old,support:heal(x,y,b)+heal(y,x,a)};
 }
 function placementPrior(i,q,layout,mode=0){let score=base.placementPrior(i,q,layout,mode)+at(i,q).unary-base.at(i,q).unary;
  for(let j=0;j<layout.length;j++)if(j!==i&&layout[j])score+=(mode===1?2:1)*(relation(i,q,j,layout[j]).support-base.relation(i,q,j,layout[j]).support);
  return score;
 }
 return {...base,at,relation,placementPrior};
}
