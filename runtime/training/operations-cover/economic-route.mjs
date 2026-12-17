// Economical detours preserve an already chosen action. They do not claim
// that a newly acquired savings body repaired the fighting roster.
import {assets} from './identity.mjs';
import {chessFinance,normalGroups} from './economy-rules.mjs';
import {checkAction} from './native-actions.mjs';

export function economicRoute(o,c,intent,ctx={}){
 if(o.public.phase!=='PREP'||o.own.ready||o.own.shop.rewardOffer||intent?.plan||(ctx.economyCycles||0)>=4)return null;
 const action=intent?.action;
 if(action&&!['g.refresh','g.buy','g.levelUp'].includes(action.t))return null;
 const refresh=action?.t==='g.refresh',paidRefresh=refresh&&!o.own.shop.freeRefreshes&&o.own.shop.refreshPrice>0;
 const groups=normalGroups(o,c),routes=[];
 for(const [slot,s] of o.own.shop.slots.entries()){
  if(!s||s.sold||s.kind!=='chess'||s.price>o.own.funds||action?.t==='g.buy'&&action.slot===slot)continue;
  const r=c.chess[s.id],f=chessFinance(s.id,c);
  if(!r||r.isGolden||groups.has(r.baseId)||!checkAction(o,{t:'g.buy',slot},c).plausible||ctx.blocked?.has(JSON.stringify({t:'g.buy',slot})))continue;
  // Random gifts/reward offers and later income cannot fund this transaction.
  // Investment/foresight-specific loops are deliberately outside cover scope.
  if(f.randomOnGain||f.specialOnSell||f.gainItems.length)continue;
  const cashDelta=f.sale-s.price,free=f.freeOnGain+f.freeOnSell;
  const replacedRefresh=paidRefresh&&free?o.own.shop.refreshPrice:0;
  if(cashDelta+replacedRefresh<0)continue;
  // A buy/sell/refresh must leave at least the original purchase budget; a
  // buy/sell/buy likewise never spends the needed card's money.
  const cost=refresh?(o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice):action?.t==='g.buy'?o.own.shop.slots[action.slot]?.price||0:action?.t==='g.levelUp'?o.own.shop.upgradePrice:0;
  const after=o.own.funds+cashDelta-Math.max(0,cost-replacedRefresh);
  if(after<0||after<o.own.funds-cost)continue;
  // Resale is immediate, so a teammate's card is returned before the preserved
  // action. No holding preference or invented combat value enters this score.
  const steps=[{action:{t:'g.buy',slot},offerId:s.id,bind:'economic-cycle'},{action:{t:'g.sell'},uidRef:'economic-cycle'}];
  if(action)steps.push({action:{...action},...(action.t==='g.buy'?{offerId:o.own.shop.slots[action.slot].id}:{})});
  if(steps.length>(ctx.actionsLeft??64))continue;
  routes.push({action:steps[0].action,value:(intent?.value||0)+.05+Math.max(0,cashDelta+replacedRefresh),reason:`先买卖${r.name}，${replacedRefresh?'用所得免费刷新替代原定付费刷新':'不减少原定动作可用资金'}；随后继续原计划，不将储备牌当战力`,finance:true,
   plan:{kind:replacedRefresh?'economic-refresh':'economic-cycle',steps,expected:{preservedAction:action||null,remainingFundsLowerBound:after,versusDirectCashDelta:cashDelta+replacedRefresh,knownFreeRefreshes:free,nextIncomeEntitlement:f.nextOnSell,immediateResale:true,originalRosterUnchanged:true,unseenRewardCredited:false}}});
 }
 return routes.sort((a,b)=>b.value-a.value)[0]||null;
}

// Explicitly a cautious horizon for comparing the two income dolls, never a
// claim about future enemy waves or guaranteed survival. Protection ends at
// the first teammate death, so using only our own HP would be misleading.
export function incomeHorizon(o,{repairSearch=false}={}){
 const hp=[o.own.lp,...o.public.players.filter(p=>p.alive!==false).map(p=>p.lp)].filter(Number.isFinite);
 return Math.max(0,Math.min(4,(o.public.bossRound||14)-o.public.round,hp.length?Math.ceil(Math.min(...hp)/10):1,repairSearch?2:4));
}
