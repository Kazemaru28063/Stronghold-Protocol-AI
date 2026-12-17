import {createAllianceActor as aegirSiracusaCandidate} from './index-v128as.mjs';
import {createAllianceActor as siracusaProductionCandidate} from './index-v129as.mjs';
import {createCapacityServicesV129} from './capacity-v129.mjs';
import {createAllianceActor as accepted} from './index-v115.mjs';
import {createAllianceActor as sargonCandidate} from './index-v129s.mjs';
import {productionIntent} from './production-intent-v82b.mjs';
import {performance} from 'node:perf_hooks';
import {createAllianceActor as previousThree} from './index-v93.mjs';
import {createAllianceActor as draftOnly} from './index-v26.mjs';
import {routeCatalog} from './catalog.mjs';
import {routeLineup} from './policy-v125.mjs';
import {BRANCH_ROUTE,BRANCHES} from './routes-v118.mjs';
import {middlePlacementDemand} from './demand-v118.mjs';
import {observeKazBranch} from './kaz-branch-v46.mjs';
import {observeGains} from './mechanisms-v21.mjs';
import {createSharedController} from '../operations-shared-v128/controller.mjs';
import {createStrategyCache} from '../operations-shared-v128/plan-cache.mjs';
import {nativeServicesLinear,capacityFromContract} from '../operations-shared-v128/native-services-linear.mjs';
import {strategyGuard} from '../operations-shared-v128/strategy-guard.mjs';
import {recordRecruitResult} from '../operations-shared-v128/recruit-items.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
export {fixedSetupPreference,fixedTeamSetupPreference} from './setup-fixed-v46.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './routes-v118.mjs';

