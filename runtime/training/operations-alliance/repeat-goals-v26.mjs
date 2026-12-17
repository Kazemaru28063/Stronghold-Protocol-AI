import {repeatDemand as legacy} from './mechanisms-v21.mjs';
// A search prior, not a field quota or prohibition on additional instances.
// Actual purchases still compete on the complete lineup and paid promotion cost.
export function repeatDemand(o,c,r,route){
 const base=legacy(o,c,r,route);
 if(route!=='victoria'||r.canonicalFullName!=='薄绿')return base;
 const desired=Math.max(1,Math.min(4,Math.floor((o.own.deployCap||8)/2)));
 return {...base,desired,missing:Math.max(0,desired-base.owned),value:base.owned>0&&base.owned<desired?4/Math.sqrt(base.owned):0,
  reason:'Independent Mint skill/stack instances remain searchable after the first; four is a bounded search prior, not a hard lineup limit'};
}
