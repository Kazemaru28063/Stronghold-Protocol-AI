import {middlePlacementDemand as previous} from './demand-all-v21.mjs';
import {raidCover} from './routes-v46.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 const d=previous(o,counts,k,options);
 if(d.route==='kazimierz'){
  d.kazBranch=raidCover({...options,tempoK:k})?'raid-cover':'indom-raid';
  if(d.kazBranch==='raid-cover'){d.weights.bonds.indomShip=0;for(const id of ['steadShip','deputShip'])if(counts[id]?.active)d.weights.bonds[id]=o.public.round<11?.3:.1;if(counts.raidShip?.active)d.weights.bonds.raidShip=Math.max(.8,d.weights.bonds.raidShip||0);delete d.weights.bondGainCaps.raidShip;}
  else if(counts.indomShip?.active){
   const startup=counts.indomShip.layers<200;
   if(startup)d.weights.bonds.indomShip*=2;
   // Once the revive engine is online, its output is Kaz layers rather than
   // surplus Indom. Raid50 is a deadline, not an early distraction.
   if(counts.kazimierzShip?.active&&!['boss','hidden'].includes(d.kind)&&o.public.round<14)d.weights.bonds.kazimierzShip*=startup?1:3;
   if(counts.raidShip?.active&&counts.raidShip.layers<50)d.weights.bonds.raidShip*=o.public.round<10?.3:1;
  }
  if(d.kazBranch==='indom-raid'&&d.battleLayersEnabled){
   d.kazTransferPhase=(counts.indomShip?.layers||0)<150?'indom-startup':'raid-and-kaz';
   // Fifty Raid is the first important threshold, not zero marginal value.
   if(counts.raidShip?.active&&counts.raidShip.layers>=50){d.weights.bonds.raidShip=Math.max(.25*k,d.weights.bonds.raidShip||0);delete d.weights.bondGainCaps.raidShip;}
   // Extreme K is intentionally evaluated with support. It must not silently
   // become a zero-leak policy near r13. Death remains a reported team failure.
   if(k>=1&&d.visibleEnemyCount!==null){d.leakBudget=d.visibleEnemyCount;d.rawBudget=d.leakBudget;d.weights.leakBudget=d.leakBudget;d.helperPriority=0;d.supportAssumption='team catches own leaks; not guaranteed survival';}
  }
  d.gravelSacrifice=d.kazBranch==='indom-raid'&&!!counts.indomShip?.active;
  d.kazLowCover=raidCover({...options,tempoK:k});
  d.kazBranchReason=options.kazBranchReason??'saved-state';
 }
 return d;
}
