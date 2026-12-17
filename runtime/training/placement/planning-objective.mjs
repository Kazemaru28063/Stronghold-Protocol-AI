import {layerGainRoom} from '../operations-cover/layer-cap.mjs';
import {healthCost} from '../value389/reprice453/health.mjs';
import {triggerReward,talentTriggerVersion} from './talent-trigger-value.mjs';
// A per-battle demand score. Native settlement and LP loss are unchanged.
// Layer-derived coins (e.g. Foresight) are already represented by layer weights;
// only the independently paid kill/perfect bounties are added here.
export const objectivePresets=Object.freeze({growth:{leakBudget:4,leak:8},balanced:{leakBudget:2,leak:8},safety:{leakBudget:0,leak:16}});
export function hasZeroPositiveRewardCeiling(s,duckBand){
 const w=planningObjective(s.weights),wave=s.planningWave||s.wave;
 // A sanitized forecast keeps bounty definitions without registering cards.
 // Production events are another positive reward; neither admits a zero cap.
 return !w.talentTriggerVersion&&w.layer===0&&Object.values(w.bonds).every(x=>x===0)&&
  (w.bounty===0||Array.isArray(wave?.spawns)&&s.bandId!==duckBand&&!s.bountyCards?.length&&!s.bountyRequirements?.length&&wave.spawns.every(x=>!x.bounty&&x.tag!=='bounty'));
}
export function planningObjective(weights={}){
 const finite=(x,d)=>Number.isFinite(x)?x:d;
 if(weights.value389)return {...weights,bonds:{...weights.bonds,investShip:0}};
 return {layer:Math.max(0,finite(weights.layer,1)),leak:Math.max(0,finite(weights.leak,8)),leakBudget:Math.max(0,Math.floor(finite(weights.leakBudget,0))),bounty:Math.max(0,finite(weights.bounty,5)),leakCurve:weights.leakCurve==='linear'?'linear':'native-cap',investorLayering:weights.investorLayering===true,bonds:{...weights.bonds,...(weights.investorLayering===true?{}:{investShip:0})},...(weights.talentTriggerVersion===talentTriggerVersion?{talentTriggerVersion,talentTriggerWeights:{...weights.talentTriggerWeights}}:{}),...(weights.bondGainCaps?{bondGainCaps:Object.fromEntries(Object.entries(weights.bondGainCaps).map(([id,v])=>[id,Math.max(0,finite(v,0))]))}:{})};
}
export function scoreOutcome(gains,leaks,weights={},outcome={}){
 // Optional demand cap affects reward only; native gains and settlement are
 // unchanged. In particular, Raid gains beyond reaching50 need no chase bonus.
 const w=planningObjective(weights),weightedLayerGain=Object.entries(gains).reduce((n,[b,v])=>n+Math.min(v,w.bondGainCaps?.[b]??Infinity,outcome.initialLayers?layerGainRoom(b,outcome.initialLayers[b]||0):Infinity)*(w.bonds[b]??w.layer),0),excessLeaks=Math.max(0,leaks-w.leakBudget);
 if(weights.value389){
   const damage=outcome.lpLoss??Math.min(leaks,outcome.lpCap??10);
   const d=weights.value389.ignoreLife?0:Math.max(0,damage),leakPenalty=healthCost(weights.value389.round,weights.value389.hp,d);
   const bountyReward=(outcome.independentCash??outcome.bountyCoins??0)*w.bounty;
   const talentReward=triggerReward(outcome.talentTriggers,w);
   return {score:weightedLayerGain+bountyReward+talentReward-leakPenalty,weightedLayerGain,bountyReward,talentReward,leakPenalty,
     leakBudget:w.leakBudget,excessLeaks,penalizedLeaks:d,objectiveVersion:weights.value389.revision};
 }
 // The evaluator passes the unmodified engine's configured cap. The fallback
 // matches that engine's default and keeps this small pure function usable alone.
 const leakCap=Number.isFinite(outcome.lpCap)?Math.max(0,outcome.lpCap):10;
 const penalizedLeaks=w.leakCurve==='linear'?excessLeaks:Math.max(0,Math.min(leaks,leakCap)-w.leakBudget),leakPenalty=penalizedLeaks*w.leak;
 const bountyCoins=Math.max(0,Number.isFinite(outcome.bountyCoins)?outcome.bountyCoins:0),bountyReward=bountyCoins*w.bounty;
 const talentReward=triggerReward(outcome.talentTriggers,w);
 return {score:weightedLayerGain+bountyReward+talentReward-leakPenalty,weightedLayerGain,leakBudget:w.leakBudget,excessLeaks,penalizedLeaks,leakPenalty,leakCap,leakCurve:w.leakCurve,bountyReward,...(w.talentTriggerVersion?{talentReward,talentTriggerVersion:w.talentTriggerVersion}:{}),objectiveVersion:w.talentTriggerVersion?'demand145':'demand78'};
}
export function withPlanningObjective(s,{preset,leakBudget,leak,layer,bonds,bounty,leakCurve,bondGainCaps}={}){
 if(preset&&!objectivePresets[preset])throw Error('Unknown placement objective preset: '+preset);
 const values={...s.weights,...(preset?objectivePresets[preset]:{}),...(leakBudget!=null?{leakBudget}:{}),...(leak!=null?{leak}:{}),...(layer!=null?{layer}:{}),...(bounty!=null?{bounty}:{}),...(leakCurve!=null?{leakCurve}:{}),...(bonds?{bonds:{...s.weights?.bonds,...bonds}}:{}),...(bondGainCaps?{bondGainCaps:{...s.weights?.bondGainCaps,...bondGainCaps}}:{})};
 return {...s,weights:planningObjective(values)};
}
