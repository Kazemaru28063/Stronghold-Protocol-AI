// Each leader has different tactical targets. A native-fight trace supplies
// their actual path/parts; complete candidates are settled by the unedited
// engine. Trace heat is only a proposal prior, never an outcome label.
import {performance} from 'node:perf_hooks';
import {evaluateBoss} from './boss-environment.mjs';
import {bossProblem,projectBossSeat} from './boss-geometry.mjs';
import {observeBossTactics,bossTactics} from './boss-tactical-profile.mjs';
import {completeDeployment} from './deployment.mjs';
import {signature,rng,dirs} from './environment.mjs';
import {ejectionMove,sampleRank} from './ranked-ejection.mjs';
import {leafFirstSeeds} from './leaf-first.mjs';

const mean=rs=>Object.fromEntries(['score','time','lpRemaining','damageFraction'].map(k=>[k,rs.reduce((n,r)=>n+r[k],0)/rs.length]).concat([['wins',rs.filter(r=>r.victory).length/rs.length]]));
const teamSig=ds=>ds.map(signature).join('/');
const xy=k=>k.split(',').map(Number),distance=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const segmentDistance=(r,c,h)=>{const dy=h.ty-h.y,dx=h.tx-h.x,d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((r-h.y)*dy+(c-h.x)*dx)/d)):0;return Math.hypot(r-h.y-t*dy,c-h.x-t*dx);};
const seedList=(base,n)=>Array.from({length:n},(_,i)=>(base+Math.imul(i+1,2654435761))>>>0);
const averageDifference=(a,b)=>{const v=a.map((r,i)=>r.score-b[i].score),gain=v.reduce((n,x)=>n+x,0)/v.length,se=v.length>1?Math.sqrt(v.reduce((n,x)=>n+(x-gain)**2,0)/(v.length-1)/v.length):0;return {gain,se,count:v.length};};
export function tacticalTargetWeight(bossId,target,pool){
 let multiplier=target.boss?1:.12;
 if((bossId==='boss_1'||bossId==='boss_8')&&target.id==='enemy_1005_yokai')multiplier=Math.min(8,.02*pool/Math.max(1,target.hp));
 if(bossId==='boss_9'&&/enemy_901[89]_actrp|enemy_9020_actrp/.test(target.id))multiplier=1.5;
 if(bossId==='boss_8'&&/enemy_901[45]_acstm/.test(target.id))multiplier=1.25;
 if(target.id==='enemy_9022_acdumm')multiplier=0;
 return multiplier;
}
export function tacticalCoverage(target,range,air){return (!target.flying||air)&&(target.keys||[target.key]).some(k=>range.has(k));}

