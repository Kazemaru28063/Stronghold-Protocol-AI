import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {remaining} from './opportunities.mjs';

// Generic readiness for exercising a visible upgrade/merge option. Routes
// supply production goals; this module never invents a card or future shop.
export function accumulationReadiness(o,c,d,triples=[]){
 const a=d.search.accumulation;
 if(!a||o.own.shop.level!==a.tier)return {enabled:false,commit:true};
 const groups=normalGroups(o,c),eligible=new Set(d.search.bridgeIds||[]);
 const pairs=[...groups].filter(([id,ps])=>ps.length>=(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-1&&eligible.has(id)&&remaining(o,id)!==0).map(([id])=>id);
 // A visible two-copy purchase can turn one owned copy into a real bridge;
 // it counts once, never once per shop slot or once per held duplicate.
 const options=new Set([...pairs,...triples.map(t=>t.id)]);
 const round=o.public.round,desiredPairs=Math.max(1,Math.ceil(a.earlyPairs-Math.max(0,round-a.relaxFrom)/a.relaxEvery));
 const late=round>=a.leaveBy,productionReady=a.productionUnits>=a.productionTarget;
 const commit=!!a.keyReady&&(late||options.size>=desiredPairs&&productionReady);
 return {enabled:true,commit,round,desiredPairs,effectivePairs:pairs.length,pairIds:pairs,
   visiblePortfolio:options.size,productionReady,productionUnits:a.productionUnits,productionTarget:a.productionTarget,
   late,keyReady:a.keyReady,reason:!a.keyReady?'starter-missing':late?'remaining-time':!productionReady?'grow-production':options.size<desiredPairs?'build-pairs':'portfolio-ready'};
}

