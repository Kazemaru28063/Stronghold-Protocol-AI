import {problem} from './relations-v127.mjs';
import {planningView} from './planning-view.mjs';
import {engagementProblem} from './engagement185.mjs';
import {redeployGrantContract} from './redeploy-grants.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {maskedConstruction156} from './masked-construction156.mjs';
import {compileIntents157} from './relation-intent157.mjs';
import {constructionTactics180} from './construction-tactics180.mjs';
import {completeDeployment} from './deployment.mjs';
import {prepare} from './environment.mjs';
// Recover a legal starting point using the SAME hard contracts as search.
// No battle outcomes or hidden wave enter construction.
export function legalInitial197(s,initial,{budgetMs=1500}={}){
 const start=performance.now(),ps=planningView(s),p=problem(ps,initial.operators),ep=engagementProblem(p,{doctrine:true,burstAudit:true,nativeSplashAudit:true}),contract=redeployGrantContract(p,ep.fp,p.base);
 const valid=l=>ep.admissible(l)&&contract.valid(l);
 const original={tree:ep.contract(p.base),grants:contract.audit(p.base)};
 if(valid(p.base))return{deployment:initial,audit:{changed:false,ms:performance.now()-start}};
 const repairs=contract.repairs(p.base,relocateMany,{limit:12}).filter(valid);
 if(repairs.length){repairs.sort((a,b)=>ep.score(b)-ep.score(a));return{deployment:completeDeployment(ps,repairs[0],{previous:initial}),audit:{changed:true,method:'existing-grant-repair',original,ms:performance.now()-start}};}
 const env=prepare(ps);try{p.highCells=new Set([...env.ps.deployMap()].filter(([,type])=>type==='ranged').map(([k])=>k));}finally{env.dispose();}
 const ctx={p,ep,contract,intents:compileIntents157(p,ep),tactics:constructionTactics180(p,ep,p.base)};
 const iterator=maskedConstruction156(ctx,p.base,{maxNodes:3000,maxPlans:4}),candidates=[];
 while(performance.now()-start<budgetMs){const x=iterator.next();if(x.done||x.value.kind==='done')break;if(x.value.kind==='complete'&&valid(x.value.layout)){candidates.push(x.value.layout);if(candidates.length>=4)break;}}
 if(!candidates.length)return{deployment:null,audit:{changed:false,failed:true,original,ms:performance.now()-start}};
 candidates.sort((a,b)=>ep.score(b)-ep.score(a));return{deployment:completeDeployment(ps,candidates[0],{previous:initial}),audit:{changed:true,method:'existing-complete-construction',original,ms:performance.now()-start}};
}
