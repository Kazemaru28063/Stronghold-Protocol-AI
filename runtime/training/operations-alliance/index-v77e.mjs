import {createAllianceActor as unchanged} from './index-v40.mjs';
import {observeKazBranch} from './kaz-branch-v46.mjs';
import {createAllianceActor as legacy} from './index-v26.mjs';
import {routeCatalog} from './catalog.mjs';
import {routeLineup,saleOptions} from './policy-selector-v76.mjs';
import {capacityDecision} from './capacity-v71.mjs';
import {BRANCH_ROUTE,BRANCHES} from './routes-v46.mjs';
import {middlePlacementDemand} from './demand-v74.mjs';
import {observeGains} from './mechanisms-v21.mjs';
import {buildRouteDemand} from '../operations-shared-v77e/route-demand.mjs';
import {maintainPairPipeline} from '../operations-shared-v77e/pair-pipeline.mjs';
import {applyConstructionPlan} from '../operations-shared-v77e/construction.mjs';
import {createSharedController} from '../operations-shared-v77e/controller.mjs';
import {nativeServices} from '../operations-shared-v77e/native-services.mjs';
import {strategyGuard} from '../operations-shared-v77e/strategy-guard.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {equipmentPolicy} from '../operations-shared-v77e/item-risk.mjs';
import {recordRecruitResult,filterRecruitRequests} from '../operations-shared-v77e/recruit-items.mjs';
import {performance} from 'node:perf_hooks';
export {fixedSetupPreference,fixedTeamSetupPreference} from './setup-fixed-v46.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './routes-v46.mjs';

