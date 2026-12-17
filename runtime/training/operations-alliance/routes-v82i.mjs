import {routeSpec as previous,raidCover} from './routes-v46.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,routeName,tempoWeights,resolveBranches,raidCover} from './routes-v46.mjs';
// Fixed-route teaching scope, not a change to native covenant effects.
export function routeSpec(o,options={}){
 const spec=previous(o,options);
 if(spec.home!=='kazimierzShip'||!(options.tempoK>0))return spec;
 return {...spec,side:raidCover(options)?['raidShip','steadShip','deputShip']:['indomShip','raidShip']};
}
