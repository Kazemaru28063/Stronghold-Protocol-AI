import {withStrategyFactsScope} from './strategy-facts.mjs';
import {withFastAssets199 as coverAssets} from '../operations-cover/identity.mjs';
import {withFastAssets199 as allianceAssets} from '../operations-alliance/identity.mjs';
import {withMembershipCache199} from '../operations-alliance/membership.mjs';

// Synchronous inference only: no state survives an action or observation.
// These scopes change allocation/repeated lookup cost, not candidate limits.
export function withStrategyReadScope(infer){
 return withStrategyFactsScope(()=>coverAssets(()=>allianceAssets(()=>withMembershipCache199(infer))));
}
