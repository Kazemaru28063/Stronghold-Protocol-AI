import {contactEdits} from './contact-edits479.mjs';
import {spliceOpenings} from './splice-openings479.mjs';
import {fieldDraw} from './field-score.mjs';
import {createHash} from 'node:crypto';
import {context} from '../placement-iteration133/context.mjs';
import {decode} from '../placement-iteration133/decode.mjs';
import {publicPlan378,diversePublicForecast378,publicFieldFight} from './public-study378.mjs';
import {visibleWave} from '../value389/overnight455/visible-wave.mjs';
import {select} from '../value389/reteach454/admission.mjs';
import {evaluate,signature} from './environment.mjs';
import {completeDeployment} from './deployment.mjs';
import {selfSelectSkills} from './selfselect-kits.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {compileIntents157} from './relation-intent157.mjs';
import {closeInteraction} from './interaction-start.mjs';
import {enforceSiracusaPartner} from './siracusa-partner.mjs';
import {facePreparation} from './local-anchors.mjs';
import {gravelLaneCandidates,gravelAirCandidates,nearestGravelCandidates,wantsGravelLane,gravelAirThreat,pureGravelAirWave} from './kazimierz-lane.mjs';

export const fieldRevision='public-native-gate-464-v1';
export {fieldDraw,withFieldEconomy,fieldEconomyRevision} from './field-score.mjs';
export const hashSeed=(...a)=>createHash('sha256').update(JSON.stringify(a)).digest().readUInt32LE();
function* corrections(c,start){
 const fixed=facePreparation(c,start,{nearby:true});
 yield [fixed,'production-facing'];
 if(Number(process.env.SP_REV560)>=6&&c.s.midCoverDemand?.route==='yan'&&c.s.round<14){
  const plan=enforceSiracusaPartner(c.s,completeDeployment(c.s,start),'yan');
  if(plan.status==='repaired')yield [plan.deployment.operators,'saria-facing'];
 }
 if(wantsGravelLane(c.s)){
  if(gravelAirThreat(c.s))for(const v of gravelAirCandidates(c,start))yield [v.layout,v.kind];
  if(!pureGravelAirWave(c.s)){
   const list=gravelLaneCandidates(c,start);
   for(const v of list.length?nearestGravelCandidates(c,list).slice(0,3):[])yield [v.layout,v.kind];
  }
 }
 c.intents??=compileIntents157(c.p,c.ep);
 let n=0;
 for(const v of closeInteraction(c,start)){yield [v.layout,v.kind];if(++n===3)break;}
}
function localMove(c,start,seed){
 const unit=seed%start.length,cur=start[unit],choices=c.p.choices[unit];
 const keep=choices.filter(v=>v.key===cur.key&&v.dir!==cur.dir);
 const distance=k=>k.split(',').map(Number);
 const [r,col]=distance(cur.key);
 const near=choices.filter(v=>{const [r1,c1]=distance(v.key);return Math.abs(r1-r)+Math.abs(c1-col)===1;});
 const pick=(seed>>>5)%3===0?choices:(seed>>>7)%2===0&&near.length?near:keep;
 if(!pick.length)return null;
 return relocateMany(c.p,start,[{unit,pos:pick[(seed>>>11)%pick.length]}]);
}
// Every paired decision compares equal-size, common public panels. Search, timing and
// selection never receive the archived outcome, hidden wave or the held battle seeds.
export async function timedField({scene,preview,factions,worker,budget,seed,mode='mixed',incumbent=null,extraOpening=null,keepOriginalStarts=false,study=false,depth=8,shortPolicy=false,offerOwnPlacement=false,screenRootsFirst=false,pool:nativePool=null,editGuide=null,overlap=false,onCandidate=null,aligned=false,jump=1,wide=false,stream=false,splice=false,quiet=false,contact=false,adaptive=false,owlFacing=false}){
 if(nativePool&&mode==='mixed')return parallelField({scene,preview,factions,worker,budget,seed,incumbent,extraOpening,keepOriginalStarts,study,pool:nativePool,editGuide,overlap,onCandidate,aligned,jump,wide,stream,splice,quiet,contact,adaptive});
 if(!Number.isFinite(budget)||budget<=0||!['student','repair','mixed','rule'].includes(mode))throw Error('Invalid bounded field search');
 const start=performance.now(),elapsed=()=>performance.now()-start;
 const s=publicPlan378(scene,preview),c=context(s),nodes=new Map();
 const fallback=completeDeployment(s,c.fallback);
 const rootsFirst=screenRootsFirst&&budget<=1000;
 const fast=(shortPolicy||rootsFirst)&&budget<=1000;
 let best,tests=0,rounds=0,raw=null,estimated=9;
 const worlds=new Map(),order=[];
 const wave=visibleWave({modeId:s.modeId,round:s.round,factions,preview});
 const fight=publicFieldFight(s,wave);
 const clock=()=>elapsed()+Math.max(fast?35:3,estimated*(fast?1.65:1.25))<budget;
 const add=(dep,kind,force=false)=>{
  if(!force&&elapsed()>=budget)return null;
  const key=signature(dep);
  if(!nodes.has(key)){nodes.set(key,{key,dep,kind,at:elapsed(),draws:[]});order.push(nodes.get(key));}
  return nodes.get(key);
 };
 const valid=ops=>c.ep.admissible(ops)&&c.contract.valid(ops);
 // Key only deterministic completions generated here. A neural or retained layout
 // may carry a different summon plan for precisely the same operator positions.
 const completions=new Map();let reuse=0;
 if(rootsFirst)completions.set(signature(c.fallback),fallback);
 const layout=(ops,kind)=>{
  if(!ops)return null;
  if(!rootsFirst)return valid(ops)?add(completeDeployment(s,ops),kind):null;
  const key=signature(ops);
  if(!completions.has(key))completions.set(key,valid(ops)?completeDeployment(s,ops):null);
  else reuse++;
  const dep=completions.get(key);return dep?add(dep,kind):null;
 };
 const publicDraw=(n,index)=>{
  if(n.draws.length>index)return true;
  if(n.draws.length!==index||!clock())return false;
  const k=hashSeed(fieldRevision,seed,index);
  if(!worlds.has(index))worlds.set(index,wave?fight:diversePublicForecast378(fight,k));
  const before=performance.now(),r=evaluate(worlds.get(index),n.dep,k,quiet?{afterApply:({m})=>{m.watchersOf=()=>[];}}:{});
  estimated=Math.max(3,estimated*.7+(performance.now()-before)*.3);
  tests++;
  if(elapsed()>budget)return false;
  n.draws.push(fieldDraw(s,r));return true;
 };
 const rank=(pool,n,limit=pool.length)=>{
  const remaining=[...new Set(pool)].filter(x=>x&&x.draws.length>=n),kept=[];
  while(remaining.length&&kept.length<limit){
   const winner=select(remaining.map(x=>x.draws.slice(0,n)),s.round,s.lp,'new');
   kept.push(remaining.splice(winner,1)[0]);
  }
  return kept;
 };
 const refine=(pool,n)=>{
  const eligible=[];
  for(const v of [...new Set([best,...pool])]){
   let ok=true;for(let j=v.draws.length;j<n;j++)if(!publicDraw(v,j)){ok=false;break;}
   if(ok)eligible.push(v);
  }
  if(eligible.includes(best)&&eligible.length>1&&(!rootsFirst||n>=Math.min(2,best.draws.length))){
   const winner=rank(eligible,n,1)[0];
   if(elapsed()<=budget){const changed=best!==winner;best=winner;if(changed)onCandidate?.({deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed()});}
  }
  return eligible;
 };
 const incumbentNode=incumbent&&valid(incumbent.operators)?add(incumbent,'retained'):null;
 best=incumbentNode??add(fallback,'rule-start',true);
 onCandidate?.({deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed()});
 const heads=[],rules=[];let rawTime=null;
 if(worker&&mode!=='rule'&&clock()){
  raw=await worker.infer(c.bank,c.input,{specialistUnits:c.ep.fp.sources.flatMap((u,i)=>selfSelectSkills.has(u.sk.id)?[i]:[])});
  if(clock()){
   const four=decode(c,raw.answers,fast?{shouldStop:()=>elapsed()>budget*.35,rootLimit:8}:{});
   for(const h of four.candidates)if(h.admissible){const n=layout(h.layout,'h'+h.mode);if(n)heads.push(n);}
   const v=add(four.deployment,'student-opening');
   if(v){if(!incumbentNode){best=v;onCandidate?.({deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed()});}heads.unshift(v);}
   rawTime=elapsed();
  }
 }
 if(offerOwnPlacement&&scene.retainedOwnDeployment?.operators?.length===c.p.choices.length){
  const prior=scene.retainedOwnDeployment.operators;
  const available=new Set(prior.map(v=>v.key)).size===prior.length&&prior.every((v,i)=>c.p.choices[i].some(q=>q.key===v.key&&q.dir===v.dir));
  // This is the player's visible board before planning. Rebuild summons for this battle.
  if(available){const own=layout(prior,'own-board');if(own)rules.push(own);}
 }
 if(extraOpening&&valid(extraOpening.operators)){
  const inherited=add(extraOpening,'inherited-opening');
  if(inherited)rules.push(inherited);
 }
 if(mode==='rule'||mode==='mixed'){
  const ruleStart=add(fallback,'rule-start');
  if(ruleStart)rules.push(ruleStart);
  if(clock()){const geometry=layout(c.base,'rule-geometry');if(geometry)rules.push(geometry);}
 }
 const starts=[best,...heads,...rules].filter(Boolean);
 if(mode!=='student'&&clock()){
  // First distinct repair from each root before spending the remaining budget on one root.
  const generators=[...new Set(starts)].map(v=>corrections(c,v.dep.operators));
  const repairTime=()=>clock()&&(!fast||elapsed()<budget*.42);
  for(let pass=0;pass<4&&repairTime();pass++)for(const gen of generators){
   if(!repairTime())break;
   const next=gen.next();if(!next.done){const [ops,kind]=next.value;const v=layout(ops,kind);if(v)rules.push(v);}
  }
 }
 // Step 1 screens all nominated roots while retaining the incumbent in the final panel.
 const mixed=fast?[best,heads[1],rules[0],heads[2],rules[1],...heads,...rules].filter(Boolean):[best,...rules,...heads];
 let pool;
 if(rootsFirst){
  const repair=rules.find(v=>!['rule-start','rule-geometry','own-board'].includes(v.kind)&&v!==best);
  const first=[...new Set([best,repair,heads.find(v=>v!==best&&v!==repair),rules.find(v=>v!==repair&&v!==best),...mixed].filter(Boolean))].slice(0,4);
  const tested=refine(first,1),leaders=rank(tested,1,2);
  refine(leaders,2);
  pool=refine(mixed,1);
 }else pool=refine(mixed,1);
 if(owlFacing&&clock()){
  const i=s.roster.findIndex(u=>u.name==='白面鸮'),base=best.dep.operators;
  if(i>=0){
   const facings=c.p.choices[i].filter(p=>p.key===base[i].key&&p.dir!==base[i].dir);
   const moves=facings.map(p=>layout(base.map((v,j)=>i===j?p:v),'owl-facing')).filter(Boolean);
   const seen=refine(moves,1);
   refine(seen,2);
   pool=[...pool,...seen];
  }
 }

 let beam=rank(pool,1,4);
 while(clock()&&rounds<16&&beam.length){
  const kids=[];
  for(const [i,p] of beam.entries()){
   if(!clock())break;
   for(let attempt=0;attempt<2;attempt++){
    const ops=localMove(c,p.dep.operators,hashSeed(seed,rounds,i,attempt));
    if(ops){const v=layout(ops,'local');if(v&&!kids.includes(v))kids.push(v);}
   }
  }
  const options=refine([best,...beam,...kids],1);beam=rank(options,1,4);rounds++;
  if(rounds===1||rounds%3===0)refine(beam,Math.min(depth,2+Math.floor(rounds/3)));
  if(elapsed()>budget*.64)break;
 }
 // The global pool can include an earlier good proposal no longer in the beam.
 const leaders=rank(order,1,4);
 for(let n=2;n<=depth&&clock();n++)refine(leaders,n);
 return {deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed(),budget,compared:order.filter(v=>v.draws.length).length>1,
  ...(study?{nodes:order.map(v=>({kind:v.kind,dep:v.dep,at:v.at,n:v.draws.length})),raw:raw?.answers??null,rawTime,chosenSamples:best.draws.length,contextMs:c.ms,completionReuses:reuse}: {})};
}

