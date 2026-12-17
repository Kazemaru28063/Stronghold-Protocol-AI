import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {context} from '../placement-iteration133/context.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {publicPlan378,publicFieldFight,diversePublicForecast378,publicBoss378} from '../placement/public-study378.mjs';
import {projectBossSeat} from '../placement/boss-geometry.mjs';
import {makeBossScenario,evaluateBoss} from '../placement/boss-environment.mjs';
import {evaluate,signature} from '../placement/environment.mjs';
import {fieldDraw,withFieldEconomy} from '../placement/field-score.mjs';
import {select} from '../value389/reteach454/admission.mjs';
import {healthCost} from '../value389/reprice453/health.mjs';
import {enforceSiracusaPartner} from '../placement/siracusa-partner.mjs';
import {gravelLaneCandidates,nearestGravelCandidates,wantsGravelLane,gravelAirCandidates,pureGravelAirWave,gravelAirThreat} from '../placement/kazimierz-lane.mjs';
import {swallowingTree} from '../placement/placement-doctrine.mjs';
import {relayStarts} from '../placement/relay588.mjs';
import {roleStarts,compareJoint} from '../tempo385/role594.mjs';
Object.assign(process.env,{STRONGHOLD_OPS558:'1',SP_REV560:'27',KAZ440_LAYOUT:'1'});
export const model=path.resolve('../placement-data394/comparison/specialist/current.pt');
export const read=f=>JSON.parse(fs.readFileSync(f)),gz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
export const tasks=process.env.SP_LOCK629 ? [] : read('tasks.json');
export function write(f,obj){
 fs.mkdirSync(path.dirname(f),{recursive:true});
 const json=JSON.stringify(obj);fs.writeFileSync(f+'.tmp',f.endsWith('.gz')?gzipSync(json,{level:2}):json);fs.renameSync(f+'.tmp',f);
}
export const seed=(t,s,i)=>createHash('sha256').update([t.salt,s,i].join('-')).digest().readUInt32LE()>>>1;
export const seeds=(q,s,len)=>Array.from({length:len},(_,i)=>seed(q,s,i));
export const mean=a=>a.reduce((v,x)=>v+x,0)/a.length;
export const low=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(.1*a.length)-1];
export function scene(q){
 const root='../tempo385/runs/'+q.path+'/';
 if(q.t>=14){
  const {scenario}=gz(root+'boss-scene-'+q.t+'.gz');
  assert.equal(scenario.team.length,1);
  const boss=publicBoss378(scenario);boss.team[0].route=q.r;
  delete boss.team[0].retainedOwnDeployment;
  const s=projectBossSeat(boss,0);return {q,s,boss};
 }
 const {s:raw,preview,job}=gz(root+'scene-'+q.t+'-0.gz');
 assert.equal(job.env,q.env);assert.equal(raw.round,q.t);assert.equal(raw.midCoverDemand.route,q.r);
 const s=publicPlan378(withFieldEconomy(raw),preview);
 return {q,s,fight:publicFieldFight(s,null),preview};
}
export function setup(q){
 const m=scene(q);
 if(m.s.lp<=0)throw Error('already dead');
 const c=context(m.s);m.c=c;
 // Road redeployment grants do not bind the terminal attack. For a boss,
 // use the same connected acyclic tree criterion as the native boss planner.
 if(m.boss){
  c.contract={...c.contract,enabled:false,valid:()=>true};
  c.ep.admissible=op=>swallowingTree(op,c.ep.members).valid;
 }
 m.valid=op=>op?.length===c.bank.N&&new Set(op.map(u=>u.key)).size===op.length&&op.every((u,i)=>c.p.choices[i].some(v=>v.key===u.key&&v.dir===u.dir))&&c.ep.admissible(op)&&c.contract.valid(op);
 m.make=(op,previous)=>completeDeployment(m.s,op,{mode:'repair',previous});
 m.fallback=m.make(c.fallback);
 assert(m.valid(m.fallback.operators),'fallback failed');
 return m;
}
export function aligned(m,dep){
 const {q,s}=m;
 const route=q.k==='duyaoye'?'yan':q.k==='chiave'?'siracusa':q.k==='emperor'&&q.t<14?'kazimierz':null;
 if(!route)return dep;
 const f=enforceSiracusaPartner(s,dep,route);
 if(m.valid(f.deployment.operators))return f.deployment;
 return dep;
}
export function ruleOptions(m,dep=m.fallback,limit=3){
 const {q,c,s,boss}=m,opts=[],seen=new Set();
 function add(d,source){
  if(d&&m.valid(d.operators)&&!seen.has(signature(d))){opts.push({d,source});seen.add(signature(d));}
 }
 if(!boss&&wantsGravelLane(s)){
  if(!pureGravelAirWave(s)){
   const g=gravelLaneCandidates(c,dep.operators);
   if(g.length)for(const row of nearestGravelCandidates(c,g).slice(0,limit))add(m.make(row.layout,dep),row.kind);
  }
  if(gravelAirThreat(s))for(const row of gravelAirCandidates(c,dep.operators).slice(0,limit))add(m.make(row.layout,dep),row.kind);
 }
 add(aligned(m,dep),'anchor');
 if(boss&&c.ep.members.length>=3){
  const links=c.ep.members.map(i=>s.roster[i].uid);
  for(const v of relayStarts(boss,dep,links).slice(0,limit))add(v.deployment,'relay');
 }
 if(boss&&q.k==='duyaoye'){
  let j=0;for(const opt of roleStarts(boss,dep)){add(opt.deployment,'roles');if(++j>=limit)break;}
 }
 return opts;
}
export function info(m,d){
 const {s,c}=m,op=d.operators;
 const t=swallowingTree(op,c.ep.members);
 return {legal:m.valid(op),chain:c.ep.members.length?t.valid:null,members:c.ep.members.length,leaves:t.leaves.length,gravel:wantsGravelLane(s)?(pureGravelAirWave(s)?'air':'ground'):null};
}
export function measure(m,d,tag,i){
 const {q,s,boss}=m,b=seed(q,tag+'/fight',i),wave=seed(q,tag+'/escort',i);
 if(boss){
  const r=evaluateBoss(makeBossScenario({...boss,waveSeed:wave}),[d],b);
  return [+(r.victory&&r.lpRemaining>0),r.lpRemaining,r.time,r.damageFraction,r.bossDps];
 }
 const r=evaluate(m.template?m.fight:diversePublicForecast378(m.fight,wave),d,b);
 return fieldDraw(s,r);
}
export function rank(m,draws){
 if(m.boss)return draws.reduce((top,z,i)=>compareJoint(z,draws[top])<0?i:top,0);
 return select(draws,m.q.t,m.s.lp,'new',undefined,m.s.midCoverDemand?.healthFactor??1);
}
export function stat(m,draws){
 if(m.boss)return {win:mean(draws.map(r=>r[0])),minHp:Math.min(...draws.map(v=>v[1])),hp:low(draws.map(v=>v[1])),dps:mean(draws.map(r=>r[4])),damage:mean(draws.map(r=>r[3]))};
 const hp=m.s.lp,live=draws.filter(r=>r[0]<hp);
 return {win:live.length/draws.length,hp:low(draws.map(r=>Math.max(0,hp-r[0]))),loss:mean(draws.map(r=>Math.min(hp,r[0]))),gross:mean(draws.map(r=>r[1])),net:live.length?mean(live.map(r=>r[1]-healthCost(m.q.t,hp,r[0]))):null};
}
export function y(m,dep){
 const v=dep.operators.map((x,i)=>m.c.bank.choices[i].findIndex(q=>q.key===x.key&&q.dir===x.dir));
 assert(v.every(j=>j>=0));return v;
}
export function features(m){
 const {N,T,P,keys,attributes,masks,choices}=m.c.bank;
 return {id:m.q.id,input:m.c.input,bank:{N,T,P,keys,attributes,masks,choices}};
}
