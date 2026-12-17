// Bounded displacement search. In-progress operators live in a pending queue,
// not in fictitious overlapping combat bodies. Only a complete unique board is
// returned. Rank sampling keeps every available rank possible, including worse
// choices; visit memory and explicit work limits guarantee termination.
export function sampleRank(length,random,{power=1.7,uniform=.04}={}){
 if(length<=1)return 0;
 if(random()<uniform)return Math.min(length-1,Math.floor(random()*length));
 const weights=Array.from({length},(_,i)=>1/Math.pow(i+1,power)),total=weights.reduce((a,b)=>a+b,0);let x=random()*total;
 for(let i=0;i<length;i++)if((x-=weights[i])<=0)return i;
 return length-1;
}
// Proposal scores are noisy. Near ties belong to one probability plateau;
// beyond it the numerical gap, rather than an arbitrary ordinal rank, matters.
export function scoreProbabilities(values,{power=1.7,uniform=.04,tolerance=2,scale=null}={}){
 if(!values.length)return [];
 const best=Math.max(...values),sorted=values.slice().sort((a,b)=>b-a),spread=best-sorted[Math.floor((sorted.length-1)/2)],width=Math.max(1,scale??spread*.15);
 const raw=values.map(v=>Number.isFinite(v)?1/Math.pow(1+Math.max(0,best-v-tolerance)/width,power):0),sum=raw.reduce((a,b)=>a+b,0);
 return raw.map(v=>(1-uniform)*(sum?v/sum:0)+uniform/values.length);
}
export function sampleScores(values,random,options={}){
 const probabilities=scoreProbabilities(values,options);let x=random();
 for(let i=0;i<probabilities.length;i++)if((x-=probabilities[i])<=0)return i;
 return Math.max(0,values.length-1);
}
export const partialSignature=l=>l.map(p=>p?p.key+':'+p.dir:'_').join('|');
export function ejectionMove(choices,start,unit,{random,rank,locked=new Map(),power=1.7,uniform=.04,maxSteps=start.length*4,maxAttempts=4,frequency=null,onStep=null,shouldStop=()=>false}={}){
 const legal=choices.map(xs=>new Set(xs.map(p=>p.key+':'+p.dir)));
 const valid=l=>l.every((p,i)=>p&&legal[i].has(p.key+':'+p.dir))&&new Set(l.map(p=>p.key)).size===l.length&&[...locked].every(([i,p])=>l[i].key===p.key&&l[i].dir===p.dir);
 if(locked.has(unit))return {layout:start,changed:false,steps:0,attempts:0,cycles:0,ranks:[]};
 const report={steps:0,attempts:0,cycles:0,ranks:[],displaced:0};
 for(let attempt=0;attempt<maxAttempts;attempt++){
  if(shouldStop())break;
  report.attempts++;const l=start.map(p=>({...p})),pending=[unit],seen=new Set(),vis=new Set();l[unit]=null;let failed=false;
  for(let step=0;pending.length&&step<maxSteps;step++){
   report.steps++;const i=pending.shift(),context=partialSignature(l)+'?'+pending.join(','),options=[];
   for(const pos of choices[i]){
    if(shouldStop())return {...report,layout:start,changed:false};
    if([...locked].some(([j,p])=>j!==i&&p.key===pos.key))continue;
    const visit=i+':'+pos.key+':'+pos.dir+':'+context;if(vis.has(visit))continue;
    const occupant=l.findIndex((p,j)=>j!==i&&p?.key===pos.key),next=l.slice();if(occupant>=0)next[occupant]=null;next[i]=pos;
    const state=partialSignature(next)+'?'+[...pending,...(occupant>=0?[occupant]:[])].join(',');
    if(seen.has(state)){report.cycles++;continue;}
    // A frequency penalty expires with this sweep's context, not permanently.
    const value=rank(next,i,pos)-(frequency?.get(i+':'+pos.key+':'+pos.dir)||0)*.35;
    if(Number.isFinite(value))options.push({pos,occupant,next,state,visit,value});
   }
   if(!options.length){failed=true;break;}
   options.sort((a,b)=>b.value-a.value);const at=sampleScores(options.map(x=>x.value),random,{power,uniform}),x=options[at];
   report.ranks.push(at);vis.add(x.visit);seen.add(x.state);l.splice(0,l.length,...x.next);
   if(x.occupant>=0&&!pending.includes(x.occupant)){pending.push(x.occupant);report.displaced++;}
   const k=i+':'+x.pos.key+':'+x.pos.dir;frequency?.set(k,(frequency.get(k)||0)+1);onStep?.({unit:i,rank:at,pending:pending.slice(),layout:l});
  }
  if(!failed&&!pending.length&&valid(l))return {...report,layout:l,changed:partialSignature(l)!==partialSignature(start)};
 }
 return {...report,layout:start,changed:false};
}
