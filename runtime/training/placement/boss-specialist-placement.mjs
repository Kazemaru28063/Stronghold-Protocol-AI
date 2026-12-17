// Generate roots from the supplied state only. Saved layouts and held-out
// reporting results are never inputs to this public entry point.
import {performance} from 'node:perf_hooks';
import {bossPlacement as stableBossPlacement} from '../placement-frozen55/boss-placement.mjs';
import {bossSpecialist} from './boss-search.mjs';
import {signature} from './environment.mjs';
import {bossProblem} from './boss-geometry.mjs';
import {bossPlacement as currentBossPlacement} from './boss-placement.mjs';
import {evaluateBoss} from './boss-environment.mjs';
export function specializedBossPlacement(s,options={}){
 const started=performance.now(),policy=options.seedPolicy||(options.budget==='quick'?'legacy':'dual'),candidates=[],seedTiming={},errors=[];
 if(!['legacy','current','dual'].includes(policy))throw Error('Unknown BOSS seed policy: '+policy);
 for(const [name,fn]of [['legacy',stableBossPlacement],['current',currentBossPlacement]])if(policy==='dual'||policy===name){const at=performance.now();try{candidates.push({name,value:fn(s,options)});}catch(e){errors.push({name,error:e.message});if(policy!=='dual')throw e;}seedTiming[name]=performance.now()-at;}
 if(!candidates.length)throw Error('No valid BOSS seed: '+JSON.stringify(errors));
 const selectStart=performance.now(),seeds=Array.from({length:16},(_,i)=>(Math.imul(i+1,2246822519)+109111137)>>>0),evaluated=new Map();let selectorSimulations=0;
 if(candidates.length>1){for(const row of candidates){const key=row.value.deployments.map(signature).join('/');if(!evaluated.has(key)){const runs=seeds.map(seed=>evaluateBoss(s,row.value.deployments,seed));selectorSimulations+=runs.length;evaluated.set(key,{score:runs.reduce((n,r)=>n+r.score,0)/runs.length,wins:runs.filter(r=>r.victory).length/runs.length});}row.selection=evaluated.get(key);}candidates.sort((a,b)=>b.selection.score-a.selection.score);}
 const chosen=candidates[0],seed=chosen.value;
 seed.analyses=seed.deployments.map((d,i)=>bossProblem(s,i,d.operators).analyze(d.operators));seed.analysis=seed.analyses[0];
 const seedEnd=performance.now(),rounds=[],restartCount=options.specialistRestarts??1;
 if(!Number.isInteger(restartCount)||restartCount<1||restartCount>8)throw Error('BOSS specialist restarts must be an integer from 1 to 8');
 let result=seed;
 for(let restart=0;restart<restartCount;restart++){
  const baseSeed=options.seed??6504101,proposalSeed=(baseSeed+Math.imul(restart,104729))>>>0,confirmationSeeds=options.confirmationSeeds||Array.from({length:64},(_,i)=>((89991011+Math.imul(restart,1000003))+Math.imul(i+1,2654435761))>>>0),at=performance.now();
  result=bossSpecialist(s,result,{...options,seed:proposalSeed,confirmationSeeds});rounds.push({restart,seed:proposalSeed,guard:result.specialistGuard,elapsedMs:performance.now()-at});
 }
 // A near-clear can remain in a poor actor order after the first short sweep.
 // Use private native gates, not archived/report outcomes, to permit one bounded
 // continuation. Its own native confirmation still decides whether to replace.
 const rescueAt=performance.now(),rescueLimit=options.bossRescueTimeMs??(options.budget==='quick'?0:180000);
 let rescue={checked:false,reason:'Disabled for this budget.'},rescueGateSimulations=0;
 if(rescueLimit>0){const gateSeeds=[144111137,144111139,144111141,144111143],gate=gateSeeds.map(k=>evaluateBoss(s,result.deployments,k));rescueGateSimulations=gate.length;const wins=gate.filter(r=>r.victory).length;rescue={checked:true,gateSeeds,wins,reason:wins?'At least one private clear; preserve ordinary budget.':'No private clear; try one bounded continuation.'};
  if(!wins){const root=result;result=bossSpecialist(s,root,{...options,timeMs:rescueLimit,finalFacingTimeMs:options.bossRescueFacingTimeMs??60000,seed:options.bossRescueSeed??143111137,confirmationSeeds:Array.from({length:96},(_,i)=>(143555137+Math.imul(i+1,2654435761))>>>0)});rescue.guard=result.specialistGuard;rescue.accepted=result.deployments.map(signature).join('/')!==root.deployments.map(signature).join('/');}
 }
 const rescueEnded=performance.now();
 const ended=performance.now(),changed=result.deployments.map(signature).join('/')!==seed.deployments.map(signature).join('/');
 return {...result,scenario:s,simulations:result.simulations+selectorSimulations+rescueGateSimulations,bossSeedSignature:seed.deployments.map(signature),bossSeedComparison:{policy,selected:chosen.name,candidates:candidates.map(r=>({name:r.name,selection:r.selection||null})),errors,simulations:selectorSimulations},bossRescue:rescue,bossMultiStart:{rounds,accepted:changed,scope:'Bounded repeated native searches; each restart revisits all actors and uses its own confirmation family.'},timingMs:{legacyBoss:seedTiming.legacy||0,currentBossSeed:seedTiming.current||0,seedSelection:seedEnd-selectStart,specialist:rescueAt-seedEnd,rescue:rescueEnded-rescueAt,total:ended-started}};
}