async function parallelField({scene,preview,factions,worker,budget,seed,incumbent,extraOpening,keepOriginalStarts,study,pool,editGuide,overlap,onCandidate,aligned,jump,wide,stream,splice,quiet,contact,adaptive}){
 const start=performance.now(),deadline=Date.now()+budget-22,elapsed=()=>performance.now()-start;
 const s=publicPlan378(scene,preview),c=context(s);
 const wave=visibleWave({modeId:s.modeId,round:s.round,factions,preview});
 const fight=publicFieldFight(s,wave);
 pool.begin(fight,wave?fight.wave:null,quiet);
 const unique=new Map(),complete=new Map(),earlyJobs=[];let openingPhase=true;
 const openingDeadline=Math.min(deadline,Date.now()+Math.max(0,budget*.64-elapsed()));
 function add(dep,kind){
  const key=signature(dep);
  if(!unique.has(key)){
   const node={key,dep,kind,at:elapsed(),draws:[]};unique.set(key,node);
   if(stream&&openingPhase&&Date.now()+15<openingDeadline){
    const task=pool.panel([{deployment:dep,seed:hashSeed(fieldRevision,seed,0),trace:contact}],openingDeadline).then(rows=>{
     if(rows.length){node.draws.push(rows[0].score);node.trace=rows[0].trace;tests++;}
    });
    earlyJobs.push(task);
   }
  }
  return unique.get(key);
 }
 function layout(ops,kind){
  if(!ops||!c.ep.admissible(ops)||!c.contract.valid(ops))return null;
  const key=signature(ops);
  if(!complete.has(key))complete.set(key,completeDeployment(s,ops));
  return add(complete.get(key),kind);
 }
 let best=layout(c.fallback,'rule-start'),raw=null,rawTime=null,rounds=0,tests=0;
 if(!best)throw Error('Failed to construct admissible native fallback');
 if(incumbent&&c.ep.admissible(incumbent.operators)&&c.contract.valid(incumbent.operators))best=add(incumbent,'retained');
 const notify=()=>onCandidate?.({deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed()});
 notify();
 const rule=best,heads=[],repairs=[],shortlist=[];
 const firstDraws=overlap&&!stream?pool.panel([0,1,2].map(i=>({deployment:rule.dep,seed:hashSeed(fieldRevision,seed,i)})),
  Math.min(deadline,Date.now()+Math.max(25,.54*budget-elapsed()))):null;
 if(worker&&elapsed()<budget*.43){
  raw=await worker.infer(c.bank,c.input,{specialistUnits:c.ep.fp.sources.flatMap((u,i)=>selfSelectSkills.has(u.sk.id)?[i]:[])});
  const decoded=decode(c,raw.answers,{shouldStop:()=>elapsed()>budget*.36,rootLimit:8});
  const opening=add(decoded.deployment,'student-opening');
  heads.push(opening);
  for(const h of decoded.candidates)if(h.admissible){const n=layout(h.layout,'h'+h.mode);if(n)heads.push(n);}
  rawTime=elapsed();
 }
 const inherited=!keepOriginalStarts&&extraOpening&&c.ep.admissible(extraOpening.operators)&&c.contract.valid(extraOpening.operators)?add(extraOpening,'inherited-opening'):null;
 let roots=[...new Set([rule,...heads,...(inherited?[inherited]:[])])];
 const geo=layout(c.base,'rule-geometry');if(geo&&!roots.includes(geo))roots.push(geo);
 for(const b of roots){
  if(elapsed()>budget*.36)break;
  const iter=corrections(c,b.dep.operators);
  for(let k=0;k<2&&elapsed()<budget*.36;k++){
   const v=iter.next();if(v.done)break;
   const n=layout(v.value[0],v.value[1]);if(n&&!roots.includes(n)&&!repairs.includes(n))repairs.push(n);
  }
 }
 if(splice&&raw?.answers?.length&&elapsed()<budget*.45){
  const predicted=raw.answers.map(a=>a.q.map((index,i)=>c.bank.choices[i][index]));
  const blend=spliceOpenings(c,[rule.dep.operators,...heads.slice(0,1).map(n=>n.dep.operators)],predicted.concat([rule.dep.operators]),8);
  for(const ops of blend){const n=layout(ops,'student-legal-splice');if(n&&!roots.includes(n)&&!shortlist.includes(n))shortlist.push(n);}
 }
 const seeds=i=>hashSeed(fieldRevision,seed,i);
 function rank(arr,n,limit){
  const viable=[...new Set(arr)].filter(b=>b&&b.draws.length>=n),res=[];
  while(viable.length&&res.length<limit){const i=select(viable.map(b=>b.draws.slice(0,n)),s.round,s.lp,'new');res.push(viable.splice(i,1)[0]);}
  return res;
 }
 async function panel(arr,ix,last){
  const pending=[...new Set(arr)].filter(b=>b&&b.draws.length===ix);
  if(!pending.length||Date.now()+8>=last)return;
  const result=await pool.panel(pending.map(b=>({deployment:b.dep,seed:seeds(ix),trace:contact&&ix===0})),last);
  for(const {i,score,trace} of result){pending[i].draws.push(score);if(trace)pending[i].trace=trace;}
  tests+=result.length;
 }
 const endAt=f=>Math.min(deadline,Date.now()+Math.max(0,budget*f-elapsed()));
 const starts=[rule,heads[0],repairs[0],heads[1],geo,...repairs,...roots].filter(Boolean);
 const initial=[...new Set(starts)];
 if(editGuide){
  for(const b of initial.slice(0,3)){
   const ops=editGuide(s,preview,c,b.dep.operators);
   for(const o of ops){const v=layout(o,'learned-edit');if(v)shortlist.push(v);}
  }
 }
 function proposal(start,n,ix){let ops=localMove(c,start,n);if(!ops)return null;const steps=1+ix%jump;for(let j=1;j<steps;j++){const move=localMove(c,ops,hashSeed(n,'continuation',j));if(move)ops=move;}return ops;}
 for(let i=0;i<Math.min(wide?14:6,initial.length*(wide?4:2))&&elapsed()<budget*.45;i++){
  const p=initial[i%initial.length],ops=proposal(p.dep.operators,aligned?hashSeed(seed,0,Math.floor(i/2),i%2):hashSeed(seed,0,i,0),i);
  const n=layout(ops,'local');if(n)shortlist.push(n);
 }
 const first=aligned?[...new Set([heads[0],rule,inherited,...shortlist.slice(0,4),...initial,...shortlist].filter(Boolean))]:[...new Set([...initial.slice(0,3),...(inherited?[inherited]:[]),...shortlist.slice(0,3),...initial.slice(3),...shortlist.slice(3)])];
 if(firstDraws){
  const samples=(await firstDraws).sort((a,b)=>a.i-b.i);
  tests+=samples.length;
  for(const sample of samples){if(sample.i!==rule.draws.length)break;rule.draws.push(sample.score);}
 }
 openingPhase=false;
 if(stream)await Promise.all(earlyJobs);
 await panel(first,0,endAt(adaptive ? .52 : .63));
 if(keepOriginalStarts&&extraOpening&&heads.length&&heads.every(node=>node.draws.length)&&Date.now()+8<endAt(adaptive?.52:.63)&&c.ep.admissible(extraOpening.operators)&&c.contract.valid(extraOpening.operators)){
  const extra=add(extraOpening,'inherited-opening');
  if(!first.includes(extra)){await panel([extra],0,endAt(adaptive?.52:.63));if(extra.draws.length)first.push(extra);}
 }
 let beam=rank(first,1,4);if(beam.length){best=beam[0];notify();}
 let extendFrontier=false;
 if(adaptive&&beam.length>=2&&elapsed()<budget*.61){
  await panel(beam,1,endAt(.65));
  // Spend late samples on new moves only when two independent public draws agree
  // on the same leader and give each contender comparable damage and production.
  const measured=beam.filter(n=>n.draws.length>=2);
  if(measured.length===beam.length){
   const second=select(beam.map(n=>[n.draws[1]]),s.round,s.lp,'new');
   extendFrontier=second===0&&beam.every(n=>Math.abs(n.draws[0][0]-n.draws[1][0])<=1&&Math.abs(n.draws[0][1]-n.draws[1][1])<=3);
  }
 }
 const expansionEnd=extendFrontier ? .86 : .68,childEnd=extendFrontier ? .9 : .78;
 while(beam.length&&rounds<12&&elapsed()<budget*expansionEnd){
  const kids=[];
  if(contact&&rounds===0){
   for(const b of beam.slice(0,2)){
    for(const ops of contactEdits(c,b.dep.operators,b.trace,2)){
     const v=layout(ops,'native-contact-edit');if(v&&!v.draws.length)kids.push(v);
    }
   }
  }
  for(const [i,p] of beam.entries())for(let k=0;k<2&&elapsed()<budget*(extendFrontier ? .88 : .70);k++){
   const n=layout(proposal(p.dep.operators,hashSeed(seed,aligned?rounds:rounds+1,i,k),rounds+k+i),'local');
   if(n&&n.draws.length===0)kids.push(n);
  }
  rounds++;await panel(kids,0,endAt(childEnd));beam=rank([...beam,...kids],1,4);
  if(beam.length){best=beam[0];notify();}if(!kids.length)break;
 }
 const leaders=rank([...unique.values()],1,4);
 for(let ix=1;ix<6&&Date.now()+15<deadline;ix++){
  await panel(leaders,ix,deadline);const qualified=rank(leaders,ix+1,4);
  if(qualified.includes(best)){best=qualified[0];notify();}
  else break;
 }
 return {deployment:best.dep,source:best.kind,simulations:tests,iterations:rounds,ms:elapsed(),budget,compared:unique.size>1,
  ...(study?{raw:raw?.answers??null,rawTime,extendFrontier,chosenSamples:best.draws.length,contextMs:c.ms,nodes:[...unique.values()].map(v=>({kind:v.kind,dep:v.dep,n:v.draws.length,at:v.at}))}:{})};
}