export function bossSpecialist(s,initial,{fixedSeats=[],budget='standard',timeMs=budget==='quick'?45000:120000,seed=6504101,finalFacingTimeMs=30000,confirmationSeeds=seedList(89991011,64),onCandidate}={}){
 const started=performance.now(),rule=bossTactics[s.bossId];if(!rule)return initial;
 const random=rng(seed),cache=new Map(),all=new Map(),counts={simulations:0,proposals:0,displaced:0,lowerRank:0,sweeps:0,operatorRechecks:0,actorVisits:{},finalFacingVisits:{},finalFacingTrials:0,invalid:0},timing={profile:0,guide:0,native:0,decision:0,acceptance:0,confirmation:0,finalFacing:0},invalid=[];
 const test=(ds,seeds,phase='native')=>{const key=teamSig(ds)+';'+seeds.join(',');if(cache.has(key))return cache.get(key);const t=performance.now();let result;
  try{const runs=seeds.map(k=>{counts.simulations++;return evaluateBoss(s,ds,k);});result={runs,...mean(runs)};}
  catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;counts.invalid++;if(invalid.length<3)invalid.push({message:e.message});result={score:-Infinity,invalid:true};}
  timing[phase]+=performance.now()-t;cache.set(key,result);return result;
 };
 const scout=seedList(seed+11000,2),check=seedList(seed+22000,8),accept=seedList(seed+33000,24),operatorOnly=initial.deployments.map(d=>({...d,summons:(d.summons||[]).map(q=>({...q,key:null}))})),before=test(operatorOnly,scout),beforeFull=test(initial.deployments,scout);
 if(before.invalid)return {...initial,specialistGuard:{checked:true,accepted:false,rule,reason:'native-error-on-initial',invalid,counts}};
 // Reliable short clears need no expensive repair. A separate seed family
 // confirms the skip instead of using the eventual reporting samples.
 if(beforeFull.wins===1&&beforeFull.time<75){const q=test(initial.deployments,check,'decision');if(q.wins===1)return {...initial,simulations:initial.simulations+counts.simulations,specialistGuard:{checked:true,accepted:false,rule,reason:'independent-fast-clear',counts,timingMs:{...timing,total:performance.now()-started}}};}
 const t=performance.now(),trace=observeBossTactics(s,initial.deployments,scout[0]);timing.profile+=performance.now()-t;counts.simulations++;
 const eps=s.team.map((_,seat)=>bossProblem(s,seat,initial.deployments[seat].operators)),projects=s.team.map((_,seat)=>projectBossSeat(s,seat)),positions=initial.deployments.map(d=>structuredClone(d.operators));
 const models=eps.map((ep,seat)=>{
  const base=ep.analyze(positions[seat]),field=trace.fields[Math.floor(seat/2)],samples=field.targets.map(q=>{const map=k=>{const [r,c]=xy(k);return (r+7)+','+(seat%2?20-c:c);};return {...q,key:map(q.key),keys:(q.keys||[q.key]).map(map)};}),tables=ep.p.choices.map(()=>new Map()),profiles=ep.p.choices.map(()=>new Map());
  const total=Math.max(1,trace.result.time),pool=trace.result.bossHp,hazards=(field.hazards||[]).map(h=>({...h,y:h.y+7,x:seat%2?20-h.x:h.x,...(h.shape==='line'?{ty:h.ty+7,tx:seat%2?20-h.tx:h.tx}:{})})),hazardGrid=new Map();
  for(const key of new Set(ep.p.choices.flatMap(xs=>xs.map(p=>p.key)))){const [r,c]=xy(key);let v=0;for(const h of hazards){const hit=h.shape==='column'?Math.abs(c-h.x)<.5:h.shape==='line'?segmentDistance(r,c,h)<=h.r:h.shape==='plus'?Math.abs(r-h.y)+Math.abs(c-h.x)<=1:Math.hypot(r-h.y,c-h.x)<=h.r;if(hit)v+=h.count/Math.max(1,total/20)*(h.kind==='tentacle'?.5:.2);}hazardGrid.set(key,v);}
  const valueAt=(i,pos,p)=>{
   const src=ep.fp.sources[i],pr=src.pr,multi=pr.allInRange?2.5:pr.hitAllBlocked?Math.max(1,Math.min(2.5,p.block)):Math.max(1,pr.maxTargets||1,pr.splashRadius>0?1.7:1,pr.chain?1.7:1);
   let value=0,risk=0;
   for(const q of samples){
    const multiplier=tacticalTargetWeight(s.bossId,q,pool);
    // Intersecting any cell of a giant's native body hits the SAME target.
    // Neither fifteen copies nor a 1/15 damage discount are appropriate.
    const off=tacticalCoverage(q,p.initial,p.baseAir)?p.offDps*(1-p.uptime):0,on=tacticalCoverage(q,p.active,p.skillAir)?p.onDps*p.uptime:0;
    if(q.id==='enemy_9016_acstmr'){
     // The shell is an eight-hit target. A slow heavy hit does not intercept it
     // faster than a weak hit; normal/skill AA remain separate capabilities.
     const offRate=off>0?(src.pr.hits||1)/p.stats.interval*(1-p.uptime):0,onRate=on>0?(src.sk.spec.attack?.hits||src.pr.hits||1)/p.skillStats.interval*p.uptime:0;
     value+=(offRate+onRate)*300*q.duration/total;
    }else value+=(off+on)/multi*multiplier*q.duration/total;
    if(q.id==='enemy_9023_acdums'&&distance(pos.key,q.key)<=1.6)risk+=q.duration/total*q.atk/Math.max(1,p.stats.maxHp)*15;
   }
   return Math.log1p(Math.max(0,value))*3-risk-(hazardGrid.get(pos.key)||0);
  };
  for(let i=0;i<ep.p.choices.length;i++)for(const pos of ep.p.choices[i]){
   const p=ep.fp.profile(i,pos,false,base.units[i].devour);tables[i].set(pos.key+':'+pos.dir,valueAt(i,pos,p));profiles[i].set(pos.key+':'+pos.dir,p);
  }
  const leaderSamples=samples.filter(q=>q.boss),spatialCost=(a,b)=>{const x=xy(a),y=xy(b),dr=Math.abs(x[0]-y[0]),dc=Math.abs(x[1]-y[1]);return rule.shape==='column'?dc===0:rule.shape==='plus'?dr+dc<=1:rule.shape==='square'?Math.max(dr,dc)<=1:Math.hypot(dr,dc)<=rule.radius;};
  const local=l=>{
   const present=l.flatMap((p,i)=>p?[i]:[]),dynamic=present.length===l.length&&ep.admissible(l)?ep.profilesAt(l):null,at=i=>dynamic?.[i]||profiles[i].get(l[i].key+':'+l[i].dir),values=new Map(present.map(i=>[i,dynamic?valueAt(i,l[i],at(i)):tables[i].get(l[i].key+':'+l[i].dir)||0])),targets=new Set();
   if(['boss_1','boss_8','boss_2','boss_9','boss_4'].includes(s.bossId))for(const q of leaderSamples){
    const eligible=present.filter(i=>{const f=at(i).stats.flags||{};return !f.stealth&&!f.camou&&!f.untargetable&&!f.liftoff&&!f.sleep&&(q.range<=0||q.keys.some(k=>distance(l[i].key,k)<=q.range));}),stat=['boss_1','boss_8'].includes(s.bossId)?'atk':'def';
    eligible.sort((a,b)=>at(b).stats[stat]-at(a).stats[stat]);for(const i of eligible.slice(0,s.bossId==='boss_4'?2:1))targets.add(i);
   }
   let v=0;for(let i=0;i<l.length;i++){const pos=l[i];if(!pos){v-=5;continue;}v+=values.get(i)||0;const p=at(i);
    for(const phase of p.healPhases||[])for(let j=0;j<l.length;j++)if(j!==i&&l[j]&&(phase.global||phase.grid.has(l[j].key))){const r=at(j);if(phase.kind==='regen'||!r.noHeal)v+=Math.min(2,phase.rate*phase.weight/400)*(1+Math.min(2,(values.get(j)||0)/8))*(targets.has(j)?1.6:1);}
    if(s.bossId==='boss_5'&&p.block>0){const contact=leaderSamples.filter(q=>q.keys.some(k=>distance(pos.key,k)<=1)).reduce((n,q)=>n+q.duration,0)/total,coverage=present.filter(j=>j!==i&&(at(j).initial.has(pos.key)||at(j).active.has(pos.key))).length;v+=Math.min(4,contact*8)*Math.min(1,p.stats.maxHp/6000)*(coverage?1.5:.2);}
   }
   for(let i=0;i<l.length;i++)if(l[i])for(let j=i+1;j<l.length;j++)if(l[j]){
    if(spatialCost(l[i].key,l[j].key))v-=rule.shape==='column'?1.5:targets.has(i)||targets.has(j)?1.4:.4;
   }return v;
  };
  return {ep,base,tables,profiles,local,valueAt,samples,total,pool,hazardGrid};
 });
 const deadline=started+timeMs,finals=[];let best=operatorOnly,bestV=before;all.set(teamSig(best),{d:best,v:before});
 const complete=(layouts,mode)=>layouts.map((l,i)=>completeDeployment(projects[i],l,{mode}));
 const remember=(d,v)=>{if(!v.invalid){all.set(teamSig(d),{d,v});if(v.score>bestV.score){best=d;bestV=v;onCandidate?.(d,v,counts.simulations);}}};
 const maxSweeps=budget==='quick'?2:4;
 for(let sweep=0;sweep<maxSweeps&&performance.now()<deadline;sweep++){
  let layouts=(sweep&&finals.length?finals[sampleRank(finals.length,random,{power:1.7})].d:best).map(d=>structuredClone(d.operators));
  const seats=s.team.map((_,i)=>i).filter(i=>!fixedSeats.includes(i)),frequencies=new Map(seats.map(seat=>[seat,new Map()])),orders=seats.map(seat=>({seat,units:[...layouts[seat].keys()].sort(()=>random()-.5)})),order=[];
  // Interleave teammates instead of exhausting player 0 before player 1 gets
  // a turn. A short search must not systematically ignore half the team.
  for(let k=0;k<Math.max(0,...orders.map(o=>o.units.length));k++)for(const o of orders)if(k<o.units.length)order.push({seat:o.seat,unit:o.units[k]});
  for(const seat of seats){
   const {ep,local}=models[seat];
   // Existing tree solver can change its tactical leaf. Ordinary crowd ranking
   // alone cannot decide who should shoot drones or a single stationary leader.
   if(!sweep&&ep.members.length>=3){const seeds=leafFirstSeeds(ep,layouts[seat],12).filter(l=>ep.admissible(l)).map(l=>({l,v:local(l)})).sort((a,b)=>b.v-a.v).slice(0,4);
    for(const q of seeds){if(performance.now()>=deadline)break;const ls=layouts.slice();ls[seat]=q.l;const d=complete(ls,'none'),v=test(d,scout);counts.proposals++;remember(d,v);}
   }
  }
  for(let actor=0;actor<order.length;actor++){
   if(performance.now()>=deadline)break;const {seat,unit:i}=order[actor],{ep,local}=models[seat],freq=frequencies.get(seat),actorStarted=performance.now(),actorDeadline=actorStarted+Math.max(0,(deadline-actorStarted)/(order.length-actor));
   counts.operatorRechecks++;counts.actorVisits[seat+':'+i]=(counts.actorVisits[seat+':'+i]||0)+1;const candidates=new Map(),base=layouts[seat];
    const add=l=>{if(ep.admissible(l)){const k=signature(l);if(!candidates.has(k))candidates.set(k,{l,value:local(l)+ep.score(l)*.2});}};
    add(base);for(const pos of ep.p.choices[i]){const l=base.slice(),j=l.findIndex((p,k)=>k!==i&&p.key===pos.key);l[i]=pos;if(j>=0){const p={key:base[i].key,dir:base[j].dir};if(!ep.p.choices[j].some(x=>x.key===p.key&&x.dir===p.dir))continue;l[j]=p;}add(l);}
    for(let k=0;k<10;k++){const move=ejectionMove(ep.p.choices,base,i,{random,rank:local,power:1.5,maxSteps:base.length*3,maxAttempts:2,frequency:freq});counts.displaced+=move.displaced;counts.lowerRank+=move.ranks.filter(x=>x>0).length;if(move.changed)add(move.layout);}
    const ranked=[...candidates.values()].sort((a,b)=>b.value-a.value),picked=ranked.slice(0,16),used=new Set(picked);
    // Every facing and every rank keeps an opportunity. The previous direction
    // is never the only representative of an otherwise identical square.
    for(const dir of dirs){const q=ranked.find(q=>q.l[i].dir===dir);if(q&&!used.has(q)){picked.push(q);used.add(q);}}
    const rest=ranked.filter(q=>!used.has(q));while(rest.length&&picked.length<28){const at=sampleRank(rest.length,random,{power:1.15,uniform:.1});picked.push(rest.splice(at,1)[0]);}
    const scored=[];for(const q of picked){if(performance.now()>=deadline||scored.length>=2&&performance.now()>=actorDeadline)break;const ls=layouts.slice();ls[seat]=q.l;const d=complete(ls,'none'),v=test(d,scout);counts.proposals++;remember(d,v);if(!v.invalid)scored.push({l:q.l,v});}
    scored.sort((a,b)=>b.v.score-a.v.score);if(scored.length){const rank=sampleRank(Math.min(5,scored.length),random,{power:sweep%2?1.6:3.2,uniform:.02});layouts[seat]=scored[rank].l;counts.lowerRank+=Number(rank>0);}
  }
  // Manual summons are only appended to completed sweeps. Their healing is
  // absent from every operator probe, and never moves an operator to make room.
  const d=complete(layouts,'guided'),v=test(d,scout);remember(d,v);finals.push({d,v});counts.sweeps++;
 }
 // Best intermediate operator-only board also receives its final summons.
 const finished=complete(best.map(d=>d.operators),'guided');remember(finished,test(finished,scout));
 let finalists=[...all.values()].sort((a,b)=>b.v.score-a.v.score).slice(0,6).map(q=>{const d=complete(q.d.map(x=>x.operators),'guided');return {d,v:test(d,check,'decision')};});
 const prior=test(initial.deployments,check,'decision');finalists=finalists.filter(q=>!q.v.invalid&&q.v.score>=prior.score).sort((a,b)=>b.v.score-a.v.score);
 let chosen=initial.deployments,change=null;const baseAccept=test(initial.deployments,accept,'acceptance');
 for(const q of finalists.slice(0,3)){if(teamSig(q.d)===teamSig(initial.deployments))continue;const v=test(q.d,accept,'acceptance');if(v.invalid||baseAccept.invalid)continue;const diff=averageDifference(v.runs,baseAccept.runs);if(diff.gain>Math.max(1e-7,diff.se)&&(!change||v.score>change.after.score)){chosen=q.d;change={...diff,before:mean(baseAccept.runs),after:mean(v.runs)};}}
 // Revisit the directions of the ACTUAL chosen complete team. Earlier actor
 // sweeps or another root are not evidence that these alternatives were tried.
 const facingStarted=performance.now(),facingBefore=counts.simulations,facingActors=[];let facingChanged=false;
 for(let i=0;i<Math.max(...s.team.map(t=>t.roster.length));i++)for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat)&&i<s.team[seat].roster.length)facingActors.push({seat,i});
 for(let sweep=0;sweep<2&&performance.now()-facingStarted<finalFacingTimeMs;sweep++){
  let improved=false;
  for(const {seat,i} of facingActors){
   if(performance.now()-facingStarted>=finalFacingTimeMs)break;counts.finalFacingVisits[seat+':'+i]=(counts.finalFacingVisits[seat+':'+i]||0)+1;
   // A direction probe is still an operator probe. Compare both sides without
   // manual summons, then add them back only for complete-board decisions.
   let local=chosen,localScore=test(complete(chosen.map(d=>d.operators),'none'),scout).score;
   for(const dir of dirs){if(chosen[seat].operators[i].dir===dir)continue;const layout=chosen[seat].operators.map((q,j)=>j===i?{...q,dir}:q);if(!eps[seat].admissible(layout))continue;
    const layouts=chosen.map(d=>d.operators);layouts[seat]=layout;const next=complete(layouts,'none'),q=test(next,scout);counts.finalFacingTrials++;if(!q.invalid&&q.score>localScore){local=next;localScore=q.score;}
   }
   if(local!==chosen){const finished=complete(local.map(d=>d.operators),'guided'),old=test(chosen,check,'decision'),next=test(finished,check,'decision');if(!next.invalid&&next.score>old.score){chosen=finished;improved=true;facingChanged=true;}}
  }if(!improved)break;
 }
 const facingElapsed=performance.now()-facingStarted,facingSimulations=counts.simulations-facingBefore;
 let confirmation=null;
 if(teamSig(chosen)!==teamSig(initial.deployments)){
  const before=test(initial.deployments,confirmationSeeds,'confirmation'),after=test(chosen,confirmationSeeds,'confirmation');
  if(!before.invalid&&!after.invalid){const diff=averageDifference(after.runs,before.runs),accepted=diff.gain>1e-7&&diff.gain>=1.96*diff.se;confirmation={...diff,accepted,before:mean(before.runs),after:mean(after.runs)};if(!accepted)chosen=initial.deployments;}
  else{confirmation={accepted:false,reason:'native-error'};chosen=initial.deployments;}
 }
 const changed=teamSig(chosen)!==teamSig(initial.deployments),analyses=chosen.map((d,i)=>{
  const a=changed?eps[i].analyze(d.operators):initial.analyses[i],m=models[i],dynamic=m.ep.profilesAt(d.operators),grid=new Map();
  for(const q of m.samples){const value=tacticalTargetWeight(s.bossId,q,m.pool)*q.duration/m.total;for(const key of q.keys)grid.set(key,(grid.get(key)||0)+value);}
  return {...a,bossTactics:{rule,grid:[...grid].map(([key,value])=>({key,value})),hazardGrid:[...m.hazardGrid].filter(([,value])=>value>0).map(([key,value])=>({key,value})),targets:m.samples.map(q=>({id:q.id,name:q.name,keys:q.keys,flying:q.flying,boss:q.boss,part:q.part,seconds:q.duration,value:tacticalTargetWeight(s.bossId,q,m.pool)})),operatorPriority:d.operators.map((p,j)=>({unit:j,value:m.valueAt(j,p,dynamic[j])})),source:'Native full-fight construction sample, not held-out report; complete candidates recompute devour, auras and bard support. Proposal prior, not simultaneous battle damage.'}};
 }),totalTime=performance.now()-started;
 timing.guide=Math.max(0,totalTime-Object.values(timing).reduce((n,x)=>n+x,0));
 return {...initial,revision:'boss-specialist-94',deployments:chosen,deployment:chosen[0],analyses,analysis:analyses[0],simulations:(initial.simulations||0)+counts.simulations,
  specialistGuard:{checked:true,accepted:changed,rule,counts,acceptance:change,confirmation,finalFacing:{changed:facingChanged,trials:counts.finalFacingTrials,simulations:facingSimulations,elapsedMs:facingElapsed},timeLimitHit:counts.sweeps<maxSweeps,limits:{timeMs,maxSweeps,finalFacingTimeMs},timingMs:{...timing,total:totalTime},invalid,
   observed:{targets:trace.fields.map(f=>[...new Set(f.targets.map(t=>t.id))]),units:trace.fields.map(f=>f.units.map(u=>({name:u.name,seat:u.seat,key:u.key,available:u.available,skills:u.skills,attacks:u.attacks,deaths:u.deaths,bossPackets:u.bossPackets||0,cancelledBossHits:u.cancelledBossHits||0,cancelledBossAmount:u.cancelledBossAmount||0})))},
   summonsPolicy:'Absent from actor trials; completed only after sweeps. Native battle-spawned summons remain native.',reason:'Boss-specific native targets and hazards guide interleaved teammate/actor sweeps with bounded per-actor work; unchanged native team victory/LP/time selects candidates.'}};
}
