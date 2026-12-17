import {createAllianceActor as previous,BRANCH_ROUTE} from './index-v93.mjs';
import {createAllianceActor as sargonMid} from './index-v109.mjs';
import {createAllianceActor as yanMid} from './index-v117.mjs';
import {createAllianceActor as yanGrowth} from './index-v118.mjs';
export {fixedSetupPreference,fixedTeamSetupPreference,ROUTES,BRANCHES,BRANCH_ROUTE} from './index-v93.mjs';
// Dispatch only the three combinations accepted by the 2026-10-26 correction study.
// Every other route/K keeps the previous implementation; this is not continuous-K validation.
export function correctionProfile(route,k){
 if(route==='sargon'&&k===.3)return {implementation:'v109',tuning:{}};
 if(route==='yan'&&k===.3)return {implementation:'v117d',tuning:{yanFiveAccess:'direct'}};
 if(route==='yan'&&k===.6)return {implementation:'v118',tuning:{}};
 return {implementation:'v93',tuning:{}};
}
export function createAllianceActor(o={}){
 const route=o.route||BRANCH_ROUTE[o.branch||'russell']||'mixed',k=o.tempoK??0,p=correctionProfile(route,k);
 const make=p.implementation==='v109'?sargonMid:p.implementation==='v117d'?yanMid:p.implementation==='v118'?yanGrowth:previous;
 return make({...o,route,tempoK:k,tuning:{...p.tuning,...o.tuning}});
}
