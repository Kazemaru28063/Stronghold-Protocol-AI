// Marginal cash / salvage accounting. Already paid purchase prices are sunk;
// owned copies still have a real sale opportunity cost when consumed in a merge.
import {assets} from './identity.mjs';
import {chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
export function acquisitionCost(o,c,id,spend,{merge=false,need=1}={}){
 const r=c.chess[id],same=(normalGroups(o,c).get(r?.baseId)||[]);
 const before=merge?same.reduce((n,p)=>n+(chessFinance(p.id,c)?.sale||0),0):0;
 const gold=merge?Object.values(c.chess).find(x=>x.isGolden&&x.baseId===r?.baseId):null;
 const after=chessFinance(gold?.chessId||id,c)?.sale||0;
 const salvageDelta=after-before,burn=Math.max(0,spend-salvageDelta);
 return{spend,ownedCopiesConsumed:merge?same.length:0,heldSalvageConsumed:before,
  resultingSalvage:after,salvageDelta,irreversibleCost:burn,need,
  // Both current liquidity and lost future buying power matter. This is a
  // heuristic price, not a gold-to-damage conversion or a promised refund.
  cost:spend*.25+burn*.75,scope:'incremental purchase and native resale; no sunk-price double charge'};
}
export function coreSearchOpportunity(o,plan,spend){
 const a=plan.keyAccess;
 if(!a?.stopAtTier||!a.targetIds.length||spend<=0)return{value:0};
 const p=a.current[a.usingDirected?'directed':'ordinary']||0;
 const rolls=Math.min(6,spend/Math.max(1,o.own.shop.refreshPrice||1));
 const hit=1-(1-p)**rolls;
 return{value:hit*(a.rosterOptionValue??8),hit,rolls,stage:a.stage,targets:a.names,
  scope:'foregone search budget for missing current-tier engine; no sampled future shop'};
}
export function refinePurchaseCosts(xs,o,c,{plan,options}){
 if(!(options.tempoK>0))return;
 for(const x of xs){
  const f=x.offer||x.replacementOffer,m=x.combo||x.upgradeMerge||x.deferredMerge;
  if(x.action?.t==='g.reward'||(!f&&!m))continue;
  const id=f?.id||m.id,r=c.chess[id];if(!r)continue;
  const merge=!!m||!!f?.promotion,spend=m?.cost??f.price;
  const finance=acquisitionCost(o,c,id,spend,{merge,need:m?.need||1});
  const old=spend*.25,extra=Math.max(0,finance.cost-old);
  const t=x.tempo,primary=plan.keyAccess?.targetIds.includes(r.baseId);
  // Growth purchases remain possible. A useless elite/reward does not become
  // valuable merely because an incidental pair already exists.
  const immediate=Math.max(0,m?.currentMargin??f?.currentMargin??0);
  const search=!primary&&immediate<1?coreSearchOpportunity(o,plan,finance.irreversibleCost):{value:0};
  const searchCost=search.value*(t?.opportunity||1);
  x.value-=extra+searchCost;
  if(t){t.cost+=extra;t.risk+=searchCost;}
  x.acquisitionCost={...finance,extraCost:extra,searchOpportunity:search,searchCost};
 }
 // Earlier passes priced the old purchase scores. Recompute this exactly once
 // after the new costs, including a multi-copy bundle's first visible action.
 const visible=Math.max(0,...xs.filter(x=>x.action?.t==='g.buy'&&(x.offer||x.combo)).map(x=>x.value));
 for(const x of xs.filter(x=>x.action?.t==='g.refresh')){
  const old=x.tempo?.foregoneVisibleOpportunity||0;x.value+=old-visible;
  if(x.tempo){x.tempo.risk+=visible-old;x.tempo.foregoneVisibleOpportunity=visible;}
 }
}
