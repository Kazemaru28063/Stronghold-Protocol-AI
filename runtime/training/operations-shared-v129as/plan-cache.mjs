import {createRetirementLedger} from '../operations-common/retirement-ledger.mjs';
import {canReuseAfterRefresh,rebaseEmptyShopFrame} from './refresh-attention.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {itemFinance,chessFinance} from '../operations-cover/economy-rules.mjs';
import {inferStrategy} from './strategy.mjs';
import {materializeContract} from './materialize.mjs';
import {createStrategyCacheFactory} from '../operations-common/plan-cache.mjs';
export const createStrategyCache=createStrategyCacheFactory({createRetirementLedger,canReuseAfterRefresh,rebaseEmptyShopFrame,assets,itemFinance,chessFinance,inferStrategy,materializeContract});
