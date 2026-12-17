import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {remaining} from './opportunities.mjs';
import {redeemableCoins,openSavings} from '../operations-common/bench-coins.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';

// A stored Pinecone has two separate returns. The actual sale is cash,
// the low-tier grant is only an option until its reward page is resolved.
function pineOffer617(o,c,d){
 const {shop,hand,temp,funds}=o.own;
 if(temp.some(Boolean)||shop.rewardOffer||nextPurchasePromotes(o))return;
 const slot=shop.slots.findIndex(s=>s?.kind==='chess'&&!s.sold&&
   c.chess[s.id]?.canonicalFullName==='松果'&&!c.chess[s.id].isGolden);
 if(slot<0)return;
 const {id,price}=shop.slots[slot],f=chessFinance(id,c),baseId=c.chess[id].baseId;
 if(!f?.specialOnSell||assets(o).some(p=>c.chess[p.id]?.baseId===baseId)||
    d.cards.some(x=>x.id===baseId)||d.economy.completedPurchaseIds?.includes(baseId)||
    !purchaseAdmission(o,c,d,id,{investment:false}).allowed)return;
 if(!Object.values(c.chess).some(x=>x.tier===1&&!x.isGolden&&
    !o.public.bannedChess?.includes(x.baseId)&&remaining(o,x.baseId)!==0))return;
 return {slot,id,price,baseId,mode:'return-immediately',originalUids:[],
    knownReturn:{sale:f.sale,free:0,nextIncome:0},optionValue:1};
}
export function pineBank617(o,c,d,state){
 const {shop,hand,funds}=o.own;
 if(!shop.frozen||o.public.round>=(o.public.hiddenRound??15)||hand.filter(x=>!x).length<2||
    state?.trade||state?.pineBank?.round===o.public.round)return;
 const p=pineOffer617(o,c,d);
 if(!p||p.price>funds||p.price>p.knownReturn.sale+p.optionValue+1)return;
 const action={t:'g.buy',slot:p.slot};
 if(checkAction(o,action,c).plausible)return {action,reason:'冻结后用余款存松果，留一格，下轮出售领奖',
    economic:{...p,mode:'hold',settlement:true,pineBank:true}};
}