export function createAllianceActor({branch='russell',route=BRANCH_ROUTE[branch]||'mixed',tempoK=0,rng,tuning={}}={}){
 if(route==='siracusa'&&tempoK>=.5)return siracusaProductionCandidate({branch,route,tempoK,rng,tuning});
 if(['aegir','siracusa'].includes(route)&&tempoK>0)return aegirSiracusaCandidate({branch,route,tempoK,rng,tuning});
 if(route==='sargon'&&tempoK===.3)return sargonCandidate({branch,route,tempoK,rng,tuning});
 if(route!=='yan'||tempoK===0)return accepted({branch,route,tempoK,rng,tuning});
 // Five-tier access is chosen from actual funds and a visible merge route;
 // do not impose one historical experimental arm on every low-K game.
 const draft=draftOnly({branch,route,tempoK,rng,tuning});
 const options={competitionWeight:.65,counterPlanning:true,counterExtrasScale:.25,developmentPlanning:true,tempoPreference:'continuous-v1',tempoMechanics:'route-v2',promotionPlanning:true,rewardPlanning:true,liquidityPlanning:true,liquidityMode:'tokens',familyDiscipline:true,steadExponent:2,pepeAccess:'356',nativeBuffs:true,multiSaleUpgrade:true,compositionSafety:true,recoveryTiming:true,flexibleMerges:true,...tuning,lowKazBlend:"readiness",tempoK,route,branch};
 const capacity=createCapacityServicesV129({nativeServicesLinear,capacityFromContract});
 const state={tuning:options};let cache=null,controller=null,lastDemand=null;
 function prepare(o,c,memory={}){
  if(state.round!==o.public.round){options.previousOwnLeaks=Math.max(0,(o.own.stats?.leaks||0)-(state.leaks||0));state.leaks=o.own.stats?.leaks||0;state.round=o.public.round;state.spentAtStart=o.own.stats?.gold||0;}
  options.spendLedger={round:o.public.round,count:Math.max(0,(o.own.stats?.gold||0)-(state.spentAtStart||0)),source:'own visible cumulative expenditure difference'};
  options.refreshLedger={round:o.public.round,count:memory.round===o.public.round?memory.refreshes||0:0,source:'observed successful manual refreshes in this prep'};
  observeKazBranch(o,c,options);observeGains(state,o);
  if(!cache)cache=createStrategyCache(c,options);
  lastDemand=cache.get(o,memory.round===o.public.round?memory:{...memory,refreshes:0,transitionBuys:0,counterBuys:0,chiaveRoundTriggers:0});
  return lastDemand;
 }
 return{version:'linear-contract-v129:'+route+':K'+tempoK,
  selectLineup:(o,c)=>routeLineup(o,routeCatalog(c),options).selectedUids,
  capacityAction:(o,c)=>{c=routeCatalog(c);return capacityFromContract(o,c,prepare(o,c,controller?.memory||{}));},
  async runPrep(args){
   const start=performance.now(),first=await args.port.observe();if(first.public.phase!=='PREP')return draft.runPrep(args);
   const c=routeCatalog(args.catalog);
   if(!controller)controller=createSharedController({catalog:c,getDemand:prepare,
    refineDecision:(o,c,d,decision)=>strategyGuard(o,d,capacity.nativeServicesLinear(o,c,d,decision)),
    onResult:(before,after,decision,memory)=>{
     capacity.onResult(before,after,decision);
     recordRecruitResult(before,after,decision,memory,c);
     const live=assets(after).filter(p=>p.kind==='chess'),prior=new Set(assets(before).filter(p=>p.kind==='chess').map(p=>p.uid));
     memory.retainedAcquisitions=(memory.retainedAcquisitions||[]).filter(x=>x.round===after.public.round&&live.some(p=>p.uid===x.uid));
     if(decision.action.t==='g.buy'&&decision.purchaseRequest&&!decision.economic&&decision.purchaseRequest.acquire!=='pair')for(const p of live.filter(p=>!prior.has(p.uid)&&c.chess[p.id]?.baseId===decision.purchaseRequest.id))memory.retainedAcquisitions.push({uid:p.uid,round:after.public.round,purpose:decision.purchaseRequest.purpose});
     memory.bankHoldings=(memory.bankHoldings||[]).filter(x=>live.some(p=>p.uid===x.uid));
     memory.productionReturns=(memory.productionReturns||[]).filter(x=>live.some(p=>p.uid===x.uid));
     if(decision.action.t==='g.buy'&&decision.economic?.production){
      for(const p of live.filter(p=>!prior.has(p.uid))){
       memory.bankHoldings.push({uid:p.uid,round:after.public.round});
       if(c.chess[p.id]?.baseId===decision.economic.baseId)memory.productionReturns.push({uid:p.uid,round:after.public.round});
      }
     }
     if(decision.action.t==='g.buy'&&decision.economic?.mode==='hold')for(const p of live.filter(p=>!prior.has(p.uid)))memory.bankHoldings.push({uid:p.uid,round:after.public.round});
     memory.bankAcquisitions=(memory.bankAcquisitions||[]).filter(x=>x.round===after.public.round&&live.some(p=>p.uid===x.uid));
     if(decision.action.t==='g.buy'&&decision.economic?.mode==='hold')for(const p of live.filter(p=>!prior.has(p.uid)))memory.bankAcquisitions.push({uid:p.uid,round:after.public.round});
     if(memory.bridge)memory.bridge.heldUids=(normalGroups(after,c).get(memory.bridge.id)||[]).map(p=>p.uid);
     if(after.own.bandId==='band_pepe'){
      if(decision.action.t==='g.levelUp'&&[2,4,6].includes(after.own.shop.level))memory.specialRefreshes=(memory.specialRefreshes||0)+1;
      if(decision.action.t==='g.refresh')memory.specialRefreshes=Math.max(0,(memory.specialRefreshes||0)-1);
     }
     if(decision.action.t==='g.refresh'){memory.totalRefreshes=(memory.totalRefreshes||0)+1;if(after.own.bandId==='band_chiave'&&memory.totalRefreshes%6===0)memory.chiaveRoundTriggers=(memory.chiaveRoundTriggers||0)+1;}
     options.spendLedger={round:after.public.round,count:Math.max(0,(after.own.stats?.gold||0)-(state.spentAtStart||0)),source:'own visible cumulative expenditure difference'};
     options.refreshLedger={round:after.public.round,count:memory.refreshes||0,source:'observed successful manual refreshes in this prep'};
     cache.observe(before,after,decision);observeKazBranch(after,c,options);observeGains(state,after);
    }});
   const beforeStats=cache?.totals||{inferences:0,cacheHits:0,strategyMs:0};
   const result=await controller.runPrep({...args,fillBoard:capacity.bindFillBoard(args.fillBoard),onTrace:r=>args.onTrace?.({...r,policy:'linear-contract-v129',round:r.beforeObservation.public.round,phase:'PREP',tempoK,preferredBranch:branch})});
   const final=await args.port.observe(),best=routeLineup(final,c,options),demand=middlePlacementDemand(final,best.counts,tempoK,options);
   demand.productionIntent=productionIntent(final,c,best,demand);
   demand.mechanismRevision='v32';options.previousLeakBudget=demand.leakBudget;
   const elapsedMs=performance.now()-start,stats=cache?.totals||beforeStats;
   return{...result,elapsedMs,budget:{...result.budget,elapsedMs,exceededOriginal:elapsedMs>result.budget.originalMs,exceededHard:elapsedMs>result.budget.hardLimitMs},
    strategyInference:{...stats,roundInferences:stats.inferences-beforeStats.inferences,roundHits:stats.cacheHits-beforeStats.cacheHits,roundMs:stats.strategyMs-beforeStats.strategyMs},
    policy:'linear-contract-v129',preferredBranch:branch,actualBaseline:final.own.bandId===BRANCHES[branch]?branch:null,
    assessment:best,selectedUids:best.selectedUids,unmetNeeds:best.unmetNeeds,tempoK,
    freezeCheck:{status:final.own.shop.frozen?'retained':'unfrozen',owner:'linear-operations',pending:result.pending},
    placementRequest:{kind:'stronghold.operations.placement-request',v:1,selectedUids:best.selectedUids,demand,weights:demand.weights,leakBudget:demand.leakBudget,
     layoutIntent:{route,sharedDemand:lastDemand?{stageId:lastDemand.stageId,search:lastDemand.search,explanation:lastDemand.explanation}:null},feedback:{status:'unsupported'},informationMode:'online-visible'},informationMode:'online-visible'};
  }};
}



