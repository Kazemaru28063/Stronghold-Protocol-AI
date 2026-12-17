import {createAllianceActor as previous} from './index-v138.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,fixedSetupPreference,fixedTeamSetupPreference} from './index-v138.mjs';
export function createAllianceActor(options={}){
 const actor=previous({...options,tuning:{...options.tuning,calibration140:true}});
 return {...actor,version:actor.version+':calibration-v140'};
}
