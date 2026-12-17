import {constructionTactics177} from './construction-tactics177.mjs';
import {extraDamage,phaseDps} from './selfselect-kits.mjs';
// Callback damage has its own spatial grid. Include it when the terminal is
// first anchored; never substitute its footprint for the native cast trigger.
export function constructionTactics180(p,ep,initial){
 const base=constructionTactics177(p,ep,initial),profiles=p.recs.map((_,i)=>ep.fp.profile(i,initial[i],false));
 const effective=r=>phaseDps(r)+250*(r.control||0),power=profiles.map(effective),peak=Math.max(1,...power),total=Math.max(1,p.model.routes.reduce((n,r)=>n+r.n,0)),cache=p.recs.map(()=>new Map());
 function at(i,q){const k=q.key+':'+q.dir;if(cache[i].has(k))return cache[i].get(k);const x=base.at(i,q),c=base.contactAudit(i,q),r=x.r;
  const callback=p.model.routes.reduce((n,rt)=>n+rt.n/total*rt.tiles.reduce((v,key)=>v+(extraDamage(r,key,{fly:rt.fly})*(1-r.uptime)+extraDamage(r,key,{skill:true,fly:rt.fly})*r.uptime*(c.required?c.share:1))/peak,0)/Math.max(1,rt.tiles.length),0);
  const out={...x,callback,unary:x.unary+callback};cache[i].set(k,out);return out;
 }
 function inheritedPower(edges){const next=new Map(edges.map(e=>[e.source,e.target]));return profiles.map((r,i)=>{let j=i,atkFinal=0,blockCnt=0;const seen=new Set([i]);while(next.has(j)){j=next.get(j);if(seen.has(j))break;seen.add(j);atkFinal+=ep.fp.sources[j].base.atk||0;blockCnt+=ep.fp.sources[j].base.blockCnt||0;}return effective(ep.fp.profile(i,initial[i],false,{atkFinal,blockCnt}));});}
 return {...base,power,at,inheritedPower,placementPrior:(i,q,layout,mode=0)=>base.placementPrior(i,q,layout,mode)+at(i,q).callback};
}
