import {createAllianceActor as previous} from './index-v129.mjs';
import {createAllianceActor as siracusaFiveEngine} from './index-v130as.mjs';
import {fixedSetupPreference as previousSetup} from './setup-fixed-v46.mjs';
import {fixedSetupPreference as siracusaSetup} from './setup-fixed-v130as.mjs';
import {BRANCH_ROUTE} from './routes-v118.mjs';

// Only the newly requested fixed-K milestone changes. Other candidates remain
// exactly on their v129 entries; placement and neural weights are unchanged.
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './routes-v118.mjs';
export function createAllianceActor(options={}){
 const route=options.route||BRANCH_ROUTE[options.branch||'russell']||'mixed';
 return route==='siracusa'&&options.tempoK===.6
  ?siracusaFiveEngine({...options,route}):previous(options);
}
export function fixedSetupPreference(pub,c,profile){
 return profile.route==='siracusa'&&profile.tempoK===.6
  ?siracusaSetup(pub,c,profile):previousSetup(pub,c,profile);
}
export function fixedTeamSetupPreference(pub,c,profiles){
 const players=profiles.map(p=>fixedSetupPreference(pub,c,p));
 return {accept:players.every(p=>p.accept),players,source:'v130 narrow Siracusa K0.6 milestone; other setup rules retained'};
}
