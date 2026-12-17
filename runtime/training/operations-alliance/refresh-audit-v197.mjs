import {assets} from '../operations-cover/identity.mjs';
import {itemFinance,chessFinance} from '../operations-cover/economy-rules.mjs';
import {authorizedLiquidity,commitmentFundingDemand} from '../operations-shared-v197/economy.mjs';
// Diagnostic evidence only. It never manufactures a new economic action.
export function refreshAudit197(o,c,d,decision){
 const a=decision.action,free=o.own.shop.freeRefreshes||0,fee=free>0?0:o.own.shop.refreshPrice;
 const protectedIds=new Set(d.protectedUids||[]),sales=d.saleValues||[],all=assets(o);
 const authorized=all.filter(p=>p.kind==='chess'&&!protectedIds.has(p.uid)&&sales.some(v=>v.uid===p.uid&&v.canSell!==false));
 const releaseUpper=authorized.reduce((n,p)=>n+(chessFinance(p.id,c)?.sale||0),0);
 const cashUpper=all.filter(p=>p.kind==='item').reduce((n,p)=>{const f=itemFinance(p.id,c);return n+(f?.kind==='cash'?f.max:0);},0);
 const conditionalFunding=all.some(p=>p.kind==='item'&&/紧急调度券|简易通讯机|寻呼模块/.test(c.items[p.id]?.name||''));
 const minBuy=d.search.minUsefulPurchasePrice||0,liquidUpper=o.own.funds+releaseUpper+cashUpper;
 const core=d.search.currentAccess&&d.search.phase==='seek-key';
 const fundingDemand=core?commitmentFundingDemand(o,c,{...d,economy:{...d.economy,disposableUids:[...(d.economy?.disposableUids||[]),...(d.economy?.coreSaleUids||[])]}}):d;
 const usable=authorizedLiquidity(o,c,fundingDemand);
 const need=d.explanation?.refreshNeed197;
 const visible=d.cards?.some(p=>o.own.shop.slots.some(s=>s&&!s.sold&&c.chess[s.id]?.baseId===p.id));
 const terminal=decision.reason||'',blocked=!!decision.veto;
 let kind;
 if(a?.t==='g.refresh')kind='refresh-for-demand';
 else if(a?.t==='g.buy')kind=decision.economic?'economic-transaction':'buy-visible-demand';
 else if(a?.t==='g.levelUp')kind='access-next-pool';
 else if(a?.t==='g.freeze'||o.own.shop.frozen)kind='retain-visible-opportunity';
 else if(a)kind='execute-existing-plan';
 else if(/time-limit|action-limit/.test(terminal))kind='budget-interruption';
 else if(decision.state?.settling)kind='settle-current-round-finance';
 else if(liquidUpper<fee+minBuy)kind=conditionalFunding?'conditional-funding-needs-review':'insufficient-authorized-resource';
 else if(usable.capacity<fee+minBuy)kind='protected-roles-or-pairs';
 else if(d.search.specialRefresh==='save'&&d.search.tier>o.own.shop.level&&!need?.current?.length)kind='save-for-higher-key';
 else if(d.search.phase==='done')kind='no-declared-search';
 else if(d.holdForStrength||visible)kind='purchase-or-strength-reserve';
 else kind='unexplained-stop-review';
 return {kind,round:o.public.round,level:o.own.shop.level,funds:o.own.funds,freeRefreshes:free,fee,minBuy,
  authorizedSaleUpper:releaseUpper,cashItemUpper:cashUpper,goalTier:d.search.tier,refreshControl:d.refreshControl,
  specialRefresh:d.search.specialRefresh,need,action:a?.t||null,terminalReason:terminal,veto:blocked,
  specialCreditEvidence:d.explanation?.pepe197||null,conditionalFunding,
  usableFunding:{capacity:usable.capacity,lossLimit:usable.limit,quotedLoss:usable.loss,saleUids:usable.sales.map(x=>x.p.uid),coinUids:usable.coins.map(x=>x.uid)},
  scope:'authorized-resource upper bound, not promise of liquidation; unexplained stops require review, not automatic blame'};
}
