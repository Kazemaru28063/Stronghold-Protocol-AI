// Repair each head from its OWN predicted geometry. The old decoder repaired
// grant constraints but silently discarded every invalid Aegir swallow chain.
import {decode as legacyDecode} from '../placement-network/context.mjs';
import {leafFirstSeeds} from '../placement/leaf-first.mjs';
import {strategyScore} from '../placement/strategy-fields.mjs';
import {relocateMany} from '../placement/strategy-repair.mjs';
import {openingAnchor} from '../placement/local-anchors.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {signature} from '../placement/environment.mjs';
export function decode(c,answers,limits={}){
 const stop=limits.shouldStop??(()=>false),cache=new Map();
 let repaired=0;
 const fixed=answers.map(a=>{
  const layout=a.q.map((j,i)=>c.bank.choices[i][j]);
  if(!c.ep.members.length||c.ep.admissible(layout)||stop())return a;
  const k=a.q.join('/');if(cache.has(k)){repaired++;return {...a,q:cache.get(k)};}
  const cap=limits.rootLimit??24;
  const roots=leafFirstSeeds(c.ep,layout,cap,{maxGenerated:cap,shouldStop:stop}).flatMap(l=>c.contract.valid(l)?[l]:stop()?[]:c.contract.repairs(l,relocateMany,{limit:8})).filter(l=>c.ep.admissible(l)&&c.contract.valid(l));
  if(!roots.length)return a;
  const distance=l=>l.reduce((n,q,i)=>{const [r,col]=q.key.split(',').map(Number),[r0,c0]=layout[i].key.split(',').map(Number);return n+(q.key===layout[i].key?0:4)+.2*(Math.abs(r-r0)+Math.abs(col-c0))+(q.dir===layout[i].dir?0:.25);},0);
  const best=roots.sort((a,b)=>distance(a)-distance(b)||strategyScore(c.ep,b)-strategyScore(c.ep,a))[0];repaired++;
  const indices=best.map((p,i)=>c.bank.choices[i].findIndex(x=>x.key===p.key&&x.dir===p.dir));
  cache.set(k,indices);return {...a,q:indices};
 });
 const result=legacyDecode(c,fixed,limits),start=result.deployment.operators;
 // The legal fallback has already received exactly one local pass. Repeating
 // it here can push a sacrifice four tiles ahead, outside its intended lane.
 const polished=result.chosenMode==='fallback'||stop()?start:openingAnchor(c,start);
 if(signature(start)!==signature(polished)){
  result.initialBeforeRepair=result.deployment;
  result.deployment=completeDeployment(c.s,polished,{mode:'repair',previous:result.deployment});
 }
 return {...result,swallowHeadRepairs:repaired,decoderVersion:'leaf-head-v133'};
}
