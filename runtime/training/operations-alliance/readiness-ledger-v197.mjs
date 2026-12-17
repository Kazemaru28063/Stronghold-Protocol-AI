// Diagnostic ledger only. It does not change strategy, economics or placement.
export function readinessLedger197(previous,o,audit,{final=false}={}){
 const next=structuredClone(previous||{firstObservedReadyRound:null,firstPreparedRound:null,observedRounds:[],rounds:[]});
 const ready=!!audit.structurallyReady,round=o.public.round;
 if(ready&&next.firstObservedReadyRound===null)next.firstObservedReadyRound=round;
 const old=next.observedRounds.find(x=>x.round===round);
 next.observedRounds=next.observedRounds.filter(x=>x.round!==round).concat({round,everReady:ready||!!old?.everReady,lastObservedReady:ready});
 if(final){
  if(ready&&next.firstPreparedRound===null)next.firstPreparedRound=round;
  next.rounds=next.rounds.filter(x=>x.round!==round).concat({round,interval:audit.timing,prepared:ready,scheme:audit.scheme,
   missing:audit.preparationMissing||audit.missing,ownLeaks:o.own.stats?.leaks??null,
   kind:'final selected roster structural readiness; not combat success'});
 }
 next.preparationOffset=next.firstPreparedRound===null?null:next.firstPreparedRound-audit.timing.start;
 next.scope='Intermediate hypothetical/temporary rosters do not establish the preparation deadline. Actual coverage requires settled native battles.';
 return next;
}