export function createAllianceActor({branch='russell',route=BRANCH_ROUTE[branch]||'mixed',tempoK=0,rng,tuning={}}={}) {
  if(route!=='kazimierz'||tempoK===0)return unchanged({branch,route,tempoK,rng,tuning});
  const original=legacy({branch,route,tempoK,rng,tuning});
  if(tempoK===0)return original;
  const options={competitionWeight:.65,counterPlanning:true,counterExtrasScale:.25,developmentPlanning:true,tempoPreference:'continuous-v1',tempoMechanics:'route-v2',promotionPlanning:true,rewardPlanning:true,liquidityPlanning:true,liquidityMode:'tokens',familyDiscipline:true,steadExponent:2,pepeAccess:'356',nativeBuffs:true,multiSaleUpgrade:true,compositionSafety:true,recoveryTiming:true,flexibleMerges:true,...tuning,tempoK,route,branch};
  const state={tuning:options};let controller=null,context=null,protectedUids=[];
  const capacity=(o,c,{incomingId}={})=>{const best=context?.observationId===o.observationId?context.best:routeLineup(o,c,options);
    const incomingHeld=incomingId?['board','hand','temp'].flatMap(z=>o.own[z]||[]).filter(p=>p?.kind==='chess'&&c.chess[p.id]?.baseId===incomingId).map(p=>p.uid):[];
    return capacityDecision(o,c,{best,options,sales:saleOptions(o,c,best,options),reservedUids:[...protectedUids,...incomingHeld]});};
  return {version:'shared-operations-'+(tuning.experimentVersion||'v77e')+':'+route+':K'+tempoK,
    selectLineup:(o,c)=>routeLineup(o,routeCatalog(c),options).selectedUids,
    capacityAction:(o,c)=>capacity(o,routeCatalog(c)),
    async runPrep(args){
      const started=performance.now();
      const o=await args.port.observe();
      if(o.public.phase!=='PREP')return original.runPrep(args); // Draft only: no legacy PREP ranking or finalRetention.
      const c=routeCatalog(args.catalog);
      if(!controller)controller=createSharedController({catalog:c,
        getDemand:(o,c,memory)=>{
          if(state.round!==o.public.round){options.previousOwnLeaks=Math.max(0,(o.own.stats?.leaks||0)-(state.leaks||0));state.leaks=o.own.stats?.leaks||0;state.round=o.public.round;}
          observeKazBranch(o,c,options);
          observeGains(state,o);
          const clean=memory.round===o.public.round?memory:{...memory,refreshes:0,transitionBuys:0,counterBuys:0,chiaveRoundTriggers:0};
          context={...buildRouteDemand(o,c,options,clean),observationId:o.observationId};applyConstructionPlan(o,c,context,clean);maintainPairPipeline(o,c,context,options,clean);context.demand.equipmentPolicy=equipmentPolicy(o,c,context.demand,context.profile,options);filterRecruitRequests(o,c,context.demand,context,clean);return context.demand;
        },
        refineDecision:(o,c,d,last)=>{protectedUids=[...(last.state.bridge?.heldUids||[]),...(d.economy.protectedStructureUids||[])];return strategyGuard(o,d,nativeServices(o,c,d,last,{...context,capacity:request=>capacity(o,c,request)}));},
        onResult:(before,after,decision,memory)=>{
          // Do not let a stock-return service erase a just-purchased repair
          // merely because the purchase-only request disappears when held.
          const pieces=o=>['board','hand','temp'].flatMap(z=>o.own[z]||[]).filter(p=>p?.kind==='chess');
          recordRecruitResult(before,after,decision,memory,c);
          const live=pieces(after),prior=new Set(pieces(before).map(p=>p.uid));
          memory.retainedAcquisitions=(memory.retainedAcquisitions||[]).filter(x=>x.round===after.public.round&&live.some(p=>p.uid===x.uid));
          if(decision.action.t==='g.buy'&&decision.purchaseRequest&&!decision.economic)for(const p of live.filter(p=>!prior.has(p.uid)&&c.chess[p.id]?.baseId===decision.purchaseRequest.id))memory.retainedAcquisitions.push({uid:p.uid,round:after.public.round,purpose:decision.purchaseRequest.purpose});
          memory.bankAcquisitions=(memory.bankAcquisitions||[]).filter(x=>x.round===after.public.round&&live.some(p=>p.uid===x.uid));
          if(decision.action.t==='g.buy'&&decision.economic?.mode==='hold')for(const p of live.filter(p=>!prior.has(p.uid)))memory.bankAcquisitions.push({uid:p.uid,round:after.public.round});
          protectedUids=[...new Set([...protectedUids,...memory.retainedAcquisitions.map(x=>x.uid)])];
          if(memory.bridge){memory.bridge.heldUids=(normalGroups(after,c).get(memory.bridge.id)||[]).map(p=>p.uid);protectedUids=[...new Set([...memory.bridge.heldUids,...(context?.demand.economy.protectedStructureUids||[]),...memory.retainedAcquisitions.map(x=>x.uid)])];}
          if(after.own.bandId==='band_pepe'){
            if(decision.action.t==='g.levelUp'&&[2,4,6].includes(after.own.shop.level))memory.specialRefreshes=(memory.specialRefreshes||0)+1;
            if(decision.action.t==='g.refresh')memory.specialRefreshes=Math.max(0,(memory.specialRefreshes||0)-1);
          }
          if(decision.action.t==='g.refresh'){
            memory.totalRefreshes=(memory.totalRefreshes||0)+1;
            if(after.own.bandId==='band_chiave'&&memory.totalRefreshes%6===0)memory.chiaveRoundTriggers=(memory.chiaveRoundTriggers||0)+1;
          }
          observeKazBranch(after,c,options);
          observeGains(state,after);
        }});
      const result=await controller.runPrep({...args,onTrace:row=>args.onTrace?.({...row,policy:'shared-operations-v77e',round:row.beforeObservation.public.round,phase:'PREP',tempoK,preferredBranch:branch})});
      const final=await args.port.observe(),best=routeLineup(final,c,options),demand=middlePlacementDemand(final,best.counts,tempoK,options);
      demand.mechanismRevision='v32';
      options.previousLeakBudget=demand.leakBudget;
      const elapsedMs=performance.now()-started,budget={...result.budget,elapsedMs,exceededOriginal:elapsedMs>result.budget.originalMs,exceededHard:elapsedMs>result.budget.hardLimitMs};
      return{...result,loopElapsedMs:result.elapsedMs,elapsedMs,budget,policy:'shared-operations-v77e',preferredBranch:branch,actualBaseline:final.own.bandId===BRANCHES[branch]?branch:null,
        assessment:best,selectedUids:best.selectedUids,unmetNeeds:best.unmetNeeds,tempoK,
        freezeCheck:{status:final.own.shop.frozen?'retained':'unfrozen',owner:'shared-only',pending:result.pending},
        placementRequest:{kind:'stronghold.operations.placement-request',v:1,selectedUids:best.selectedUids,demand,weights:demand.weights,leakBudget:demand.leakBudget,
          layoutIntent:{route,sharedDemand:context?.demand},feedback:{status:'unsupported',zeroLeakSatisfied:'unknown'},informationMode:'online-visible'},informationMode:'online-visible'};
    }
  };
}



