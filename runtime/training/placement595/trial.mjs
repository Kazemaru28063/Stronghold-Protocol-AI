// Roster locked at entry. Decision code never receives held battles or their outcomes.
import {timedField} from '../placement/timed-field.mjs';
import {timedBoss} from '../value389/tempo395-budget.mjs';
import {staged}from './staged.mjs';
import {signature} from '../placement/environment.mjs';
import {decode} from '../placement-iteration133/decode.mjs';
import {publicRace,check}from './policy.mjs';
import {skeleton}from './skeleton.mjs';
import {attachTemplate}from './catalog.mjs';
import {setup,measure,seed}from './common.mjs';
import assert from 'node:assert/strict';
const key=d=>signature(d);
export function previewCase(q){
 const t0=performance.now(),m=setup(q);
 attachTemplate(m);
 const simplePrep=performance.now()-t0-(m.c.ms||0);
 const sk=skeleton(m);
 const prep=performance.now()-t0;
 return {m,sk,prep,simplePrep:Math.max(0,simplePrep)};
}
export async function openings(task,worker,maxMs=Infinity){
 const {m,sk}=task,c=m.c;
 const start=performance.now(),stop=()=>performance.now()-start>maxMs;
 const prediction=await worker.infer(c.bank,c.input);
 const parsed=decode(c,prediction.answers,{shouldStop:stop,rootLimit:8});
 const raw=prediction.answers.map((h,i)=>{
   const op=h.q.map((j,k)=>c.p.choices[k][j]);
   return {source:'raw'+i,d:m.valid(op)?m.make(op):null};
 });
 const decoded=[],protectedHeads=[];
 for(const h of parsed.candidates){
  if(!h.admissible||!m.valid(h.layout))continue;
  const d=m.make(h.layout),source='h'+h.mode;
  decoded.push({d,source});
  const v=sk.project(d,stop);
  if(v)protectedHeads.push({d:v,source:source+'-guarded'});
 }
 return {raw,decoded,protectedHeads,prediction,spent:performance.now()-start};
}
function unique(rows){
 const seen=new Set();
 return rows.filter(x=>{if(!x?.d||seen.has(key(x.d)))return false;seen.add(key(x.d));return true;});
}
// The retained baseline competes on every field. Alternative geometries keep
// hard dependencies; soft differences have to beat the incumbent in play.
export async function plan(task,worker,budget,{original=false,adaptive=false}={}){
 const {m,sk}=task,q=m.q,anchor=sk.anchor,prep=original?task.simplePrep:task.prep;
 const start=performance.now(),elapsed=()=>performance.now()-start+prep,left=()=>budget-elapsed();
 const result={budget,prep,steps:[],raw:[],decoded:[],projections:[],offered:[],seen:[],sim:0};
 let best=anchor;
 const done=()=>{
  assert(m.valid(best.d.operators));
  return {...result,final:best,ms:elapsed(),anchorRelations:sk.accepts(best.d.operators)};
 };
 const publish=node=>{if(node&&left()>=0&&m.valid(node.d.operators))best=node;};
 const seen=new Map(),remember=(d,source)=>{if(d&&m.valid(d.operators))seen.set(key(d),{d,source});};
 const stopMargin=()=>left()<=Math.max(45,budget*.018);
 let ready=null;
 if(!original&&left()>110){
  const starts=await openings(task,worker,Math.max(20,Math.min(425,left()*.30)));
  ready=starts.prediction;
  result.raw=starts.raw;result.decoded=starts.decoded;result.projections=starts.protectedHeads;
  const options=unique([anchor,...starts.protectedHeads,...sk.valid.slice(1,3),...starts.decoded]);
  const end=Math.min(budget-40,Math.max(915,budget*(m.boss?.31:.285)));
  const begin=elapsed();
  // With small budgets admit at most one challenger. Price an entire paired
  // comparison before beginning another screen; never publish partial evidence.
  let count=0;
  const stop=()=>{const avg=count?(elapsed()-begin)/count:(m.boss?310:78);count++;return elapsed()+Math.max(20,avg*1.28)>end;};
  const short=budget<=4000||!!m.boss;
  const race=adaptive&&short?staged(m,options.slice(0,6),()=>end-elapsed()):publicRace(m,options.slice(0,short?4:7),{screens:1,tests:short?2:4,tag:'fast595',top:short?1:2,stop});
  result.sim+=race.calls;
  result.offered=options.slice(0,race.screened);
  for(const o of result.offered)remember(o.d,o.source);
  result.steps.push({key:'race',elapsed:elapsed(),calls:race.calls,compared:race.trace.length,source:race.best.source});
  publish(race.best);
 }
 if(!original&&budget<=1000){result.seen=[...seen.values()];return done();}
 const reserve=original?35:m.boss?Math.min(2950,budget*.26):Math.min(1320,Math.max(410,budget*.21));
 const spend=left()-reserve;
 let proposal=null;
 if(spend>(m.boss?360:90)){
  if(m.boss){
   try{
    const decision=await timedBoss(m.boss,spend,{earlyConnected:true,retained:original?null:[best.d],
     progress:v=>{const d=v.deployments[0];if(v.simulations)remember(d,'native-boss');
      // Keep the last in-budget production checkpoint even if thread teardown is late.
      if(original)publish({d,source:'native-boss'});}});
    proposal={d:decision.deployments[0],source:'native-boss'};
    result.sim+=decision.simulations;
   }catch(e){if(!String(e).includes('before BOSS deadline'))throw e;result.bossTimeout=true;}
  }else{
   const same=ready?{infer:async()=>ready}:worker;
   const decision=await timedField({scene:m.s,preview:m.preview,factions:m.factions,worker:same,
    seed:seed(q,'beam',0),budget:spend,mode:'mixed',shortPolicy:true,screenRootsFirst:true,study:true,
    incumbent:original?null:best.d,extraOpening:original?null:anchor.d});
   proposal={d:decision.deployment,source:decision.source};
   result.sim+=decision.simulations;
   for(const v of decision.nodes.filter(v=>v.n>0).sort((a,b)=>b.n-a.n).slice(0,4))remember(v.dep,v.kind);
   result.compared=decision.nodes.filter(v=>v.n>0).length;
  }
  result.steps.push({key:'search',elapsed:elapsed(),source:proposal?.source});
 }
 if(proposal?.d&&m.valid(proposal.d.operators)){
  remember(proposal.d,proposal.source);
  if(original)publish(proposal);
  else if(key(proposal.d)!==key(best.d)&&!stopMargin()){
   const ref=[],alt=[];
   for(let i=0;i<6&&!stopMargin()&&(!m.boss||left()>300);i++){
    ref.push(measure(m,best.d,'finalist',i));result.sim++;
    if(stopMargin()||m.boss&&left()<180)break;
    alt.push(measure(m,proposal.d,'finalist',i));result.sim++;
   }
   const n=alt.length-alt.length%2;
   if(n>=2&&check(m,ref.slice(0,n),alt.slice(0,n)))publish(proposal);
   result.steps.push({key:'recheck',elapsed:elapsed(),n,source:best.source});
  }
 }else if(proposal)result.reject='hard-invalid';
 result.seen=[...seen.values()].slice(-8);
 return done();
}