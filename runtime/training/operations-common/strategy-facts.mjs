import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from '../operations-alliance/membership.mjs';

// Strategy-private facts. No action, valuation, target or economic permission.
// Unknown counters stay unknown; inventory snapshots cannot reconstruct native
// round acquisition counts (merges, gifts and sold pieces would be lost).
let scope=null;
export function withStrategyFactsScope(fn){const previous=scope;scope=new WeakMap();try{return fn();}finally{scope=previous;}}
export function strategyFacts(o,c,options){
 // Only the option-free immutable inventory view is cached. Counter snapshots
 // may differ even for the same observation and are never reused this way.
 if(scope&&options===undefined){let cache=scope.get(c);if(!cache){cache=new WeakMap();scope.set(c,cache);}if(cache.has(o))return cache.get(o);const facts=readFacts(o,c,{});cache.set(o,facts);return facts;}
 return readFacts(o,c,options||{});
}
function readFacts(o,c,options){
 const units=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const byBase=new Map(),namesByBond=new Map();
 for(const p of units){
  const r=c.chess[p.id];if(!byBase.has(r.baseId))byBase.set(r.baseId,[]);byBase.get(r.baseId).push(p);
  for(const id of pieceBonds(p,c)){if(!namesByBond.has(id))namesByBond.set(id,new Set());namesByBond.get(id).add(r.canonicalFullName);}
 }
 const round=o.public.round,bossRound=o.public.bossRound||14,lastRound=o.public.hiddenRound||bossRound+1;
 const counter=key=>{const x=options[key],known=x?.round===round&&Number.isFinite(x.count);return{known,value:known?Math.max(0,x.count):0,source:known?(x.source||x.confidence||'visible-round-ledger'):'unknown-current-round'};};
 let ownedMembership;
 return{units,byBase,namesByBond,get ownedMembership(){return ownedMembership??=memberCounts(o,c,units.map(p=>p.uid));},
  capacity:o.own.deployCap||8,handFree:o.own.hand.filter(p=>!p).length,
  round,bossRound,lastRound,isFinal:round>=lastRound,
  laterOrdinaryRounds:Math.max(0,bossRound-round-1),cash:Math.max(0,o.own.funds||0),freeRefreshes:Math.max(0,o.own.shop.freeRefreshes||0),
  counters:{gained:counter('gainLedger'),spent:counter('spendLedger'),refreshed:counter('refreshLedger')}};
}

