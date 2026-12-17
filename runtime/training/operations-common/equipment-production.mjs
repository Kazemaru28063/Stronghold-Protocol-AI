import {productionTriggerWeights} from '../placement/talent-trigger-value.mjs';

// Same production-event prior as layout evaluation, not a prediction of which
// random item will be drawn. Current gifts are already inventory; count only
// the next prep opportunity. Existing loose-stock discount remains explicit.
export function equipmentProductionValue(o,g,looseCount){
 if(g.effectKey!=='SERVER_POOL_EQUIP')return null;
 const opportunity=o.public.round<14?1:0;
 const trigger=productionTriggerWeights[g.garrisonId]??0;
 const value=opportunity*trigger*(looseCount>=4?.35:.8);
 return {known:0,future:value,nextPrepEquipment:value};
}

// Keep a subset of recurring value separately: that draw can already pay at
// the next preparation. The rest of the forecast keeps its original horizon.
export function growthOverHorizon(channels,horizon){
 return channels.value*horizon+(channels.nextPrepEquipment||0)*Math.max(0,1-horizon);
}

export function ordinaryGrowthHorizon(round){
 return Math.min(1.8,Math.max(0,14-round)/4);
}

export function bestPrepStartCopy(pieces,carrier,garrisons,valueOf,horizon){
 let best=null;
 for(const target of pieces){
  if(target.uid===carrier.uid)continue;
  let future=0,nextPrepEquipment=0;
  for(const g of garrisons(target)){
   if(g.eventType!=='SERVER_PREP_START'||g.effectKey==='SERVER_FRONT_SAME_EFFECT_PREP_START')continue;
   const v=valueOf(g,carrier);
   future+=v.future;
   nextPrepEquipment+=v.nextPrepEquipment||0;
  }
  const score=growthOverHorizon({value:future,nextPrepEquipment},horizon);
  if(score>0&&(!best||score>best.score))best={target,future,nextPrepEquipment,score};
 }
 return best;
}
