import {constructionTactics160} from './construction-tactics160.mjs';
import {needsContactSchedule} from './skill-opportunity.mjs';
// Geometry-only impossibility checks: visibility, survival and other units remain
// uncertain until complete-layout/native evaluation. No reward or actor input added.
export function constructionTactics177(p,ep,initial){
 const base=constructionTactics160(p,ep,initial),cache=p.recs.map(()=>new Map());
 function contact(i,q){const key=q.key+':'+q.dir;if(cache[i].has(key))return cache[i].get(key);
  const r=base.at(i,q).r,grid=['ACTIVE_RANGE','SKILL_RANGE','CUSTOM_RANGE'].includes(r.triggerRule)?r.triggerRange:r.initial;
  const routes=p.model.routes.filter(rt=>(!rt.fly||r.baseAir||r.triggerAir)&&rt.tiles.some(k=>grid.has(k)||(r.block>0&&k===q.key)));
  const result={required:!!needsContactSchedule(r),possible:routes.length>0,share:routes.reduce((n,rt)=>n+rt.n,0)/Math.max(1,p.model.routes.reduce((n,rt)=>n+rt.n,0))};cache[i].set(key,result);return result;
 }
 const canImprove=p.choices.map((xs,i)=>xs.some(q=>contact(i,q).possible));
 function anchorAllowed(i,q){const c=contact(i,q);return !c.required||!canImprove[i]||c.possible;}
 function placementPrior(i,q,layout,mode=0){const c=contact(i,q);return base.placementPrior(i,q,layout,mode)+(c.required?c.share:0);}
 return {...base,anchorAllowed,placementPrior,contactAudit:contact};
}
