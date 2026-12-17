import {createAllianceActor as previous,BRANCH_ROUTE} from './index-v131.mjs';
import {createAllianceActor as siracusa} from './index-v130as.mjs';
import {fixedSetupPreference as oldSetup} from './index-v131.mjs';
import {fixedSetupPreference as strictSetup} from './setup-fixed-v130as.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './index-v131.mjs';
export function fixedSetupPreference(pub,c,p){return p.route==='siracusa'&&p.tempoK===1?strictSetup(pub,c,{...p,tempoK:.6}):oldSetup(pub,c,p);}
export function fixedTeamSetupPreference(pub,c,profiles){const players=profiles.map(p=>fixedSetupPreference(pub,c,p));return {accept:players.every(p=>p.accept),players,source:'v138 high Siracusa shared setup'};}
export function createAllianceActor(options={}){
 const route=options.route||BRANCH_ROUTE[options.branch||'russell']||'mixed';
 const next={...options,route,tuning:{...options.tuning,stageGoals138:true,siracusaHighInheritance:route==='siracusa'&&options.tempoK===1}};
 const actor=route==='siracusa'&&options.tempoK===1?siracusa(next):previous(next);
 return {...actor,version:actor.version+':stage-goals-v138'};
}
