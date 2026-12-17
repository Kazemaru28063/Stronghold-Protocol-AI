import {performance} from 'node:perf_hooks';


export function createSharedControllerFactory({sharedDecision,recordSharedResult,requestDispositions}){
// getDemand receives the same player-visible observation as the native port.
// Route adapters inject economic dependencies; the sequence stays shared.
function createSharedController({getDemand,catalog,refineDecision,onResult}) {
  if(typeof getDemand!=='function')throw Error('A route demand provider is required');
  let memory={};
  return {
    get memory(){return memory;},
    async runPrep({port,maxActions=56,originalTimeLimitMs=3500,timeLimitMs=originalTimeLimitMs*5,onTrace=()=>{},fillBoard=()=>{},releaseBenchSummons=()=>{},resolveCapacity=()=>{},strategyAdapter=null}) {
      const start=performance.now(),trace=[];let stopReason='action-limit',last=null,lastDemand=null;
      for(let i=0;i<maxActions;i++) {
        if(performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
        let before=await port.observe();
        if(before.public.phase==='PREP'&&!before.own.hand.some(x=>!x)){await releaseBenchSummons();before=await port.observe();}
        if(before.public.phase==='PREP'&&before.own.temp.some(Boolean)){await resolveCapacity();before=await port.observe();}
        const rule=await getDemand(before,catalog,memory);
        const demand=strategyAdapter?await strategyAdapter(before,catalog,rule):rule;lastDemand=demand;
        if(performance.now()-start>=timeLimitMs){stopReason='time-limit';break;}
        last=sharedDecision(before,catalog,demand,memory);
        if(refineDecision)last=await refineDecision(before,catalog,demand,last);
        memory=last.state;
        if(!last.action){stopReason=last.reason;break;}
        let result;
        try{result=await port.act(last.action,{observationId:before.observationId,deadlineAt:start+timeLimitMs});}
        catch(error){stopReason=error.code||String(error);break;}
        const native=result.nativeResult;
        const compactDemand={...demand,cardValues:undefined,assessment:undefined,equipment:undefined,unitValues:undefined};
        const row={action:last.action,reason:last.reason,demand:compactDemand,requestDispositions:requestDispositions(before,catalog,demand,last),log:last.log,bridge:memory.bridge||null,
          economic:last.economic||null,funding:last.funding||null,acquisitionIntent:last.acquisitionIntent||null,itemPurchaseIntent:last.itemPurchaseIntent||null,pairCapacity:last.pairCapacity||null,beforeObservation:before,afterObservation:result.after,native};
        trace.push(row);onTrace(row);memory=recordSharedResult(last,native);
        if(native?.uncertainCommit){stopReason='uncertain-native-commit';break;}
        if(!native?.ok){stopReason='native-rejection';break;}
        if(onResult)await onResult(before,result.after,last,memory);
        if(result.after.public.phase==='PREP'&&!memory.trade)await fillBoard();
      }
      const elapsedMs=performance.now()-start;
      return {trace,stopReason,elapsedMs,actions:trace.length,pending:memory.bridge||memory.trade||null,
        stopDiagnostic:last?{veto:last.veto,legality:last.legality,requestedAction:last.requestedAction,bridge:memory.bridge,holdForStrength:lastDemand?.holdForStrength,gate:lastDemand?.search?.siracusaFiveGate}:null,unmet:last?.unmetSearch||null,degradation:last?.unsupported||last?.requestedAction||null,
        budget:{elapsedMs,originalMs:originalTimeLimitMs,hardLimitMs:timeLimitMs,exceededOriginal:elapsedMs>originalTimeLimitMs,exceededHard:elapsedMs>timeLimitMs,searchInterrupted:stopReason==='time-limit'},
        scope:'Shared PREP candidate via native port; no strength claim'};
    }
  };
}


return createSharedController;
}
