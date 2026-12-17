import {relocateMany} from './strategy-repair.mjs';

// Each proposal moves one operator towards a different opening. Agreement of
// independent heads orders the trials. The public native fight decides whether to keep one.
export function spliceOpenings(c,roots,headLayouts,limit){
 const moves=[],seen=new Set();
 const key=p=>p.key+':'+p.dir;
 for(const [rootIndex,root] of roots.entries()){
  const suggestions=root.map((pos,i)=>{
   const options=new Map();
   for(const other of headLayouts){const q=other[i],k=key(q);if(k===key(pos))continue;
    const v=options.get(k)??{q,votes:0};v.votes++;options.set(k,v);
   }
   return [...options.values()].map(v=>({...v,i,facing:v.q.key===pos.key}));
  }).flat().sort((a,b)=>b.votes-a.votes||Number(b.facing)-Number(a.facing)||a.i-b.i);
  for(const [rank,s]of suggestions.entries())moves.push({rank,rootIndex,root,s});
 }
 const out=[];
 for(const {root,s}of moves.sort((a,b)=>a.rank-b.rank||a.rootIndex-b.rootIndex)){
  const trial=relocateMany(c.p,root,[{unit:s.i,pos:s.q}]);
  if(!trial||!c.ep.admissible(trial)||!c.contract.valid(trial))continue;
  const k=trial.map(key).join('|');if(seen.has(k))continue;seen.add(k);out.push(trial);
  if(out.length>=limit)break;
 }
 return out;
}
