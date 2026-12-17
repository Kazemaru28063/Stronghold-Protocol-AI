import {layerDelta} from '../value389/observations.mjs';
import {calibratedRevision} from '../value389/value.mjs';
import {withTalentTriggerScoring} from './talent-trigger-value.mjs';

export const fieldEconomyRevision='native-cash-and-production-v1';
export function withFieldEconomy(scene){
 const scored=withTalentTriggerScoring(scene);
 return {...scored,weights:{...scored.weights,fieldEconomy:fieldEconomyRevision}};
}
export function fieldDraw(scene,result){
 const after={...scene.layers};
 for(const [bond,gain] of Object.entries(result.gains))after[bond]=(after[bond]??0)+gain;
 const demand=scene.midCoverDemand;
 const delta=demand?.combined?combinedDelta(scene,after):layerDelta(demand.route,scene.layers,after,scene.round,scene.disabledBonds,calibratedRevision);
 const layers=Object.values(delta).reduce((a,b)=>a+b,0);
 const extra=scene.weights?.fieldEconomy===fieldEconomyRevision
   ? result.bountyReward+result.talentReward : 0;
 if(!Number.isFinite(extra))throw Error('Native field evaluation is missing its economy scores');
 return [Math.max(0,result.lpLoss),layers+extra];
}

export {combinedDelta} from '../../plugin/preference.mjs';
import {combinedDelta} from '../../plugin/preference.mjs';
