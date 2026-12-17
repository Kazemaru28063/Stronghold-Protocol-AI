import {observeGains} from './mechanisms-v21.mjs';
import {capacityDecision} from './capacity-v26.mjs';
import {retainMergeGoal,followMergeGoal} from './long-plan-v21.mjs';
import {performance} from 'node:perf_hooks';
import {assets,localBondEvidence} from './identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {coverShopRetention} from '../operations-cover/baselines/cover-v82t.mjs';
import {finalRetention as originalFinalRetention} from './retention-v21.mjs';
const finalRetention=(o,c,options,last)=>o.own.shop.level<3?originalFinalRetention(o,c,options,last):coverShopRetention(o,c,{best:last?.assessment});
import {checkAction} from '../operations-cover/native-actions.mjs';
import {randomDecision} from '../operations-random/policy.mjs';
import {continuationAction,bindPlanGain} from '../operations-cover/baselines/economy-plan-v34.mjs';
import {routeCatalog} from './catalog.mjs';
import {routeDecision,routeLineup,routePlan,saleOptions,BRANCHES,VERSION} from './policy-v82t.mjs';
import {middlePlacementDemand} from './demand-v21.mjs';
import {BRANCH_ROUTE,resolveBranches} from './routes-v21.mjs';
export function createMidCoverActor({branch='pith',rng,tuning={}}){
 if(!BRANCHES[branch])throw Error('Unknown mid-cover branch '+branch);
 const state={branch,specialRefreshes:0,specialShopRound:-1,tuning:{competitionWeight:tuning.competitionWeight??.35,releaseIdleForeign:tuning.releaseIdleForeign===true,starterProgress:tuning.starterProgress===true,counterPlanning:tuning.counterPlanning!==false,developmentPlanning:tuning.developmentPlanning===true,...(tuning.tempoK===undefined?{}:{tempoK:tuning.tempoK})}};
 if(tuning.tempoK!==undefined&&(!Number.isFinite(tuning.tempoK)||tuning.tempoK<0||tuning.tempoK>1))throw Error('Invalid tempoK');
 if(tuning.tempoPreference!==undefined){if(tuning.tempoPreference!=='continuous-v1'||tuning.tempoK===undefined)throw Error('Invalid fixed tempo preference');state.tuning.tempoPreference=tuning.tempoPreference;}
 if(tuning.tempoMechanics!==undefined){if(!['layers-v1','route-v2'].includes(tuning.tempoMechanics)||tuning.tempoPreference!=='continuous-v1')throw Error('Invalid layer mechanics');state.tuning.tempoMechanics=tuning.tempoMechanics;state.tuning.layerCombatScale=tuning.layerCombatScale??1;if(!Number.isFinite(state.tuning.layerCombatScale)||state.tuning.layerCombatScale<0||state.tuning.layerCombatScale>2)throw Error('Invalid layer calibration scale');}
 if(tuning.promotionPlanning===true){if(tuning.tempoMechanics!=='route-v2')throw Error('Promotion planning requires route-v2');state.tuning.promotionPlanning=true;}
 if(tuning.rewardPlanning===true){if(!tuning.promotionPlanning||tuning.tempoMechanics!=='route-v2')throw Error('Reward planning requires promotion route-v2');state.tuning.rewardPlanning=true;}
 if(tuning.liquidityPlanning===true){if(tuning.tempoMechanics!=='route-v2')throw Error('Liquidity planning requires route-v2');state.tuning.liquidityPlanning=true;}
 if(tuning.liquidityMode!==undefined){if(!tuning.liquidityPlanning||!['all','tokens'].includes(tuning.liquidityMode))throw Error('Invalid liquidity mode');state.tuning.liquidityMode=tuning.liquidityMode;}
 if(tuning.familyDiscipline===true){if(tuning.tempoMechanics!=='route-v2')throw Error('Family discipline requires route-v2');state.tuning.familyDiscipline=true;state.tuning.steadExponent=tuning.steadExponent??2;state.tuning.pepeAccess=tuning.pepeAccess??'356';if(![1,2].includes(state.tuning.steadExponent)||!['356','556'].includes(state.tuning.pepeAccess))throw Error('Invalid bounded family preference');}
 for(const key of ['nativeBuffs','multiSaleUpgrade','compositionSafety','recoveryTiming','flexibleMerges','familyAcceleration'])if(tuning[key]===true){if(!tuning.familyDiscipline)throw Error('Native composition repair requires family discipline');state.tuning[key]=true;}
 if(tuning.counterExtrasScale!==undefined){if(!Number.isFinite(tuning.counterExtrasScale)||tuning.counterExtrasScale<0||tuning.counterExtrasScale>1)throw Error('Invalid counter confidence');state.tuning.counterExtrasScale=tuning.counterExtrasScale;}
 state.tuning.branch=branch;state.tuning.route=tuning.route||BRANCH_ROUTE[branch]||'mixed';
 if(!Number.isFinite(state.tuning.competitionWeight)||state.tuning.competitionWeight<0||state.tuning.competitionWeight>3)throw Error('Invalid bounded competition weight');
 return{version:VERSION+':'+branch+(state.tuning.counterPlanning?':universal-counters':':legacy-counter-off'),
  selectLineup(o,base){return routeLineup(o,routeCatalog(base),state.tuning).selectedUids;},
  capacityAction(o,base){const c=routeCatalog(base),best=routeLineup(o,c,state.tuning);return capacityDecision(o,c,{best,sales:saleOptions(o,c,best,state.tuning),options:state.tuning,reservedUids:state.longPlan?.reservedUids||[]});},
  async runPrep({port,catalog:base,fillBoard=()=>{},releaseBenchSummons=()=>{},resolveCapacity=()=>{},onTrace=()=>{},maxActions=56,timeLimitMs=17500,originalTimeLimitMs=3500,observeRule,coverSelectionAdapter}){
   const start=performance.now(),c=routeCatalog(base),ctx={...state,blocked:new Set(),refreshes:0,economyCycles:0},trace=[];let stopReason='action-limit',failed=0,carry=null,lastDecision=null;resolveBranches(c);const searchLimit=Math.max(0,timeLimitMs-250);
   for(let i=0;i<(maxActions>1?maxActions-1:maxActions)&&performance.now()-start<searchLimit;i++){
    let before=await port.observe();if(before.public.phase==='PREP'&&!before.own.hand.some(x=>!x)){await releaseBenchSummons();before=await port.observe();}if(state.tuning.tempoK!==undefined&&before.public.phase==='PREP'&&before.own.alive&&!before.own.ready&&before.own.temp.some(Boolean)){await resolveCapacity();before=await port.observe();}if(before.public.phase==='PREP'&&state.lastObservedRound!==before.public.round){state.tuning.previousOwnLeaks=Math.max(0,(before.own.stats?.leaks||0)-(state.cumulativeLeaks||0));state.cumulativeLeaks=before.own.stats?.leaks||0;state.lastObservedRound=before.public.round;}if(!before.own.alive||!['BAND_DRAFT','SP_DRAFT','PREP'].includes(before.public.phase)){stopReason='phase-or-death';break;}
    observeGains(state,before);ctx.tuning=state.tuning;ctx.actionsLeft=maxActions-i;let decision;
    if(carry){const action=continuationAction(carry.plan,before,c,carry.bindings);if(action?.t==='g.refresh'){
     // A funding sequence may have made a displayed core affordable. Native
     // legality alone does not justify erasing that newly executable option.
     const interrupted=carry.plan.kind;carry=null;decision=routeDecision(before,c,ctx);decision.continuationRevalidation={interrupted,next:decision.action,reason:'Recompare the visible shop after funding, before a destructive refresh.'};
    }else if(action)decision={action,reason:carry.reason,plan:carry.plan,continuing:true,assessment:routeLineup(before,c,state.tuning)};else carry=null;}
    decision??=routeDecision(before,c,ctx);if(!state.longPlan&&decision.deferredMerge)state.longPlan=retainMergeGoal(before,c,decision);decision=followMergeGoal(state,before,c,decision);lastDecision=decision;
    if(before.public.phase==='PREP'){
     observeRule?.(before,c,decision);
     if(coverSelectionAdapter&&!carry&&!state.longPlan&&!decision.deferredMerge&&!decision.plan)
      decision=await coverSelectionAdapter(before,c,decision);
    }
    if(!decision.action&&before.public.phase==='BAND_DRAFT'){decision={...decision,...randomDecision(before,c,rng,{allowStop:false}),degradation:'all-three-preferred-strategies-taken'};}
    if(!decision.action){stopReason=decision.reason;break;}
    if(performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
    if(decision.action.t==='g.equip'){const all=assets(before),it=all.find(p=>p.uid===decision.action.itemUid),target=all.find(p=>p.uid===decision.action.targetUid);if(it&&itemFinance(it.id,c)&&target?.items.length>=2){const safe=all.find(p=>p.kind==='chess'&&p.items.length<2);if(!safe){stopReason='no-safe-economic-consumable-recipient';break;}decision.action={...decision.action,targetUid:safe.uid};decision.reason+='；选择空装备位，避免消耗品销毁已穿装备';}}
    let result;try{result=await port.act(decision.action,{observationId:before.observationId,deadlineAt:start+timeLimitMs});}catch(error){stopReason=error.code||String(error);const row={policy:VERSION,round:before.public.round,phase:before.public.phase,action:decision.action,reason:decision.reason,native:{ok:false,code:stopReason},beforeObservation:before,afterObservation:null};trace.push(row);onTrace(row);break;}
    const row={policy:VERSION,preferredBranch:branch,actualBaseline:result.after.own.bandId===BRANCHES[branch]?branch:Object.keys(BRANCHES).find(k=>BRANCHES[k]===result.after.own.bandId)||null,round:before.public.round,phase:before.public.phase,action:decision.action,reason:decision.reason,candidates:decision.candidates,continuationRevalidation:decision.continuationRevalidation,tempoK:state.tuning.tempoK,bondRuleEvidence:localBondEvidence(before,c),tempo:decision.tempo,routePlan:decision.routePlan,refreshKind:decision.action.t==='g.refresh'?(before.own.bandId==='band_pepe'&&ctx.specialRefreshes>0?'pepe-directed':before.own.bandId==='band_duyaoy'&&ctx.refreshes<2?'yan-directed-expiring':'ordinary'):null,specialRefreshesBefore:ctx.specialRefreshes,unmetNeeds:decision.assessment.unmetNeeds,components:decision.assessment.components,longPlan:decision.longPlanStatus||state.longPlan,longPlanLog:state.longPlanLog,gainLedger:state.tuning.gainLedger,sequence:decision.plan?.kind||null,degradation:decision.degradation||null,native:result.nativeResult,beforeObservation:before,afterObservation:result.after,fundsBefore:before.own.funds,fundsAfter:result.after.own.funds};trace.push(row);onTrace(row);state.longPlanLog=null;
    // Strategy fallback is recorded, but never silently changes the fixed family route.
    if(result.nativeResult.uncertainCommit){stopReason='uncertain-native-commit-do-not-retry';break;}
    if(!result.nativeResult.ok){if(decision.longPlanStatus){state.longPlan=null;state.longPlanLog={round:before.public.round,reason:'native-rejected-plan-step'};}ctx.blocked.add(JSON.stringify(decision.action));carry=null;if(++failed>=2){stopReason='native-rejection-limit';break;}continue;}
    if(decision.action.t==='g.levelUp'&&result.after.own.bandId==='band_pepe'&&[2,4,6].includes(result.after.own.shop.level))ctx.specialRefreshes++;
    if(decision.action.t==='g.refresh'){if(ctx.refreshWasFunded){ctx.fundedRefreshes=(ctx.fundedRefreshes||0)+1;ctx.refreshWasFunded=false;}const ledger=state.tuning.searchLedger??={};const l=ledger[before.own.shop.level]??={rolls:0,rounds:[]};l.rolls++;if(!l.rounds.includes(before.public.round))l.rounds.push(before.public.round);ctx.refreshes++;ctx.specialShopRound=result.after.own.bandId==='band_pepe'&&ctx.specialRefreshes>0?before.public.round:-1;if(result.after.own.bandId==='band_pepe')ctx.specialRefreshes=Math.max(0,ctx.specialRefreshes-1);}
    observeGains(state,result.after);
    if(decision.plan){if(!decision.continuing&&decision.plan.kind.startsWith('economic-'))ctx.economyCycles++;if(!decision.continuing&&decision.plan.kind.startsWith('access-bank-'))ctx.bankCycles=(ctx.bankCycles||0)+1;if(!decision.continuing&&decision.plan.kind==='access-redeem-search'){ctx.redeemCycles=(ctx.redeemCycles||0)+1;ctx.refreshWasFunded=true;}const bindings=bindPlanGain(decision.plan.steps[0],before,result.after,carry?.bindings||{}),steps=decision.plan.steps.slice(1);carry=bindings&&steps.length?{plan:{...decision.plan,steps},bindings,reason:'连续原生操作：'+decision.reason.replace(/^连续原生操作：/,'')}:null;}else carry=null;
    state.specialRefreshes=ctx.specialRefreshes;
    state.specialShopRound=ctx.specialShopRound;
    if(result.after.public.phase==='PREP'&&!carry)await fillBoard();
    if(before.public.phase!=='PREP'){stopReason='one-draft-action';break;}
   }
   if(stopReason==='action-limit'&&performance.now()-start>=searchLimit)stopReason='time-limit';
   let final=await port.observe();observeGains(state,final);
   let freezeCheck={status:'not-applicable'};
   if(final.public.phase==='PREP'&&final.own.alive&&!final.own.ready){
    const retention=finalRetention(final,c,{...state.tuning,longPlan:state.longPlan},lastDecision);freezeCheck={...retention,status:retention.action?'pending':'satisfied'};
    if(retention.action&&trace.length<maxActions&&performance.now()-start<timeLimitMs-5){
     const before=final;try{const result=await port.act(retention.action,{observationId:before.observationId,deadlineAt:start+timeLimitMs});const row={policy:VERSION,round:before.public.round,phase:before.public.phase,action:retention.action,reason:'整备结束冻结检查：'+retention.reason,native:result.nativeResult,beforeObservation:before,afterObservation:result.after};trace.push(row);onTrace(row);final=result.after;freezeCheck.status=result.nativeResult.ok?'executed':'native-rejected';}catch(e){freezeCheck.status='not-run';freezeCheck.reason=e.code||String(e);}
    }else if(retention.action){freezeCheck.status='not-run';freezeCheck.reason='action-or-time-limit';}
   }
   const assessment=routeLineup(final,c,state.tuning),demand=middlePlacementDemand(final,assessment.counts,state.tuning.tempoK??0,state.tuning);state.tuning.previousLeakBudget=demand.leakBudget;
   const budget={originalMs:originalTimeLimitMs,hardLimitMs:timeLimitMs,elapsedMs:performance.now()-start,route:state.tuning.route,round:final.public.round};budget.exceededOriginal=budget.elapsedMs>originalTimeLimitMs;budget.exceededHard=budget.elapsedMs>timeLimitMs;budget.searchInterrupted=stopReason==='time-limit';
   return{policy:VERSION,preferredBranch:branch,actualBaseline:final.own.bandId===BRANCHES[branch]?branch:Object.keys(BRANCHES).find(k=>BRANCHES[k]===final.own.bandId)||null,actions:trace.length,trace,stopReason,freezeCheck,budget,elapsedMs:performance.now()-start,assessment,selectedUids:assessment.selectedUids,unmetNeeds:assessment.unmetNeeds,tempoK:state.tuning.tempoK,bondRuleEvidence:localBondEvidence(final,c),placementRequest:{kind:'stronghold.operations.placement-request',v:1,operationsCompletion:{stopReason,freezeCheck},selectedUids:assessment.selectedUids,leakBudget:demand.leakBudget,demand,weights:demand.weights,layoutIntent:routePlan(final,c,ctx),feedback:{status:'unsupported',zeroLeakSatisfied:'unknown'},informationMode:'online-visible'},informationMode:'online-visible',zeroLeakSatisfied:'unknown'};
  }
 };
}
