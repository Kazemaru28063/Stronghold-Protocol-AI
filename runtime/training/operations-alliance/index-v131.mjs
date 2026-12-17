import {createAllianceActor as previous} from './index-v130.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,fixedSetupPreference,fixedTeamSetupPreference} from './index-v130.mjs';
export function createAllianceActor(options={}){
 // Narrow rollout while the visible-wave estimator is validated. Frozen
 // K0/Kazimierz and unrelated routes retain their previous behavior.
 const enabled=(options.route==='sargon'||options.branch==='pepe')&&options.tempoK===.3;
 const actor=previous({...options,tuning:{...options.tuning,...(enabled?{effectiveAirPricing:true}:{})}});
 return enabled?{...actor,version:actor.version+':effective-air-v131'}:actor;
}
