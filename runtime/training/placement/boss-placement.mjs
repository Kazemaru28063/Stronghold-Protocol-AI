import {harmony558Proposals} from './boss-harmony558.mjs';
import {nextPrep556,safeFollowup556} from './next-prep556.mjs';
import {clem556Proposals} from './boss-clem556.mjs';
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
import {connectedBossStarts} from './boss-connected-start.mjs';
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

export function bossPlacement(s,{budget='standard',searchSeeds=[3011101,3011103],checkSeeds=[3021201,3021203,3021205,3021207,3021209,3021211,3021213,3021215],fixedSeats=[],incumbent=null,neuralCandidates=[],onSearchProgress,onSeatCandidates,onStageProgress,earlyLegalTeam=false,lightProposals=false,earlyConnected=false,neutralHaste=false}={}){
 for(const i of fixedSeats){assert.ok(Number.isInteger(i)&&i>=0&&i<s.team.length,'Invalid fixed seat');assert.ok(incumbent?.[i],'A fixed partner needs its actual supplied deployment');}
 const random=rng(31597),base=s.team.map((_,i)=>incumbent?.[i]||completeDeployment(projectBossSeat(s,i),defaultLayout(projectBossSeat(s,i)))),eps=base.map((d,i)=>bossProblem(s,i,operatorLayout(d),{neutralHaste})),counts=budget==='quick'?6:12;
 const harmony558=eps.map((ep,i)=>fixedSeats.includes(i)?[]:harmony558Proposals(ep,operatorLayout(base[i])));
 let earlySimulations=0;
 if(onSearchProgress){
  const early=base.map((d,i)=>{
   const ep=eps[i],ops=operatorLayout(d);
   if(fixedSeats.includes(i)||ep.admissible(ops))return d;
   if(!earlyLegalTeam)return null;
   const repaired=harmony558[i][0]?.layout??leafFirstSeeds(ep,ops,1,{maxGenerated:6}).find(x=>ep.admissible(x));
   return repaired?completeDeployment(projectBossSeat(s,i),repaired):null;
  });
  if(early.every(Boolean))onSearchProgress(early,0);
  if(early.every(Boolean)&&harmony558.some(xs=>xs.length)){
   let champion=early;
   const trial=d=>{earlySimulations+=searchSeeds.length;return mean(searchSeeds.map(seed=>evaluateBoss(s,d,seed)));};
   let value=trial(champion).score;onSearchProgress(champion,earlySimulations);
   for(let seat=0;seat<eps.length;seat++)for(const q of harmony558[seat]){
    if(signature(champion[seat])===signature(q.layout))continue;
    const next=champion.slice();next[seat]=completeDeployment(projectBossSeat(s,seat),q.layout);
    const score=trial(next).score;if(score>value){champion=next;value=score;}
    onSearchProgress(champion,earlySimulations);
   }
   for(let i=0;i<base.length;i++)base[i]=champion[i];
  }
  if(earlyConnected&&early.length===1&&early[0]&&!fixedSeats.length&&eps[0].members.length>=3){
   const projected=projectBossSeat(s,0),initial=early[0];
   const trial=d=>{earlySimulations+=searchSeeds.length;return mean(searchSeeds.map(seed=>evaluateBoss(s,[d],seed)));};
   let champion=initial,score=trial(initial).score;
   onSearchProgress([champion],earlySimulations);
   const choices=connectedBossStarts(eps[0],operatorLayout(initial),{deadline:performance.now()+1100});
   for(const ops of choices){
    const d=completeDeployment(projected,ops),value=trial(d).score;
    if(value>score){champion=d;score=value;}
    onSearchProgress([champion],earlySimulations);
   }
   base[0]=champion;
  }
 }
 const candidates=eps.map((ep,seat)=>{
  if(fixedSeats.includes(seat))return [base[seat]];
  const b=operatorLayout(base[seat]),inputs=[b,defaultLayout(projectBossSeat(s,seat)),...(neuralCandidates[seat]||[])];
  // The single-target inheritance ranking is separate from crowd terminals.
  ep.terminalRanking=layout=>ep.members.map(i=>{
   const pr=ep.fp.sources[i].pr,a=ep.fp.profile(i,layout[i],false),z=ep.fp.profile(i,layout[i],false,{atkFinal:1000,blockCnt:3});
   const mult=pr.allInRange||pr.hitAllBlocked?2.5:Math.max(1,pr.maxTargets||1,pr.splashRadius>0?1.7:1,pr.chain?1.7:1),support=pr.auraRatio>0;
   return {i,value:support?0:Math.max(0,((z.offDps-a.offDps)*(1-z.uptime)+(z.onDps-a.onDps)*z.uptime)/mult),support,control:z.control,air:z.baseAir||z.skillAir,crowd:1,targets:1};
  }).sort((a,b)=>b.value-a.value);
  if(ep.members.length>=3){
   inputs.push(...leafFirstSeeds(ep,b,lightProposals?3:12,lightProposals?{maxGenerated:12}:{}));
   const ordinaryRank=ep.terminalRanking;
   for(const i of (lightProposals?[]:ep.members.filter(i=>!(ep.fp.sources[i].pr.auraRatio>0)))){
    ep.terminalRanking=layout=>ordinaryRank(layout).map(r=>({...r,value:r.i===i?1e9:r.support?0:1e6})).sort((a,b)=>b.value-a.value);
    inputs.push(...leafFirstSeeds(ep,b,3));
   }
   ep.terminalRanking=ordinaryRank;
  }
  const legal=inputs.filter(l=>ep.admissible(l));
  if(lightProposals&&!legal.length)legal.push(...leafFirstSeeds(ep,b,12).filter(l=>ep.admissible(l)));
  // The chain is a construction preference. An otherwise legal complete
  // deployment still needs a native result when no connected tree is found.
  if(!legal.length){
   onSeatCandidates?.(seat,[base[seat]]);
   return [base[seat]];
  }
  const proposals=[...legal];for(let i=0;i<Math.min(lightProposals?2:5,legal.length);i++)proposals.push(proxyRepair(ep,legal[i],{passes:lightProposals?1:2,seed:173+i*131}));
  // General restarts cover different medical/carry lanes without map templates.
  for(let trial=0;trial<(lightProposals?1:budget==='quick'?3:7);trial++){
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
  // Reserve native slots so ordinary attack proxies cannot discard vortex turns.
  for(const q of clem556Proposals(ep,b,{limit:2}))if(!retained.some(r=>signature(r.l)===signature(q.layout)))retained.push({l:q.layout});
  for(const q of harmony558[seat])if(!retained.some(r=>signature(r.l)===signature(q.layout)))retained.push({l:q.layout});
  const deployments=retained.map(x=>completeDeployment(projectBossSeat(s,seat),x.l));
  onSeatCandidates?.(seat,deployments);
  return deployments;
 });
 const cache=new Map(),invalidNative=[];let simulations=earlySimulations;
 const test=(ds,seeds=searchSeeds)=>{
  const key=seeds.join(',')+';'+ds.map(signature).join(' / ');if(cache.has(key))return cache.get(key);
  let v;try{const rs=seeds.map(seed=>{simulations++;return evaluateBoss(s,ds,seed);});v=mean(rs);}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;if(invalidNative.length<3)invalidNative.push({message:e.message,details:e.nativeDetails,deployments:ds});v={score:-Infinity,wins:0,invalid:true};}cache.set(key,v);return v;
 };
 const all=[];let best=base.map((d,i)=>fixedSeats.includes(i)||eps[i].admissible(operatorLayout(d))?d:candidates[i][0]);let value=test(best);all.push({d:best,v:value});
 if(!value.invalid)onSearchProgress?.(best,simulations);
 const nextPrep=fixedSeats.length?null:nextPrep556(s);
 let follow=null;
 const considerFollowup=(d,v)=>{
  if(!nextPrep||v.wins!==1||!nextPrep.ready(operatorLayout(d[0])))return;
  if(!follow||v.score>follow.v.score)follow={d,v};
 };
 const progress=()=>{
  if(!value.invalid)onSearchProgress?.(follow&&safeFollowup556(value,follow.v)?follow.d:best,simulations);
 };
 considerFollowup(best,value);
 const accept=ds=>{
  const v=test(ds);all.push({d:ds,v});
  const improved=v.score>value.score+1e-8;
  if(improved){best=ds;value=v;}
  considerFollowup(ds,v);progress();
  return improved;
 };
 // Every changed half is judged with the same real partner, not scored alone.
 for(let pass=0;pass<2;pass++)for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat))for(const d of candidates[seat]){const next=best.slice();next[seat]=d;accept(next);}
 if(nextPrep&&!value.invalid){
  for(const l of nextPrep.propose(eps[0],operatorLayout(best[0]))){
   accept([completeDeployment(projectBossSeat(s,0),l)]);
  }
 }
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
 if(follow&&safeFollowup556(chosen.v,follow.v)){
  const check=test(follow.d,checkSeeds);
  if(safeFollowup556(checked,check)){chosen=follow;checked=check;}
 }
 const analyses=chosen.d.map((d,i)=>eps[i].analyze(operatorLayout(d)));
 const result={revision:'boss-placement-4',deployments:chosen.d,deployment:chosen.d[0],analyses,analysis:analyses[0],simulations,
  selection:chosen.v,check:checked,search:{searchSeeds,checkSeeds,counts:candidates.map(x=>x.length),fixedSeats,invalidNative,objective:'Native boss victory, retained team LP, clear time; battle layers disabled.'}};
 onStageProgress?.('crosscheck',result);
 const guarded=bossNativeGuard(s,result,eps,{budget,fixedSeats});
 onStageProgress?.('nativeGuard',guarded);
 const repaired=bossMidfightRepair(s,guarded,{fixedSeats});
 onStageProgress?.('midfightRepair',repaired);
 return repaired;
}
