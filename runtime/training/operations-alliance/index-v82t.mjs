import {validateK} from './fixed-preferences-v25.mjs';
import {createMidCoverActor} from './actor-v82t.mjs';
import {createAllianceActor as positiveK} from './index-v82n.mjs';
import {BRANCHES,BRANCH_ROUTE,ROUTES} from './routes-v21.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE} from './routes-v21.mjs';
export function createAllianceActor({branch='emperor',route=BRANCH_ROUTE[branch]||'mixed',tempoK=0,rng,tuning={}}={}){
 if(tempoK!==0)return positiveK({branch,route,tempoK,rng,tuning});
 validateK(tempoK);if(!ROUTES[route])throw Error('Unknown alliance route '+route);
 if(branch==='lee'&&tempoK<.35)throw Error('老鲤只允许中K以上');
 return createMidCoverActor({branch,rng,tuning:{competitionWeight:.65,counterPlanning:true,counterExtrasScale:.25,developmentPlanning:true,tempoPreference:'continuous-v1',tempoMechanics:'route-v2',promotionPlanning:true,rewardPlanning:true,liquidityPlanning:true,liquidityMode:'tokens',familyDiscipline:true,steadExponent:2,pepeAccess:'356',nativeBuffs:true,multiSaleUpgrade:true,compositionSafety:true,recoveryTiming:true,flexibleMerges:true,...tuning,tempoK,route}});
}

export {fixedSetupPreference,fixedTeamSetupPreference} from './setup-fixed-v46.mjs';
