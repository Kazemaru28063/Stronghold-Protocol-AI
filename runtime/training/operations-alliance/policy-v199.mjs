import * as highSiracusa from './roster-cache-v199-siracusa.mjs';
import * as aegirAndLowSiracusa from './roster-cache-v199-aegir.mjs';
import * as sargonLow from './roster-cache-v199-sargon.mjs';
import * as yan from './roster-cache-v199-yan.mjs';
import * as sargonHigh from './roster-cache-v199-sargon.mjs';
import {evaluate196 as baseEvaluate196,schemes196,unitRoles196} from './foundation-v196.mjs';
import {philaeStartup197} from './sargon-v197.mjs';
import {assets} from '../operations-cover/identity.mjs';
function evaluate196(o,c,options,base,scheme){const result=baseEvaluate196(o,c,options,base,scheme);if(options.route!=='sargon')return result;const ps=assets(o).filter(p=>p.kind==='chess'&&base.selectedUids.includes(p.uid));const startup=ps.map(p=>philaeStartup197(p,o,c,ps)).filter(Boolean);const gain=startup.reduce((n,x)=>n+Math.max(0,x.enhanced.ground-x.base.ground)*2,0);result.score+=gain*result.components.foundation196.timing.combat;result.components.foundation196.philae197={startup,gain};return result;}
// Removing a non-selected reserve does not require searching another complete
// lineup. Re-evaluate the already feasible field set under the new inventory,
// including BOARD_AND_DECK effects. This is a conservative retained candidate,
// not an assertion that all alternative rosters have been searched again.
export function fixedRoster201(o,c,options,reference){
 const source=options.route==='yan'?yan:options.route==='sargon'?sargonHigh:options.route==='aegir'||options.route==='siracusa'&&options.tempoK<.5?aegirAndLowSiracusa:highSiracusa;
 const evaluator=source.createRosterEvaluator(o,c,{...options,foundation196:true});
 const live=new Set(evaluator.all.map(p=>p.uid)),ids=reference.selectedUids.filter(uid=>live.has(uid));
 if(ids.length!==reference.selectedUids.length)throw Error('fixedRoster201 requires the original complete field set');
 const a=reference.components.foundation196,scheme={id:a.scheme,requirements:a.requirements};
 return evaluate196(o,c,options,{...evaluator.score(ids),selectedUids:ids},scheme);
}
// All candidates are complete rosters. Feasible covenant schemes get their
// own construction beam; a greedy singleton ranking cannot erase a scheme.
export function routeLineup(o,c,options={}){
 options={...options,foundation196:true};
 const source=options.route==='yan'?yan:options.route==='sargon'?(options.tempoK<.5?sargonLow:sargonHigh):options.route==='aegir'||options.route==='siracusa'&&options.tempoK<.5?aegirAndLowSiracusa:highSiracusa;
 const evaluator=source.createRosterEvaluator(o,c,options),all=evaluator.all.filter(p=>!unitRoles196(p,c,o,options,{}).conflict);
 const excessWang=Math.max(0,all.filter(p=>c.chess[p.id].canonicalFullName==='望').length-1),cap=Math.min(o.own.deployCap||8,all.length-excessWang);
 const original=source.routeLineup(o,c,options,evaluator.score),schemes=schemes196(o,c,options);
 if(!schemes.length)schemes.push({id:'available-combat',requirements:{}});
 const cache=new Map(),baseCache=new Map(),rows=[];
 const score=(ids,s)=>{const identity=ids.slice().sort((a,b)=>a-b).join(',');if(!baseCache.has(identity))baseCache.set(identity,{...evaluator.score(ids),selectedUids:[...ids]});const key=identity+s.id;if(!cache.has(key))cache.set(key,evaluate196(o,c,options,baseCache.get(identity),s));return cache.get(key);};
 for(const scheme of schemes){
  let best=score(original.selectedUids,scheme);
  // For common inventories <=12 bodies, examine every complete roster.
  // Larger inventories use bounded beams seeded by the previous complete
  // lineup; all schemes retain an independent nomination.
  if(all.length<=12){
   const visit=(i,ids)=>{if(ids.length===cap){const r=score(ids,scheme);if(r.score>best.score)best=r;return;}if(all.length-i<cap-ids.length)return;for(let j=i;j<all.length;j++)visit(j+1,[...ids,all[j].uid]);};visit(0,[]);
  }else{
   let beam=[best];for(let depth=0;depth<(options.rosterSearchDepth196??3);depth++){
    const pool=new Map();for(const b of beam){pool.set(b.selectedUids.slice().sort().join(','),b);const on=new Set(b.selectedUids);for(const from of b.selectedUids)for(const p of all)if(!on.has(p.uid)){
     const r=score(b.selectedUids.map(uid=>uid===from?p.uid:uid),scheme);pool.set(r.selectedUids.slice().sort().join(','),r);
    }}beam=[...pool.values()].sort((a,b)=>b.score-a.score).slice(0,options.rosterBeamWidth196??3);
   }best=beam[0];
  }
  rows.push(best);
 }
 rows.sort((a,b)=>b.score-a.score||Object.values(b.components.foundation196.requirements).reduce((a,b)=>a+b,0)-Object.values(a.components.foundation196.requirements).reduce((a,b)=>a+b,0));
 const proposed=rows[0],incumbents=schemes.map(s=>score(original.selectedUids,s)).sort((a,b)=>b.score-a.score),incumbent=incumbents[0];
 // Roster combat proxies are uncertain. Do not churn an already coherent
 // lineup for a tiny predicted gain. This explicit heuristic is reported,
 // not presented as learned confidence or native combat validation.
 const sameGoal=proposed.components.foundation196.preparationMissing.length>=incumbent.components.foundation196.preparationMissing.length;
 const margin=Math.max(2,Math.abs(incumbent.score)*.05),gain=proposed.score-incumbent.score;
 const winner=sameGoal&&gain<margin&&incumbent.fieldValid!==false?incumbent:proposed;
 winner.components.foundation196.selection={gain,margin,keptIncumbent:winner===incumbent,kind:'unvalidated bounded proxy margin'};
 winner.components.foundation196.alternatives=rows.map(r=>({scheme:r.components.foundation196.scheme,score:r.score,selectedUids:r.selectedUids,missing:r.components.foundation196.missing}));
 return winner;
}
