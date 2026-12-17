// Experimental teacher admission only. Preserve original native-legal layouts.
import {performance} from 'node:perf_hooks';
import {problem} from '../../../placement/relations-v127.mjs';
import {planningView} from '../../../placement/planning-view.mjs';
import {withPlanningObjective} from '../../../placement/planning-objective.mjs';
import {engagementProblem} from '../../../placement/engagement185.mjs';
import {redeployGrantContract} from '../../../placement/redeploy-grants.mjs';
import {relocateMany} from '../../../placement/strategy-repair.mjs';
import {leafFirstSeeds} from '../../../placement/leaf-first.mjs';
import {completeDeployment} from '../../../placement/deployment.mjs';
import {prepare,applyLayout} from '../../../placement/environment.mjs';
export function repairStarts(s,dep,{limit=3,budgetMs=1200}={}){
 const start=performance.now(),ps=withPlanningObjective(planningView(s)),p=problem(ps,dep.operators),ep=engagementProblem(p,{doctrine:true,burstAudit:true,nativeSplashAudit:true}),grant=redeployGrantContract(p,ep.fp,p.base);
 const env=prepare(ps);try{p.highCells=new Set([...env.ps.deployMap()].filter(([,v])=>v==='ranged').map(([k])=>k));}finally{env.dispose();}
 const before={terminal:ep.admissible(p.base),grant:grant.valid(p.base)};
 if(before.terminal&&before.grant)return {before,added:[],ms:performance.now()-start};
 let seeds=before.terminal?[p.base]:leafFirstSeeds(ep,p.base,limit*3,{diverse:true,maxGenerated:2000,shouldStop:()=>performance.now()-start>budgetMs});
 const layouts=[],seen=new Set();
 for(const seed of seeds){
  if(performance.now()-start>budgetMs&&layouts.length)break;
  const candidates=grant.valid(seed)?[seed]:grant.repairs(seed,relocateMany,{limit:limit*2});
  for(const layout of candidates){
   if(!ep.admissible(layout)||!grant.valid(layout))continue;
   const key=JSON.stringify(layout);if(seen.has(key))continue;seen.add(key);
   const fixed=completeDeployment(s,layout,{mode:'repair',previous:dep});
   // Completion must not silently undo the protected operator arrangement.
   if(!ep.admissible(fixed.operators)||!grant.valid(fixed.operators))continue;
   const e=prepare(s,1);try{applyLayout(e,fixed);}finally{e.dispose();}
   layouts.push({dep:fixed,kind:'repaired-search-entry329',edges:[]});if(layouts.length>=limit)break;
  }
  if(layouts.length>=limit)break;
 }
 return {before,added:layouts,ms:performance.now()-start};
}
