import {validateContract as validatePlan} from '../operations-common/contract.mjs';
export {VALUE_SCALE, fundingTolerance, purchasePriority, assertData} from '../operations-common/contract.mjs';

export const CONTRACT_VERSION='stronghold.strategy-operations/3';
export function validateContract(plan){
 validatePlan(plan,CONTRACT_VERSION);
 for(const frame of plan.frames){
  if(['search','allowUpgrade','allowPaidRefresh','holdForStrength','afterPurchases','freeze'].some(k=>k in frame))
   throw Error('Shop access belongs to operations; supply nextKeyTier and refreshControl');
  if(Object.keys(frame.economy?.reservePolicy||{}).some(k=>k!=='preferOpeningCoin'))
   throw Error('Shop access cannot be supplied through reservePolicy');
 }
 return plan;
}
