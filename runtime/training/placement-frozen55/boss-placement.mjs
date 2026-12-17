// Deterministic proposals + full native team rehearsals. No learned weights,
// held-out outcome, named map arrangement or enemy-stat edits.
import {defaultLayout,signature,dirs,rng,data} from './environment.mjs';
import {completeDeployment} from './deployment.mjs';
import {operatorLayout} from './prep-summons.mjs';
import {bossProblem,projectBossSeat} from './boss-geometry.mjs';
import {evaluateBoss} from './boss-environment.mjs';
import {bossNativeGuard} from './boss-native-guard.mjs';
import {bossMidfightRepair} from './boss-midfight-repair.mjs';
import {leafFirstSeeds} from './leaf-first.mjs';
import assert from 'node:assert/strict';
const mean=rs=>({score:rs.reduce((n,r)=>n+r.score,0)/rs.length,wins:rs.filter(r=>r.victory).length/rs.length,
 time:rs.reduce((n,r)=>n+r.time,0)/rs.length,lp:rs.reduce((n,r)=>n+r.lpRemaining,0)/rs.length,damage:rs.reduce((n,r)=>n+r.damageFraction,0)/rs.length});

function proxyRepair(ep,base,{passes=1,seed=1}={}){
 let l=structuredClone(base),v=ep.score(l);const random=rng(seed),start=Math.floor(random()*l.length),order=[...l.keys()];order.push(...order.splice(0,start));
 for(let pass=0;pass<passes;pass++)for(const i of order){
  const taken=new Set(l.filter((_,j)=>j!==i).map(x=>x.key));
  for(const pos of ep.p.choices[i])if(!taken.has(pos.key)){
   const next=l.slice();next[i]=pos;const q=ep.score(next);if(q>v+1e-8){l=next;v=q;}
  }
 }
 return l;
}

