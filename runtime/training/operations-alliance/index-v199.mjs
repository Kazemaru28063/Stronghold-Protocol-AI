import {readinessLedger197} from './readiness-ledger-v197.mjs';
import {createAllianceActor as baseline196} from './index-v140.mjs';
import {productionIntent} from './production-intent-v82b.mjs';
import {performance} from 'node:perf_hooks';
import {createAllianceActor as unchanged} from './index-v82t.mjs';
import {createAllianceActor as previousThree} from './index-v93.mjs';
import {createAllianceActor as draftOnly} from './index-v26.mjs';
import {routeCatalog} from './catalog.mjs';
import {routeLineup,fixedRoster201} from './policy-v199.mjs';
import {ordinaryKazBossLineup,preferKazFieldProducers} from './kaz-boss-lineup.mjs';
import {BRANCH_ROUTE,BRANCHES} from './routes-v129as.mjs';
import {middlePlacementDemand} from './demand-v196.mjs';
import {observeKazBranch} from './kaz-branch-v46.mjs';
import {observeGains} from './mechanisms-v21.mjs';
import {createSharedController} from '../operations-shared-v199/controller.mjs';
import {settledBossRoster} from './terminal-fit560.mjs';
import {inventoryBossRoster} from './inventory-boss-roster.mjs';
import {productionRoster} from './inventory-needs558.mjs';
import {k1Roster,k1RosterCommitments,k1TierCommitments} from './k1-core-roster.mjs';
import {jessicaRoster} from '../operations-shared-v199/jessica-construction.mjs';
import {withBountyPolicy} from './bounty-policy.mjs';
import {kazMarketPriorities} from './kaz-market-priorities.mjs';
import {routeStage} from '../operations-shared-v199/shop-access.mjs';
import {createStrategyCache} from '../operations-shared-v199/plan-cache.mjs';
import {inferStrategy} from '../operations-shared-v199/strategy.mjs';
import {nativeServicesLinear,capacityFromContract} from '../operations-shared-v199/native-services-linear.mjs';
import {strategyGuard} from '../operations-shared-v199/strategy-guard.mjs';
import {recordRecruitResult} from '../operations-shared-v199/recruit-items.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {createCapacityServicesV129} from './capacity-v129.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
export {fixedSetupPreference,fixedTeamSetupPreference} from './setup-fixed-v129as.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './routes-v129as.mjs';

export function createAllianceActor(options={}){
 const actor=makeAllianceActor(options);
 if(process.env.KAZ440_POLICY==='0')return actor;
 return withBountyPolicy(actor,options.route??BRANCH_ROUTE[options.branch??'russell']??'mixed',options.strategySource);
}