// Ordinary Pinecone: exchange a discretionary roll for a tier-one offer.
// The offer is unknown. No speculative sale of another body, no forced merge.
export function pineconePairTrade(o,c,d,state){
 const {shop,hand,temp,funds}=o.own;
 if(d.economy?.pineWindow&&!state.settling&&!state.bridge&&!shop.frozen&&!state.accessFunding){
  const p=pineOffer617(o,c,d);
  if(!p)return null;
  const {cycle,vision}=d.economy.pineWindow;
  const search=d.search,grant=Math.min(6,shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
  const tierOK=!search.forbiddenMergeShopTiers?.includes(shop.level)&&
    (search.rewardTier||search.tier)===grant;
  const pair=tierOK&&[...normalGroups(o,c)].some(([id,units])=>c.chess[id].tier===1&&
   units.length+1===(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)&&
   remaining(o,id)!==0&&!shop.slots.some(s=>s&&!s.sold&&s.id===id));
  const affordable=vision&&p.price<=p.knownReturn.sale+p.optionValue;
  if(!cycle&&!affordable&&!pair)return null;
  const reserve=Math.max(d.economy.reserveCash||0,d.repair?.reserve||0);
  const required=Math.max(p.price,p.price-p.knownReturn.sale+reserve);
  if(funds<required||hand.every(Boolean)){
   const coins=redeemableCoins(o,c);
   if(!coins.length||funds+coins.reduce((n,x)=>n+x.value,0)<required)return null;
   return {action:coins[0].action,reason:'兑现金币，保留一本对子与松果奖励机会'};
  }
  const action={t:'g.buy',slot:p.slot};
  if(!checkAction(o,action,c).plausible)return null;
  return {action,economic:{...p,production:cycle},reason:pair?'松果领奖找一本碰':affordable?
    '远见折价后用松果换一本选择':'松果换一本奖励，兑现两次获得'};
 }
 if(!d.economy?.tierOnePairSearch||
    state.settling||state.bridge||shop.frozen||shop.rewardOffer||temp.some(Boolean)||
    nextPurchasePromotes(o)||!d.economy.pairQuality?.some(q=>q.needed===1&&!q.retirePair&&
     !q.visibleCompletion&&c.chess[q.id].tier===1&&remaining(o,q.id)!==0))return null;
 const slot=shop.slots.findIndex(s=>s&&!s.sold&&c.chess[s.id]?.canonicalFullName==='松果'&&!c.chess[s.id].isGolden);
 if(slot<0)return null;
 const {id,price}=shop.slots[slot],baseId=c.chess[id].baseId,f=chessFinance(id,c);
 if(!f?.specialOnSell||assets(o).some(p=>c.chess[p.id]?.baseId===baseId)||
    !purchaseAdmission(o,c,d,id,{investment:false}).allowed)return null;
 const reserve=Math.max(d.economy.reserveCash||0,d.repair?.reserve||0);
 const required=Math.max(price,price-f.sale+reserve);
 if(funds<required||hand.every(Boolean)){
  const coins=redeemableCoins(o,c);
  if(!coins.length||funds+coins.reduce((n,x)=>n+x.value,0)<required)return null;
  return {action:coins[0].action,reason:'先兑现金币腾位，保留一本对子再用松果补碰'};
 }
 const action={t:'g.buy',slot};
 if(!checkAction(o,action,c).plausible)return null;
 return {action,reason:'保留现有一本对子，买卖松果换一次一本选择',economic:{
  id,baseId,slot,originalUids:[],mode:'return-immediately',knownReturn:{sale:f.sale,free:0,nextIncome:0}}};
}

// Economic consent to buy is separate from the next inventory sale. Only a
// quoted on-sale effect justifies binding the new body to a forced return.
// Execute only a visible, contract-approved exchange. Re-read the hand
// after every action. No release just because the bench is full.
// Re-price the visible exchange after every native action. Funding a known
// purchase never grants permission to sell the same stock for an unknown page.
function incomeExchange(o,c,d,state){
 const {shop,hand,funds}=o.own;
 const final=!!d.closeout&&!d.closeout.rescue;
 const last=o.public.round===(o.public.hiddenRound??15);
 const people=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
 const byId=id=>people.filter(p=>p.id===id);
 const name=p=>c.chess[p.id]?.canonicalFullName;
 const coins=redeemableCoins(o,c);
 const invested=o.own.bonds.some(b=>b.bondId==='investShip'&&b.active);
 const reserve=final?0:Math.max(d.economy.reserveCash||0,d.repair?.reserve||0);
 const canRoll=d.refreshControl!==-1&&d.search.phase!=='done'&&!shop.freeRefreshes;
 const empty=hand.some(p=>!p);
 const stash=openSavings(o,c);
 const choices=[];
 for(const [slot,s]of shop.slots.entries()){
  if(!s||s.sold||s.kind!=='chess'||state.exchangeQuote&&state.exchangeQuote.slot!==slot)continue;
  const n=name(s),f=chessFinance(s.id,c),same=byId(s.id);
  if(!f||same.length>=2||d.cards.some(q=>q.id===s.id)&&!final&&!state.exchangeQuote)continue;
  const tex=n==='德克萨斯'&&canRoll&&f.freeOnSell&&s.price-f.sale<=shop.refreshPrice;
  const bank=n==='诗怀雅'&&invested;
  const cash=n==='至简'&&s.price<=f.sale;
  const extra=n==='焰尾'&&hand.filter(p=>!p).length>=3;
  const gift=n==='灰毫'||n==='惊蛰'||n==='星熊';
  if(!tex&&!cash&&!bank&&!final)continue;
  const admission=purchaseAdmission(o,c,d,s.id,{investment:false});
  if(!admission.allowed||admission.merge)continue;
  if(final&&people.some(p=>p.id===s.id&&d.closeout.field.includes(p.uid))&&same.length>=1&&n!=='诗怀雅')continue;
  const buy={t:'g.buy',slot};
  // Do not use the last investor to finance the discounted exchange itself.
  const value=bank?2:0;
  const deficit=Math.max(0,s.price+reserve-funds);
  if(!final&&deficit>0&&funds<reserve)continue;
  const trade=tex||bank||cash;
  if(!final&&(!trade||state.pageSettlement?.rows?.length||state.accessSearchPlan))continue;
  const spare=[];
  for(const row of d.saleValues){
   const p=people.find(u=>u.uid===row.uid);
   if(!p||!row.canSell||(p.items?.length&&!(final&&row.finalCash&&row.recoverEquipment))||p.uid<=0||d.protectedUids?.includes(p.uid)||
      d.economy.protectedStructureUids?.includes(p.uid)||!checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)continue;
   const r=c.chess[p.id];
   if(r.baseId===c.chess[s.id].baseId||bank&&r.bonds.includes('investShip')&&
      !people.some(v=>v!==p&&name(v)===name(p)))continue;
   if(d.economy.disposableUids&&!d.economy.disposableUids.includes(p.uid))continue;
   if(!final){
    if(p.zone!=='hand'||!last&&byId(p.id).length>1)continue;
    if(!row.spentGold&&!row.finalCash&&!row.temporaryStacker&&
       (row.selected||r.bonds.includes('investShip')||r.bonds.includes('yanShip')||
        row.reserveForPair&&name(p)!=='至简'))continue;
   }
   const sale=chessFinance(p.id,c)?.sale;
   if(sale)spare.push({p,sale});
  }
  // A sale of an on-field unit cannot create the first hand slot.
  if(!empty&&!coins.length){
   const idx=spare.findIndex(q=>q.p.zone==='hand');
   if(idx<0)continue;
   if(idx>0)spare.unshift(...spare.splice(idx,1));
  }
  const received=coins.reduce((v,w)=>v+w.value,0);
  let money=received,used=0;
  for(const a of spare){
   if(money>=deficit&&(empty||used||coins.length))break;
   used++;money+=a.sale;
  }
  const limit=state.exchangeQuote?.remaining??(final?s.price:last?2:1);
  if(money<deficit||used>limit)continue;
  const cost=s.price-f.sale-value;
  const priority=cash?0:bank?1:tex?2:extra?3:gift?4:5;
  const quote={slot,id:s.id,baseId:c.chess[s.id].baseId,mode:tex?'return-immediately':'hold',
    production:true,originalUids:people.filter(p=>c.chess[p.id].baseId===c.chess[s.id].baseId).map(p=>p.uid),
    knownReturn:{sale:f.sale,free:tex?f.freeOnSell:0,nextIncome:0},quote:{price:s.price,cashLoss:cost,extraConditional:+extra}};
  const intent={t:'g.buy',slot,id:s.id,required:s.price};
  let step;
  if(deficit||!empty){
   if(stash)step=stash;
   else if(coins.length)step={action:coins[0].action,reason:'先兑现金币，再核对同页周转'};
   else if(used){
    step={action:{t:'g.sell',uid:spare[0].p.uid},reason:'已核足可见周转交易，逐张兑现闲置库存，再买'+n,
     acquisitionGoal:intent,exchangeQuote:{...intent,remaining:limit-1},...(!empty&&!deficit?{spaceFor:buy}:{})};
   }
  }else if(checkAction(o,buy,c).plausible)
    step={action:buy,economic:quote,reason:tex?'先买卖德克萨斯，替代付费刷新并增加一次获得':bank?'三投资下用诗怀雅换币并保留库存':cash?'一元转为可提现库存并增加一次获得':'末轮兑现可见干员，按实际获得计入生产'};
  if(step)choices.push({priority,cost,used,step});
 }
 return choices.sort((a,b)=>a.priority-b.priority||a.cost-b.cost||a.used-b.used)[0]?.step;
}

export function cycleBeforeRoll(o,c,d,state){
 const {shop,hand,temp,funds}=o.own;
 if(!d.economy?.cycleIncome||shop.frozen||state.settling||state.bridge||state.accessFunding||
    temp.some(Boolean)||shop.rewardOffer||nextPurchasePromotes(o))return;
 if(Number(process.env.SP_REV560)>=27){
  const step=incomeExchange(o,c,d,state);
  if(step||state.exchangeQuote)return step;
 }
 const units=assets(o).filter(p=>p.kind==='chess'&&!p.ownerUid);
 const nm=p=>c.chess[p.id]?.canonicalFullName;
 const spare=d.saleValues.flatMap(s=>{
  const u=units.find(u=>u.uid===s.uid);
  if(!s.canSell||!u||u.items?.length||d.protectedUids.includes(s.uid)||s.reserveForPair||
     units.some(p=>p!==u&&p.id===u.id)||!checkAction(o,{t:'g.sell',uid:u.uid},c).plausible)return [];
  const f=chessFinance(u.id,c);
  if(!f?.sale||(!s.spentGold&&!s.temporaryStacker&&!s.fieldFiller&&
    (s.selected||c.chess[u.id].bonds.includes('yanShip')||c.chess[u.id].bonds.includes('investShip'))))return [];
  return [{u,f,rank:nm(u)==='德克萨斯'?-2:s.spentGold?-1:s.order}];
 }).sort((a,b)=>a.rank-b.rank);
 const coins=redeemableCoins(o,c);
 const empty=hand.some(p=>!p);
 const release=spare.find(v=>v.u.zone==='hand'&&(v.f.freeOnSell||v.f.nextOnSell||
   v.rank<0||!v.f.randomOnGain&&!v.f.specialOnSell&&!c.chess[v.u.id].bonds.includes('yanShip')||
   d.saleValues.some(s=>s.uid===v.u.uid&&s.temporaryStacker)));
 // Keep the exact quote that needs a slot so the native equipment pass
 // can replace a space-only sale. Never substitute storage for missing funds.
 const reviewSpace=Number(process.env.SP_REV560)>=25&&hand.some(p=>p?.kind==='item');
 const spaceSale=(u,buy,reason)=>({action:{t:'g.sell',uid:u.uid},reason,
   ...(reviewSpace?{spaceFor:buy}:{})});
 const freeSlot=buy=>coins.length?{action:coins[0].action,reason:'先用金币腾出周转位'}:
   release?spaceSale(release.u,buy,'为眼前能兑现的经济交易腾位，不拆对'):null;
 for(const [slot,s]of shop.slots.entries()){
  if(!s||s.sold)continue;
  const buy={t:'g.buy',slot};
  if(nm(s)==='诗怀雅'&&d.economy.spareSwire&&purchaseAdmission(o,c,d,s.id).allowed){
   const own=units.filter(u=>u.id===s.id);
   if(own.length!==1)continue;
   const safe=spare.filter(v=>nm(v.u)!=='诗怀雅'&&(v.u.zone==='hand'||v.rank<0));
   if(funds+coins.reduce((a,b)=>a+b.value,0)+safe.reduce((a,b)=>a+b.f.sale,0)<s.price)continue;
   if(!empty&&!coins.length&&!safe.some(v=>v.u.zone==='hand'))continue;
   if(funds<s.price||!empty){
    if(coins.length)return {action:coins[0].action,reason:'先取金币补齐同页诗怀雅'};
    const r=safe.find(v=>empty||v.u.zone==='hand');
    if(r&&reviewSpace&&!empty&&funds>=s.price)return spaceSale(r.u,buy,'满仓，为同页诗怀雅对子腾位');
    if(r)return {action:{t:'g.sell',uid:r.u.uid},reason:'已核足全价，兑现闲置单张补诗怀雅对子'};
   }else if(checkAction(o,buy,c).plausible)return {action:buy,reason:'低价经济副本，保留诗怀雅对子'};
  }
  if(s.price>funds)continue;
  if(s.kind==='item'&&c.items[s.id]?.name==='盟约之币'&&itemFinance(s.id,c)?.min>=s.price&&
     units.some(p=>p.items.length<2)){
   if(!empty)return freeSlot(buy);
   if(checkAction(o,buy,c).plausible)return {action:buy,reason:'购买等价金币周转，保留现金价值'};
  }
  if(nm(s)!=='德克萨斯'||shop.freeRefreshes>0||d.refreshControl===-1||d.search.phase==='done'||
     d.cards.some(r=>r.id===s.id)||!purchaseAdmission(o,c,d,s.id,{investment:false}).allowed)continue;
  const f=chessFinance(s.id,c);
  if(!f.freeOnSell||s.price-f.sale>shop.refreshPrice)continue;
  const held=units.filter(p=>p.id===s.id);
  if(held.length>=2)continue;
  if(!empty)return freeSlot(buy);
  if(checkAction(o,buy,c).plausible)return {action:buy,reason:'用德克萨斯出售换刷新，保留原库存',economic:{
   slot,id:s.id,baseId:s.id,mode:'return-immediately',production:true,originalUids:held.map(p=>p.uid),
   knownReturn:{sale:f.sale,free:f.freeOnSell,nextIncome:0}}};
 }
}

export function productionTransaction(o,c,d,state={}){
 const p=d.economy?.production;
 if(nextPurchasePromotes(o)||!p?.enabled||state.settling||state.bridge||o.own.shop.frozen||o.own.shop.rewardOffer||
    (state.productionTransactions||0)>=p.maxTransactions)return null;
 const all=assets(o),groups=normalGroups(o,c),choices=[];
 const reserve=Math.max(d.economy.reserveCash||0,d.repair?.reserve||0);
 for(const [slot,s]of o.own.shop.slots.entries()){
  const r=c.chess[s?.id],f=r&&chessFinance(s.id,c),v=d.cardValues?.[r?.baseId];
  if(!s||s.sold||s.kind!=='chess'||!r||r.isGolden||!f||v?.useValue>0||v?.retain||
     d.cards.some(x=>x.id===r.baseId)||d.purchaseSequence?.some(x=>x.id===r.baseId)||
     !checkAction(o,{t:'g.buy',slot},c).plausible||s.price>o.own.funds||o.own.funds-s.price+f.sale<reserve)continue;
  if((groups.get(r.baseId)||[]).length+1>=(c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3))continue;
  let extra=0;
  const n=r.canonicalFullName;
  if(f.randomOnGain){
   if(n!=='焰尾'||o.own.hand.filter(x=>!x).length<4)continue;
   const eligible=Object.values(c.chess).filter(x=>!x.isGolden&&['野鬃','灰毫','远牙'].includes(x.canonicalFullName)&&!o.public.bannedChess?.includes(x.baseId)&&remaining(o,x.baseId)!==0);
   if(!eligible.length)continue;extra=1;
  }
  if(f.specialOnSell){
   if(n!=='松果'||!Object.values(c.chess).some(x=>!x.isGolden&&x.tier===1&&!o.public.bannedChess?.includes(x.baseId)&&remaining(o,x.baseId)!==0))continue;
   extra=1;
  }
  if(f.gainItems.length)continue;
  // Future return counts only while another productive round is available.
  // A free roll is worth less than flexible cash and only if more search is due.
  const future=p.allowNextIncome?f.nextOnSell*.8:0;
  const free=d.refreshControl!==-1&&d.search.phase!=='done'?Math.min(1,f.freeOnGain+f.freeOnSell)*.9:0;
  const cashLoss=s.price-f.sale,effectiveLoss=(cashLoss-extra-future-free)/(1+extra);
  if(effectiveLoss>p.maxEffectiveLoss||f.nextOnSell&&!p.allowNextIncome)continue;
  const redeem=!!(f.specialOnSell||f.freeOnSell&&free||f.nextOnSell&&future);
  if(!redeem&&o.own.funds-s.price<reserve)continue;
  choices.push({slot,id:s.id,baseId:r.baseId,mode:redeem?'return-immediately':'hold',production:true,
   originalUids:all.filter(x=>x.kind==='chess'&&c.chess[x.id]?.baseId===r.baseId).map(x=>x.uid),
   knownReturn:{sale:f.sale,free:f.freeOnGain+f.freeOnSell,nextIncome:f.nextOnSell},
   quote:{price:s.price,cashLoss,extraConditional:extra,futureDiscounted:future,freeDiscounted:free,effectiveLoss},
   reason:redeem?'出售才能兑现已计入预算的奖励或刷新':'购入叠层，保留库存，下次缺钱或缺位再比较出售顺序'});
 }
 return choices.sort((a,b)=>a.quote.effectiveLoss-b.quote.effectiveLoss||a.quote.cashLoss-b.quote.cashLoss||a.slot-b.slot)[0]||null;
}
