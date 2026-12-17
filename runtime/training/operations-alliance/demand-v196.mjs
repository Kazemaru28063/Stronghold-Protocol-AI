import {middlePlacementDemand as previous} from './demand-v109.mjs';
import {responsibility196} from './responsibility-v196.mjs';
import {valueDemand} from '../value389/value.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 if(process.env.STRONGHOLD_VALUE389==='1')return valueDemand(o,counts,options);
 const d=previous(o,counts,k,options),t=responsibility196(o,{...options,tempoK:k});
 const count=d.visibleEnemyCount||0,pre=Math.max(0,Math.min(1,(t.start-o.public.round)/3));
 const fraction=t.phase==='boss'?0:t.solo?.08:k*.5*pre+.08*t.catchUp;
 d.rawBudget=count*fraction;d.leakBudget=Math.floor(d.rawBudget);d.weights.leakBudget=d.leakBudget;
 d.helperPriority=t.cover;d.supportWindow=[t.start,t.end];d.stabilizationWindow=[t.start,t.end];
 for(const id of Object.keys(d.weights.bonds))d.weights.bonds[id]*=t.growth;
 d.scope+='; v196 continuous responsibility interval; soft budget is not an HP guarantee';
 return d;
}
