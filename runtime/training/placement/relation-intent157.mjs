import {data} from './environment.mjs';
import {compileIntents156} from './relation-intent156.mjs';
// Conditional three-node opportunities: amplifier -> recipient <- skill grant.
// Additional potential is available ONLY when both spatial edges are realized.
export function compileIntents157(p,ep){
 const base=compileIntents156(p,ep),groups=base.groups.map(g=>g.slice());
 for(const gifts of base.groups.filter(g=>g[0].type==='grant'))for(const gift of gifts){
  const sourceGarrison=p.gs[gift.source].find(g=>g.garrisonId===gift.garrisonId),child=data.garrisons[sourceGarrison?.bbStr?.give_garrison_id];if(!child)continue;
  const augmented={...p,gs:p.gs.map((gs,i)=>i===gift.target?[...gs,child]:gs)};
  const options=compileIntents156(augmented,ep).groups.filter(g=>g[0].type==='battle').flat().filter(e=>e.target===gift.target&&e.source!==gift.source);
  for(const e of options){
   let g=groups.find(g=>g[0].source===e.source&&g[0].type==='battle');if(!g){g=[];groups.push(g);}
   const original=g.filter(x=>x.target===e.target&&!x.requires).reduce((n,x)=>Math.max(n,x.weight),0);
   if(e.weight<=original+1e-8)continue;
   const candidate={...e,requires:[gift],potential:'finite bonus conditional on actual skill grant; no free granted trait'};
   if(!g.some(x=>x.target===candidate.target&&x.requires?.[0]?.source===gift.source))g.push(candidate);
  }
 }
 return {...base,groups:groups.filter(g=>g.length).map(g=>g.sort((a,b)=>b.weight-a.weight||a.target-b.target)),scope:base.scope+' Conditional grant prerequisites included.'};
}