function makeAllianceActor({branch='russell',route=BRANCH_ROUTE[branch]||'mixed',tempoK=0,rng,tuning={},strategySource=null,observeStrategy=null,observeFrame=null,observeLiveDemand=null}={}){
 // Inventory baselines have one construction policy. Adapt the retired tempo
 // argument at the legacy actor boundary, before it can select another policy.
 if(tuning.inventoryBaseline&&!strategySource)tempoK=1;
 if(tempoK===0){if(strategySource)throw Error('External strategy requires an explicit responsibility interval');return baseline196({branch,route,tempoK,rng,tuning});}
 // Generalization is opt-in until the Kazimierz comparison gate has passed.

 // An external strategy owns drafting as well. Constructing the unused legacy
 // draft actor here rejected valid experimental identities (e.g. Jessica)
 // before the network could make any decision.
 const draft=strategySource?null:draftOnly({branch,route,tempoK:[0,.3,.6,1].reduce((a,b)=>Math.abs(b-tempoK)<Math.abs(a-tempoK)?b:a),rng,tuning});
 const options={competitionWeight:.65,counterPlanning:true,counterExtrasScale:.25,developmentPlanning:true,tempoPreference:'continuous-v1',tempoMechanics:'route-v2',promotionPlanning:true,rewardPlanning:true,liquidityPlanning:true,liquidityMode:'tokens',familyDiscipline:true,steadExponent:2,pepeAccess:'356',nativeBuffs:true,multiSaleUpgrade:true,compositionSafety:true,recoveryTiming:true,flexibleMerges:true,...tuning,lowKazBlend:"readiness",stageGoals138:true,calibration140:true,tempoK,route,branch};
 const state={tuning:options};let cache=null,controller=null,lastDemand=null;
 const observes=(entry,o)=>!!observeStrategy&&(observeStrategy.enabledFor?.(entry,o)??true);
 const services=options.saleLifecycle201?createCapacityServicesV129({nativeServicesLinear,capacityFromContract}):{nativeServicesLinear,capacityFromContract,bindFillBoard:f=>f,onResult:()=>{}};
 function prepare(o,c,memory={}){
  if(state.round!==o.public.round){options.previousOwnLeaks=Math.max(0,(o.own.stats?.leaks||0)-(state.leaks||0));state.leaks=o.own.stats?.leaks||0;state.round=o.public.round;state.spentAtStart=o.own.stats?.gold||0;}
  options.spendLedger={round:o.public.round,count:Math.max(0,(o.own.stats?.gold||0)-(state.spentAtStart||0)),source:'own visible cumulative expenditure difference'};
  options.refreshLedger={round:o.public.round,count:memory.round===o.public.round?memory.refreshes||0:0,source:'observed successful manual refreshes in this prep'};
  observeKazBranch(o,c,options);observeGains(state,o);
  if(!cache)cache=createStrategyCache(c,options,observeFrame?{infer:(o,c,opt,mem)=>inferStrategy(o,c,opt,mem,observeFrame)}:undefined);
  lastDemand=cache.get(o,memory.round===o.public.round?memory:{...memory,refreshes:0,transitionBuys:0,counterBuys:0,chiaveRoundTriggers:0});
  const audit=lastDemand.assessment?.components?.foundation196;if(audit)state.responsibility=readinessLedger197(state.responsibility,o,audit);
  return lastDemand;
 }
 function demandAt(o,c,memory,entry='prep'){
  let original;
  if(!strategySource||observes(entry,o)){
   original=prepare(o,c,strategySource?structuredClone(memory):memory);
   if(observeLiveDemand&&entry==='prep'){
    const current=memory.round===o.public.round?memory:{};
    observeLiveDemand(o,original,current.retainedAcquisitions??[],options.gainLedger?.round===o.public.round?options.gainLedger.count:undefined,
     {refreshes:current.refreshes??0,transitionBuys:current.transitionBuys??0,counterBuys:current.counterBuys??0});
   }
   observeStrategy?.(entry,o,original);
  }
  if(!strategySource)return original;
  const current=memory.round===o.public.round?memory:{...memory,refreshes:0,transitionBuys:0,counterBuys:0,chiaveRoundTriggers:0};
  return strategySource.demand(o,c,current,entry);
 }
 function finalRuleRoster(o,c,best){
  if(options.inventoryBaseline&&o.public.round>=(o.public.bossRound??14)){
   const selectedUids=settledBossRoster(o,c,branch,inventoryBossRoster(o,c,best.selectedUids,options));
   return selectedUids===best.selectedUids?best:fixedRoster201(o,c,options,{...best,selectedUids});
  }
  if(route==='aegir'&&branch==='jessica'){
   const selectedUids=jessicaRoster(o,c,best.selectedUids);
   return fixedRoster201(o,c,options,{...best,selectedUids});
  }
  if(tempoK===1&&!options.legacyK1Roster&&['aegir','siracusa','yan','sargon'].includes(route)&&
     (route!=='sargon'||(options.sargonBuild??'precision-swift')==='precision-swift')){
   const selectedUids=productionRoster(o,c,k1Roster(o,c,best.selectedUids,route),branch);
   return selectedUids===best.selectedUids?best:fixedRoster201(o,c,options,{...best,selectedUids});
  }
  if(route!=='kazimierz')return best;
  const selectedUids=productionRoster(o,c,preferKazFieldProducers(o,c,ordinaryKazBossLineup(o,c,best.selectedUids)),branch);
  return selectedUids===best.selectedUids?best:fixedRoster201(o,c,options,{...best,selectedUids});
 }
 const prepareMarket=(o,c,d)=>{
  const stageId=routeStage(d.stageId,route);
  const demand=stageId===d.stageId?d:{...d,stageId};
  return route==='kazimierz'&&!options.inventoryBaseline&&!strategySource?kazMarketPriorities(o,c,demand,{ruleBoss:!strategySource,solventGate:process.env.KAZ437_SOLVENT_GATE!=='0',memory:controller?.memory}):demand;
 };
 function select(o,c,best,entry='lineup',goal){
  const refreshes=o.public.phase==='PREP'?(controller?.memory?.round===o.public.round?controller.memory.refreshes||0:0):undefined;
  let uids;
  if(!strategySource||observes(entry,o)){
   uids=finalRuleRoster(o,c,best??routeLineup(o,c,options)).selectedUids;
   observeStrategy?.(entry,o,uids,options.gainLedger?.round===o.public.round?options.gainLedger.count:undefined,{refreshes});
  }
  return strategySource?strategySource.selectLineup(o,c,entry,{refreshes},goal):uids;
 }
 async function externalFinal(result,o,c,actions){
  const demand=strategySource.lineupDemand?.(o);
  const selectedUids=actions?await strategySource.selectLineup(o,c,'final-lineup',actions,demand):await select(o,c,undefined,'final-lineup',demand);
  const placementRequest=demand&&{kind:'stronghold.operations.placement-request',v:1,selectedUids,demand,weights:demand.weights,leakBudget:demand.leakBudget,
   layoutIntent:{route},feedback:{status:'unsupported'},informationMode:'online-visible'};
  return {...result,selectedUids,policy:'external-strategy/shared-operations',...(placementRequest?{placementRequest}:{})};
 }
 return{version:'foundation-v199:'+route+(options.inventoryBaseline&&!strategySource?':inventory-baseline':':K'+tempoK),
  ...(strategySource?.lineupDemand?{lineupDemand:strategySource.lineupDemand,requireExactLineup:true}:{}),
  selectLineup:(o,c,goal)=>select(o,routeCatalog(c),undefined,'lineup',goal),
  capacityAction:(o,c)=>{c=routeCatalog(c);const d=demandAt(o,c,controller?.memory||{},'capacity');
   const capacity=v=>capacityFromContract(o,c,prepareMarket(o,c,v));
   return strategySource?Promise.resolve(d).then(capacity):capacity(d);},
  async runPrep(args){
   const start=performance.now(),first=await args.port.observe();if(first.public.phase!=='PREP')return strategySource?strategySource.runDraft(args):draft.runPrep(args);
   strategySource?.beginPrep?.(first);
   const c=routeCatalog(args.catalog);
   if(!controller)controller=createSharedController({catalog:c,getDemand:demandAt,prepareDemand:prepareMarket,
    confirmField:options.inventoryBaseline&&!strategySource?(o,c)=>finalRuleRoster(o,c,routeLineup(o,c,options)).selectedUids:null,
    refineDecision:(o,c,d,decision)=>strategyGuard(o,d,services.nativeServicesLinear(o,c,d,decision)),
    onResult:(before,after,decision,memory)=>{
     services.onResult(before,after,decision);
     if(route==='kazimierz'&&!strategySource){
      if(decision.action.t==='g.refresh'||decision.action.t==='g.levelUp')delete memory.kazFrozenItems;
      if(decision.action.t==='g.freeze'&&!before.own.shop.frozen&&after.own.shop.frozen){
       const ids=before.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='item').map(s=>s.id);
       memory.kazFrozenItems={round:before.public.round,ids};
      }
     }
     recordRecruitResult(before,after,decision,memory,c);
     const live=assets(after).filter(p=>p.kind==='chess'),prior=new Set(assets(before).filter(p=>p.kind==='chess').map(p=>p.uid));
     memory.retainedAcquisitions=(memory.retainedAcquisitions||[]).filter(x=>x.round===after.public.round&&live.some(p=>p.uid===x.uid));
     if(decision.action.t==='g.buy'&&decision.purchaseRequest&&!decision.economic&&decision.purchaseRequest.acquire!=='pair')for(const p of live.filter(p=>!prior.has(p.uid)&&c.chess[p.id]?.baseId===decision.purchaseRequest.id))memory.retainedAcquisitions.push({uid:p.uid,round:after.public.round,purpose:decision.purchaseRequest.purpose});
     if(after.public.round<=3&&['PlanB','StudentB','StudentBReplay','PlanC','StudentC','StudentCReplay'].includes(process.env.OPENING544)){
      memory.openingTemps=(memory.openingTemps??[]).filter(x=>live.some(p=>p.uid===x.uid));
      if(decision.action.t==='g.buy'&&decision.purchaseRequest?.purpose==='transition')
       for(const p of live.filter(p=>!prior.has(p.uid)&&c.chess[p.id]?.baseId===decision.purchaseRequest.id))
        memory.openingTemps.push({uid:p.uid,round:after.public.round});
     }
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
     cache?.observe(before,after,decision);strategySource?.observe?.(before,after,decision);
     if(!strategySource||observeStrategy){observeKazBranch(after,c,options);observeGains(state,after);}
    }});
   const beforeStats=cache?.totals||{inferences:0,cacheHits:0,strategyMs:0};
   const result=await controller.runPrep({...args,rankShopDecision:strategySource?.rankShopDecision,fillBoard:services.bindFillBoard(args.fillBoard),onTrace:r=>args.onTrace?.({...r,policy:options.saleLifecycle201?'foundation-v201':'foundation-v199',round:r.beforeObservation.public.round,phase:'PREP',tempoK,preferredBranch:branch})});
   const final=await args.port.observe();
   if(strategySource&&!observes('final-lineup',final))return externalFinal(result,final,c);
   const best=finalRuleRoster(final,c,routeLineup(final,c,options)),demand=middlePlacementDemand(final,best.counts,tempoK,options);
   const prepActions={refreshes:controller.memory?.round===final.public.round?controller.memory.refreshes||0:0};
   observeStrategy?.('final-lineup',final,best.selectedUids,options.gainLedger?.round===final.public.round?options.gainLedger.count:undefined,prepActions);
   demand.productionIntent=productionIntent(final,c,best,demand);
   if(!strategySource&&tempoK===1&&!options.legacyK1Roster&&(route!=='sargon'||(options.sargonBuild??'precision-swift')==='precision-swift')){
    demand.requiredRosterUids=k1RosterCommitments(final,c,best.selectedUids,branch);
    demand.k1TierCommitments=k1TierCommitments(final,c,best.selectedUids,branch);
   }
   demand.mechanismRevision='v32';options.previousLeakBudget=demand.leakBudget;
   if(best.components?.foundation196)state.responsibility=readinessLedger197(state.responsibility,final,best.components.foundation196,{final:true});
   if(strategySource)return externalFinal(result,final,c,prepActions);
   const elapsedMs=performance.now()-start,stats=cache?.totals||beforeStats;
   return{...result,elapsedMs,settleFinalBench:!!options.inventoryBaseline&&args.maxActions==null,budget:{...result.budget,elapsedMs,exceededOriginal:elapsedMs>result.budget.originalMs,exceededHard:elapsedMs>result.budget.hardLimitMs},
    strategyInference:{...stats,roundInferences:stats.inferences-beforeStats.inferences,roundHits:stats.cacheHits-beforeStats.cacheHits,roundMs:stats.strategyMs-beforeStats.strategyMs},
    policy:'foundation-v199',preferredBranch:branch,actualBaseline:final.own.bandId===BRANCHES[branch]?branch:null,
    responsibilityAudit:state.responsibility,assessment:best,selectedUids:best.selectedUids,unmetNeeds:best.unmetNeeds,tempoK,
    freezeCheck:{status:final.own.shop.frozen?'retained':'unfrozen',owner:'linear-operations',pending:result.pending},
    placementRequest:{kind:'stronghold.operations.placement-request',v:1,selectedUids:best.selectedUids,demand,weights:demand.weights,leakBudget:demand.leakBudget,
     layoutIntent:{route,sharedDemand:lastDemand?{stageId:lastDemand.stageId,search:lastDemand.search,explanation:lastDemand.explanation}:null},feedback:{status:'unsupported'},informationMode:'online-visible'},informationMode:'online-visible'};
  }};
}




