import {refreshAudit197} from '../operations-alliance/refresh-audit-v197.mjs';
import {finalReserve,missingCarry588} from './final-reserve.mjs';
import {performance} from 'node:perf_hooks';
import {sharedDecision,recordSharedResult} from './planner.mjs';
import {requestDispositions} from './dispositions.mjs';

// The guard prevents runaway loops. It is not a game rule. A financed
// boss-round purchase can require several native sales followed by a reward.
// An explicit caller cap always wins, and the time limit remains unchanged.
export function prepGuard588(maxActions,phase,full=false){
  if(maxActions!=null)return maxActions;
  return full && phase?.round >= (phase?.bossRound??14) ? 80 : 56;
}

// getDemand receives the same player-visible observation as the native port.
// This is opt-in: no existing actor, baseline or placement is replaced.
export function createSharedController({getDemand,catalog,refineDecision,onResult,prepareDemand,confirmField}) {
  if(typeof getDemand!=='function')throw Error('A route demand provider is required');
  let memory={};
  return {
    get memory(){return memory;},
    async runPrep({port,benchOrder,maxActions,originalTimeLimitMs=3500,timeLimitMs=originalTimeLimitMs*5,onTrace=()=>{},fillBoard=()=>{},releaseBenchSummons=()=>{},resolveCapacity=()=>{},strategyAdapter=null,rankShopDecision=null}) {
      const start=performance.now(),trace=[],refreshAudits=[];let stopReason='action-limit',last=null,closing=false;
      // Keep explicit caller limits exact. With the normal loop guard only,
      // allow one already-funded shop action after the final liquidation.
      let cap=maxActions??56;
      for(let i=0;i<cap||i===cap&&maxActions==null&&closing&&process.env.BOSS588==='1'&&trace.at(-1)?.action?.t==='g.sell';i++) {
        if(performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
        let before=await port.observe();
        if(i===0){
          // Do not strand a last-round purchase halfway through fundraising.
          // Only lift the default loop guard. Explicit limits and the wall
          // clock still take precedence, including an explicit opt-out.
          const enabled=process.env.SP_LATE_GUARD==='1'||(process.env.SP_LATE_GUARD==null&&
            Number(process.env.SP_REV560)>=27&&before.public.round===(before.public.hiddenRound??15));
          cap=prepGuard588(maxActions,before.public,process.env.BOSS588==='1'&&enabled);
        }
        if(before.public.phase==='PREP'&&!before.own.hand.some(x=>!x)){await releaseBenchSummons();before=await port.observe();}
        if(before.public.phase==='PREP'&&before.own.temp.some(Boolean)){await resolveCapacity();before=await port.observe();}
        const rule=await getDemand(before,catalog,memory);
        const inferred=strategyAdapter?await strategyAdapter(before,catalog,rule):rule;
        let demand=prepareDemand?prepareDemand(before,catalog,inferred):inferred;
        if(performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
        if(closing)demand=finalReserve(before,catalog,demand,confirmField(before,catalog));
        last=sharedDecision(before,catalog,demand,memory);
        if(rankShopDecision){
          const result=await rankShopDecision(before,catalog,demand,last,memory,alternate=>sharedDecision(before,catalog,alternate,memory));
          if(result){demand=result.demand;last=result.decision;}
        }
        if(refineDecision)last=await refineDecision(before,catalog,demand,last);
        // Use the same budget, port, and purchase policy for one last pass.
        // Do not carry an unfunded order into a non-existent next round.
        const terminalStop=!last.action&&last.unmetSearch||last.action?.t==='g.freeze'&&!before.own.shop.frozen&&last.acquisitionGoal;
        // Price visible income before a late paid reveal exhausts its funding.
        // Releasing the reserve early is justified only by an executable trade.
        const lateIncome=before.public.round===(before.public.hiddenRound??15)&&demand.economy?.cycleIncome&&
          !before.own.shop.freeRefreshes&&before.own.funds<=2&&(last.action?.t==='g.refresh'||last.refreshFunding);
        if(!closing&&confirmField&&(terminalStop||lateIncome)&&!last.veto&&!last.requestedAction&&
           (before.public.round===(before.public.hiddenRound??15)||missingCarry588(before,catalog))&&!last.state.bridge&&!last.state.trade){
          const final=finalReserve(before,catalog,demand,confirmField(before,catalog));
          if(final.closeout){
            const next=sharedDecision(before,catalog,final,memory);
            if(terminalStop||next.action?.t==='g.buy'||next.exchangeQuote||next.acquisitionGoal?.t==='g.buy'){
              closing=true; demand=final;last=next;
              if(refineDecision)last=await refineDecision(before,catalog,demand,last);
            }
          }
        }
        // A sale here can otherwise preempt the last economic transaction.
        // Only retire a package after normal and closeout services both yield.
        if(!last.action&&!last.veto&&!last.requestedAction&&refineDecision&&
           demand.equipment?.transfer?.finalPackage&&before.public.round===(before.public.hiddenRound??15)){
          last=await refineDecision(before,catalog,{...demand,finishPackage:true},last);
        }
        if(closing&&performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
        if(i>=cap&&(!['g.buy','g.refresh'].includes(last.action?.t)||before.own.funds<1))break;
        benchOrder?.capture(before,demand);
        memory=last.state;refreshAudits.push(refreshAudit197(before,catalog,demand,last));
        if(!last.action){
          // The deployment adapter owns all moves. Try a joint owner/summon
          // placement only for a blocked, already affordable transaction.
          const req=last.requestedAction;
          if((req?.t==='g.reward'||req?.t==='g.buy'&&before.own.shop.slots[req.slot]?.price<=before.own.funds)&&
             before.own.hand.every(Boolean)&&before.own.hand.some(p=>p?.kind==='token')&&
             i+1<cap&&performance.now()-start<timeLimitMs&&await releaseBenchSummons({relocate:true}))continue;
          stopReason=last.reason;break;
        }
        let result;
        try{result=await port.act(last.action,{observationId:before.observationId,deadlineAt:start+timeLimitMs});}
        catch(error){stopReason=error.code||String(error);break;}
        const native=result.nativeResult;
        const compactDemand={...demand,cardValues:undefined,assessment:undefined,equipment:undefined,unitValues:undefined};
        const settlement=last.pageOrder;
        const row={action:last.action,reason:last.reason,demand:compactDemand,requestDispositions:requestDispositions(before,catalog,demand,last),log:last.log,bridge:memory.bridge||null,
          ...(settlement?{pageSettlement:{targetTier:settlement.targetTier,upgradeNow:settlement.advance,now:settlement.now,later:settlement.later}}:{}),
          economic:last.economic||null,funding:last.funding||null,acquisitionIntent:last.acquisitionIntent||null,itemPurchaseIntent:last.itemPurchaseIntent||null,pairCapacity:last.pairCapacity||null,beforeObservation:before,afterObservation:result.after,native};
        trace.push(row);onTrace(row);memory=recordSharedResult(last,native);
        if(i>=cap&&native?.ok)stopReason='末轮完成已筹资的最后一笔花费';
        if(native?.uncertainCommit){stopReason='uncertain-native-commit';break;}
        if(!native?.ok){stopReason='native-rejection';break;}
        if(onResult)await onResult(before,result.after,last,memory);
        if(result.after.public.phase==='PREP'&&!memory.trade)await fillBoard();
        if(!memory.trade&&!memory.bridge)benchOrder?.afterStep(last.action,start+timeLimitMs);
      }
      if(['time-limit','action-limit'].includes(stopReason))refreshAudits.push({kind:'budget-interruption',terminalReason:stopReason,action:null,scope:'no extra inference after budget ended'});
      const elapsedMs=performance.now()-start;
      return {trace,refreshAudits,stopReason,elapsedMs,actions:trace.length,pending:memory.bridge||memory.trade||null,
        unmet:last?.unmetSearch||null,degradation:last?.unsupported||last?.requestedAction||null,
        budget:{elapsedMs,originalMs:originalTimeLimitMs,hardLimitMs:timeLimitMs,exceededOriginal:elapsedMs>originalTimeLimitMs,exceededHard:elapsedMs>timeLimitMs,searchInterrupted:stopReason==='time-limit'},
        scope:'Shared PREP candidate via native port; no strength claim'};
    }
  };
}

