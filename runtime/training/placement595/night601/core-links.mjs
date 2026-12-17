import {signature} from '../../placement/environment.mjs';
// A relationship is a proposal, not a ban on alternative deployments.
// Resolve the adjacent slot before the raid, with the carry stationary.
export function hastePair(m){
 if(m.q.k!=='emperor'||!m.c.p.active.includes('kazimierzShip')||!(m.s.layers.kazimierzShip>=3))return null;
 const best=n=>m.s.roster.map((u,i)=>i).filter(i=>m.s.roster[i].name===n)
  .sort((a,b)=>Number(!!m.c.p.recs[b].isGolden)-Number(!!m.c.p.recs[a].isGolden))[0];
 const i=best('耀骑士临光'),j=best('玛恩纳');
 if(i==null||j==null)return null;
 const p=m.c.p;
 return {
  linked:d=>p.neighbor(d.operators,i)===j,
  distance(d,next){
   const xy=x=>x.operators[i].key.split(',').map(Number);
   const [r,c]=xy(d),[y,x]=xy(next);
   return Math.abs(r-y)+Math.abs(c-x);
  },
  options(d,sk){
   const seed=d.operators,out=[];
   // Prefer a turn or a free tile. A legal single swap is a fallback when boxed in.
   for(const swap of [false,true]){
    for(const pos of p.choices[i]){
     if(pos.key===seed[j].key)continue;
     const k=seed.findIndex(v=>v.key===pos.key);
     if((k>=0&&k!==i)!==swap)continue;
     const op=seed.slice();op[i]=pos;
     if(swap){
      if(sk.r.gravels.includes(k)||sk.r.support.includes(k)||sk.r.receivers.includes(k))continue;
      op[k]=p.choices[k].find(o=>o.key===seed[i].key&&o.dir===seed[k].dir);
      if(!op[k])continue;
     }
     if(p.neighbor(op,i)!==j||!sk.accepts(op))continue;
     out.push({d:m.make(op,d),name:'haste-carry'});
    }
    if(out.length)break;
   }
   return out;
  }
 };
}

// Pin the damage dealer. Give each of the first few layouts its own legal
// one-tile support option, then keep the originals for survival comparisons.
export function offerBossHaste(m,base,pool){
 if(!m.boss)return;
 const pair=hastePair(m);
 if(!pair)return;
 const preferred=[],old=pool.queue.slice();
 for(const x of old.slice(0,5)){
  const options=pair.linked(x.d)?[x]:pair.options(x.d,base.sk);
  const v=options.sort((a,b)=>pair.distance(x.d,a.d)-pair.distance(x.d,b.d))[0];
  if(v&&m.valid(v.d.operators))preferred.push(pool.editor.evalOne(v));
 }
 pool.haste=pair;
 if(!preferred.length)return;
 const buffered=[...preferred,...old];
 pool.queue=[...new Map(buffered.map(v=>[signature(v.d),v])).values()];
 for(const [k,i] of Object.entries(pool.picks))if(i>=0)pool.picks[k]=pool.queue.indexOf(old[i]);
 pool.picks.cold=0;
 pool.choose=pool.queue[0].d;
}

// At equal clears and surviving HP keep the buff. A materially safer
// alternative can still win. Never use a partly sampled alternative.
export function preferLinked(pair,candidates,ids,winner,lo,hi,rank){
 if(!pair||pair.linked(candidates[winner].d))return winner;
 const survival=i=>candidates[i].draws.slice(lo,hi).reduce((v,x)=>{
  v[0]+=x.row[0];v[1]=Math.min(v[1],x.row[1]);return v;
 },[0,Infinity]);
 const [wins,lp]=survival(winner);
 if(!wins)return winner;
 const tied=ids.filter(i=>{
  if(!pair.linked(candidates[i].d)||candidates[i].draws.length<hi)return false;
  const [w,h]=survival(i);
  return w===wins&&h>=lp;
 });
 return tied.length?rank(tied):winner;
}

// A white Lappland needs personal kills. Aim a variant across the actual
// intercept tiles. An elite can share the faction's kills, so leave her free.
export function finisher(m,sk,d){
 if(m.boss||m.q.k!=='chiave')return null;
 const i=m.s.roster.findIndex(u=>u.name==='荒芜拉普兰德');
 if(i<0||m.c.p.recs[i].isGolden)return null;
 const p=m.c.p,fp=m.c.ep.fp,seed=d.operators;
 const blocks=new Set(seed.filter((o,j)=>j!==i&&fp.profile(j,o,false).block>0).map(o=>o.key));
 const score=pos=>{
  const r=fp.profile(i,pos,false);
  return p.model.routes.reduce((v,x)=>v+(x.n||1)*x.tiles.reduce((w,k)=>w+
   // S3 drones roam the entire stage. Only the normal window differentiates tiles.
   (r.initial.has(k)?1+Number(blocks.has(k)):0),0)/Math.max(1,x.tiles.length),0);
 };
 let best=seed[i],top=score(best);
 for(const pos of p.choices[i]){
  if(seed.some((o,j)=>j!==i&&o.key===pos.key))continue;
  const val=score(pos);
  if(val<=top)continue;
  const op=seed.slice();op[i]=pos;
  if(sk.accepts(op)){best=pos;top=val}
 }
 if(best===seed[i])return null;
 const op=seed.slice();op[i]=best;
 return {d:m.make(op,d),name:'finisher'};
}
