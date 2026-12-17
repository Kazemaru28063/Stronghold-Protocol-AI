// Strategy-private timing. No economic executor or layout feedback is involved.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
function interpolate(k,rows){for(let i=1;i<rows.length;i++)if(k<=rows[i][0]){const [a,x]=rows[i-1],[b,y]=rows[i];return x+(y-x)*(k-a)/(b-a);}return rows.at(-1)[1];}
export function responsibility196(o,options={}){
 const k=clamp(Number.isFinite(options.tempoK)?options.tempoK:0,0,1),boss=o.public.bossRound||14,round=o.public.round;
 const solo=options.gameMode==='solo',requested=options.responsibilityInterval;
 if(requested&&(!Number.isFinite(requested.start)||!Number.isFinite(requested.end)||requested.start>requested.end))throw Error('Invalid responsibility interval');
 const axis=x=>1+(x-1)*Math.max(1,boss-1)/13;
 const start=solo?1:clamp(requested?.start??axis(interpolate(k,[[0,1],[.3,6],[.6,9],[1,12]])),1,boss);
 const end=solo?boss+1:clamp(requested?.end??axis(interpolate(k,[[0,8],[.3,10],[.6,13],[1,15]])),start,boss+1);
 const active=smooth(round-start+1)*(1-smooth(round-end)),after=smooth((round-end)/2),pre=1-smooth(round-start+1);
 // Narrower duties permit greater concentration; this is a demand, NOT a
 // claim that combat strength increases or a multiplier on reported results.
 const concentration=clamp(Math.sqrt(5/(end-start+1)),.65,1.5);
 return {k,start,end,round,boss,solo,phase:round>=boss?'boss':round<start?'prepare':round<=end?'cover':'catch-up',
  preparationDeadline:start,combat:1+active*concentration+.45*after,growth:round>=boss?0:.25+.9*pre+.25*active,
  cover:solo||round>=boss?0:active*concentration,catchUp:after,concentration,
  scope:'public timing preference; readiness is structural, actual effectiveness requires native combat'};
}
export function timingRecord196(previous,o,audit){
 const next=structuredClone(previous||{firstPreparedRound:null,rounds:[]});
 if(audit.structurallyReady&&next.firstPreparedRound===null)next.firstPreparedRound=o.public.round;
 const row={round:o.public.round,interval:audit.timing,prepared:audit.structurallyReady,scheme:audit.scheme,missing:audit.preparationMissing||audit.missing,
  ownLeaks:o.own.stats?.leaks??null,kind:'preparation observation; not combat success'};
 next.rounds=next.rounds.filter(x=>x.round!==row.round).concat(row);
 next.preparationOffset=next.firstPreparedRound===null?null:next.firstPreparedRound-audit.timing.start;
 return next;
}
