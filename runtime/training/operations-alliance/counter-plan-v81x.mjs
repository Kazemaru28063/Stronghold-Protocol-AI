import {counterFieldScore as previous} from './counter-base-v81x.mjs';
export {visibleCounterNeeds,counterKit,counterCoverage,reserveCounterValue,counterOption} from './counter-base-v81x.mjs';

// The current wave is already public. A hit-count repair that is bought for
// this wave must compete meaningfully with another copy of a generic holder.
// Inventory option values and future-wave acquisition incentives are unchanged.
export function counterFieldScore(o,c,ps,options={}){
 const base=previous(o,c,ps,options);
 if(!base.needs.timesNow)return base;
 const hits=base.needs.timesAirNow?base.coverage.hitAir:base.coverage.hitGround;
 const gap=Math.max(0,2-hits),oldScale=options.counterExtrasScale??1;
 const fieldScale=Math.max(oldScale,.5);
 const adjustment=(fieldScale-oldScale)*(Math.min(2,hits)*2-gap*7);
 return{...base,value:base.value+adjustment,currentHitCalibration:{oldScale,fieldScale,adjustment,scope:'current public TIMES wave only; no inventory or unknown-future bonus'}};
}