export function bossPlacement(s,{budget='standard',searchSeeds=[3011101,3011103],checkSeeds=[3021201,3021203,3021205,3021207,3021209,3021211,3021213,3021215],fixedSeats=[],incumbent=null}={}){
 for(const i of fixedSeats){assert.ok(Number.isInteger(i)&&i>=0&&i<s.team.length,'Invalid fixed seat');assert.ok(incumbent?.[i],'A fixed partner needs its actual supplied deployment');}
 const random=rng(31597),base=s.team.map((_,i)=>incumbent?.[i]||completeDeployment(projectBossSeat(s,i),defaultLayout(projectBossSeat(s,i)))),eps=base.map((d,i)=>bossProblem(s,i,operatorLayout(d))),counts=budget==='quick'?6:12;
 const candidates=eps.map((ep,seat)=>{
  if(fixedSeats.includes(seat))return [base[seat]];
  const b=operatorLayout(base[seat]),inputs=[b,defaultLayout(projectBossSeat(s,seat))];
  // The single-target inheritance ranking is separate from crowd terminals.
  ep.terminalRanking=layout=>ep.members.map(i=>{
   const pr=ep.fp.sources[i].pr,a=ep.fp.profile(i,layout[i],false),z=ep.fp.profile(i,layout[i],false,{atkFinal:1000,blockCnt:3});
   const mult=pr.allInRange||pr.hitAllBlocked?2.5:Math.max(1,pr.maxTargets||1,pr.splashRadius>0?1.7:1,pr.chain?1.7:1),support=pr.auraRatio>0;
   return {i,value:support?0:Math.max(0,((z.offDps-a.offDps)*(1-z.uptime)+(z.onDps-a.onDps)*z.uptime)/mult),support,control:z.control,air:z.baseAir||z.skillAir,crowd:1,targets:1};
  }).sort((a,b)=>b.value-a.value);
  if(ep.members.length>=3){
   inputs.push(...leafFirstSeeds(ep,b,12));
   const ordinaryRank=ep.terminalRanking;
   for(const i of ep.members.filter(i=>!(ep.fp.sources[i].pr.auraRatio>0))){
    ep.terminalRanking=layout=>ordinaryRank(layout).map(r=>({...r,value:r.i===i?1e9:r.support?0:1e6})).sort((a,b)=>b.value-a.value);
    inputs.push(...leafFirstSeeds(ep,b,3));
   }
   ep.terminalRanking=ordinaryRank;
  }
  const legal=inputs.filter(l=>ep.admissible(l));
  if(!legal.length)throw Error('No connected BOSS devour tree can be embedded on this half');
  const proposals=[...legal];for(let i=0;i<Math.min(5,legal.length);i++)proposals.push(proxyRepair(ep,legal[i],{passes:2,seed:173+i*131}));
  // General restarts cover different medical/carry lanes without map templates.
  for(let trial=0;trial<(budget==='quick'?3:7);trial++){
   const l=structuredClone(legal[trial%legal.length]);
   for(let j=0;j<Math.min(3,l.length);j++){
    const i=Math.floor(random()*l.length),taken=new Set(l.filter((_,k)=>k!==i).map(x=>x.key)),options=ep.p.choices[i].filter(x=>!taken.has(x.key));
    if(options.length){const next=l.slice();next[i]=options[Math.floor(random()*options.length)];if(ep.admissible(next))l[i]=next[i];}
   }
   proposals.push(proxyRepair(ep,l,{passes:1,seed:900+trial}));
  }
  const unique=[...new Map(proposals.map(l=>[signature(l),l])).values()].filter(l=>ep.admissible(l));
  const ranked=unique.map(l=>({l,value:ep.score(l)})).sort((a,b)=>b.value-a.value),retained=[],byLeaf=new Set();
  // A warmup/phase heuristic may misrank a kit. Keep different tactical leaves
  // for the full native fight, rather than retaining twelve similar chains.
  for(const q of ranked){const a=ep.analyze(q.l),key=a.units.map((u,i)=>({i,n:u.devour.ancestors.length})).filter(u=>ep.members.includes(u.i)&&!(ep.fp.sources[u.i].pr.auraRatio>0)).sort((a,b)=>b.n-a.n)[0]?.i??'no-tree';if(!byLeaf.has(key)){retained.push(q);byLeaf.add(key);}if(retained.length>=Math.ceil(counts/2))break;}
  for(const q of ranked)if(!retained.includes(q)&&retained.length<counts)retained.push(q);
  return retained.map(x=>completeDeployment(projectBossSeat(s,seat),x.l));
 });
 const cache=new Map(),invalidNative=[];let simulations=0;
 const test=(ds,seeds=searchSeeds)=>{
  const key=seeds.join(',')+';'+ds.map(signature).join(' / ');if(cache.has(key))return cache.get(key);
  let v;try{const rs=seeds.map(seed=>{simulations++;return evaluateBoss(s,ds,seed);});v=mean(rs);}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;if(invalidNative.length<3)invalidNative.push({message:e.message,details:e.nativeDetails,deployments:ds});v={score:-Infinity,wins:0,invalid:true};}cache.set(key,v);return v;
 };
 const all=[];let best=base.map((d,i)=>fixedSeats.includes(i)||eps[i].admissible(operatorLayout(d))?d:candidates[i][0]);let value=test(best);all.push({d:best,v:value});
 const accept=ds=>{const v=test(ds);all.push({d:ds,v});if(v.score>value.score+1e-8){best=ds;value=v;return true;}return false;};
 // Every changed half is judged with the same real partner, not scored alone.
 for(let pass=0;pass<2;pass++)for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat))for(const d of candidates[seat]){const next=best.slice();next[seat]=d;accept(next);}
 // Enumerate all four facings after selecting team positions. A heuristic cannot
 // exclude a strictly better firing direction (the earlier Archet failure).
 for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat))for(let i=0;i<s.team[seat].roster.length;i++)for(const dir of dirs){
  const layout=operatorLayout(best[seat]).slice();if(layout[i].dir===dir)continue;layout[i]={...layout[i],dir};if(!eps[seat].admissible(layout))continue;
  const next=best.slice();next[seat]=completeDeployment(projectBossSeat(s,seat),layout);accept(next);
 }
 // Search seeds and cross-check seeds are private construction inputs. Reporting
 // seeds live only in the audit runner, never in this API.
 const finalists=[...new Map(all.filter(x=>!x.v.invalid).sort((a,b)=>b.v.score-a.v.score).map(x=>[x.d.map(signature).join('/'),x])).values()].slice(0,budget==='quick'?3:5);
 if(!finalists.length)throw Error('No error-free native BOSS candidate. '+invalidNative[0]?.message);
 const baseCheck=test(base,checkSeeds);
 let chosen=finalists[0],checked=test(chosen.d,checkSeeds),combined=(chosen.v.score+checked.score)/2;
 for(const x of finalists.slice(1)){const v=test(x.d,checkSeeds),q=(x.v.score+v.score)/2;if(q>combined+1e-8){chosen=x;checked=v;combined=q;}}
 if(base.every((d,i)=>fixedSeats.includes(i)||eps[i].admissible(operatorLayout(d)))&&checked.score<baseCheck.score-1e-8){chosen={d:base,v:test(base)};checked=baseCheck;}
 const analyses=chosen.d.map((d,i)=>eps[i].analyze(operatorLayout(d)));
 const result={revision:'boss-placement-4',deployments:chosen.d,deployment:chosen.d[0],analyses,analysis:analyses[0],simulations,
  selection:chosen.v,check:checked,search:{searchSeeds,checkSeeds,counts:candidates.map(x=>x.length),fixedSeats,invalidNative,objective:'Native boss victory, retained team LP, clear time; battle layers disabled.'}};
 return bossMidfightRepair(s,bossNativeGuard(s,result,eps,{budget,fixedSeats}),{fixedSeats});
}
