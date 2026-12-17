import {tempoWeights} from './routes-v21.mjs';
export const continuousTempo=o=>Number.isFinite(o.tempoK);
export const preferenceWeights=k=>({now:tempoWeights(k).now,opportunity:.25+1.75*k,transition:tempoWeights(k).teaching});
export function preferenceScore(){throw Error('Use allianceScore');}
