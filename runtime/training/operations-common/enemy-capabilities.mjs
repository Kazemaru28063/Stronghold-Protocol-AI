import {INVISIBLE_KITS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/content/enemies/invisible.js';

// The encounter family is a pool label. This lookup is the public kit of the
// currently shown enemy. Conditional stealth supplied by terrain or another
// enemy remains the responsibility of the native combat evaluator.
export function hasIntrinsicStealth(enemyKey){
 return Object.hasOwn(INVISIBLE_KITS,enemyKey);
}
