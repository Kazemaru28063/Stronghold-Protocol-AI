import {planningView} from '../placement/planning-view.mjs';
// Frozen compact input and joint assignment contract; no recorded target layout.
import assert from 'node:assert/strict';
import {context as compactContext} from '../placement-reconstruction/multiplan/inference.mjs';
import {leafFirstSeeds} from '../placement/leaf-first.mjs';
import {relocateMany} from '../placement/strategy-repair.mjs';
import {legal} from '../placement-reconstruction/extract.mjs';
import {strategyScore} from '../placement/strategy-fields.mjs';
import {signature} from '../placement/environment.mjs';
import {completeDeployment} from '../placement/deployment.mjs';

export function context(s){
 s=planningView(s);
 const c=compactContext(s),at=performance.now();
 c.bank.baselineY=c.base.map((x,i)=>c.bank.choices[i].findIndex(y=>y.key===x.key&&y.dir===x.dir));
 let roots=[c.base];
 if(c.ep.members.length&&!c.ep.admissible(c.base))roots=leafFirstSeeds(c.ep,c.base,4,{maxGenerated:24});
 const initialRoots=roots;
 // Multiple rightmost-row grants can invalidate one another during repair.
 // Retry a wider bounded beam only when the cheap beam found no valid root;
 // do not relax the grant contract or discard a legal multi-copy roster.
 for(const limit of [4,16,64]){
  roots=initialRoots.flatMap(l=>c.contract.valid(l)?[l]:c.contract.repairs(l,relocateMany,{limit})).filter(l=>c.ep.admissible(l)&&c.contract.valid(l));
  if(roots.length){c.fallbackRepairLimit=limit;break;}
 }
 assert.ok(roots.length,'No admissible fallback');c.fallback=roots[0];c.fallbackMs=performance.now()-at;c.ms+=c.fallbackMs;return c;
}
export function decode(c,answers,{shouldStop=()=>false}={}){
 assert.equal(answers.length,4,'Four joint placement heads required');
 const candidates=answers.map((a,mode)=>{
  assert.equal(a.q.length,c.p.choices.length);let layout=a.q.map((j,i)=>c.bank.choices[i][j]);assert.ok(legal(c.p,layout),'Invalid joint assignment');
  if(!c.contract.valid(layout)&&!shouldStop()){const fixed=c.contract.repairs(layout,relocateMany,{limit:8}).filter(l=>c.ep.admissible(l));if(fixed.length)layout=fixed.sort((a,b)=>strategyScore(c.ep,b)-strategyScore(c.ep,a))[0];}
  const admissible=c.ep.admissible(layout)&&c.contract.valid(layout);return{mode,layout,admissible,guide:admissible?strategyScore(c.ep,layout):null};
 });
 const base={mode:'fallback',layout:c.fallback,guide:strategyScore(c.ep,c.fallback)},pool=[...new Map([base,...candidates.filter(a=>a.admissible)].map(a=>[signature(a.layout),a])).values()];
 const chosen=pool.slice().sort((a,b)=>b.guide-a.guide)[0];
 return{candidates,chosenMode:signature(chosen.layout)===signature(base.layout)?'fallback':chosen.mode,deployment:completeDeployment(c.s,chosen.layout),unique:new Set(candidates.filter(a=>a.admissible).map(a=>signature(a.layout))).size};
}
