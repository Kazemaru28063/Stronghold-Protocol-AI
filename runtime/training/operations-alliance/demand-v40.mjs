import {middlePlacementDemand as previous} from './demand-all-v21.mjs';
import {raidCover} from './routes-v40.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 const d=previous(o,counts,k,options);
 if(d.route==='kazimierz'){
  d.kazBranch=raidCover({...options,tempoK:k})?'raid-cover':'indom-raid';
  if(d.kazBranch==='raid-cover'){d.weights.bonds.indomShip*=.35;if(counts.raidShip?.active)d.weights.bonds.raidShip=Math.max(.8,d.weights.bonds.raidShip||0);delete d.weights.bondGainCaps.raidShip;}
  else if(counts.indomShip?.active){
   const startup=counts.indomShip.layers<200;
   if(startup)d.weights.bonds.indomShip*=2;
   // Once the revive engine is online, its output is Kaz layers rather than
   // surplus Indom. Raid50 is a deadline, not an early distraction.
   if(counts.kazimierzShip?.active&&!['boss','hidden'].includes(d.kind)&&o.public.round<14)d.weights.bonds.kazimierzShip*=startup?1:3;
   if(counts.raidShip?.active&&counts.raidShip.layers<50)d.weights.bonds.raidShip*=o.public.round<10?.3:1;
  }
  d.gravelSacrifice=!!counts.indomShip?.active;
 }
 return d;
}
