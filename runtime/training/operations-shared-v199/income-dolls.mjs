import {permitsRefresh} from '../operations-common/refresh-permission.mjs';
import {pendingStrategicOffers} from '../operations-common/contract-boundary.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {cashStorage} from './cash-storage.mjs';
import {authorizedLiquidity} from './economy.mjs';

const dolls=new Set(['精打细算玩偶','见钱眼开玩偶']);
// Only affects the planner's available actions. The original observation is
// retained by the controller for receipts, and held items can still be used.
function allowedShop(o,c){
  const shop=o.own.shop;
  if(o.public.round<=9||!shop?.slots?.some(s=>s?.kind==='item'&&!s.sold&&dolls.has(c.items[s.id]?.name)))return o;
  const slots=shop.slots.map(s=>s?.kind==='item'&&dolls.has(c.items[s.id]?.name)?null:s);
  return {...o,own:{...o.own,shop:{...shop,slots}}};
}
function canRepay(o,c,s,delay=0){
  if(!dolls.has(c.items[s.id]?.name))return true;
  const income=itemFinance(s.id,c);
  const rounds=Math.max(0,(o.public.hiddenRound??o.public.lastRound??15)-o.public.round-delay);
  const payouts=income?.kind==='next-income'?Math.min(1,rounds):rounds;
  return payouts*(income?.count??0)>=s.price;
}
function findSlot(o,c,repay=false){
  const slots=o.own.shop.slots;
  const indices=slots.flatMap((s,i)=>s&&!s.sold&&s.kind==='item'&&dolls.has(c.items[s.id]?.name)&&
    (!repay||canRepay(o,c,s,s.price>o.own.funds?1:0))?[i]:[]);
  return indices.find(i=>slots[i].price<=o.own.funds)??indices[0]??-1;
}
function shortfall(o,c,d,decision){
  const keep=(action,reason,extra={})=>({action,reason,state:decision.state,stageId:decision.stageId,log:decision.log,incomeDoll:true,...extra});
  const freeze=reason=>keep(o.own.shop.frozen?null:{t:'g.freeze'},reason);
  if(o.own.funds===0)return freeze('现金已用完，冻结买不起的收入玩偶');
  const t=decision.action?.t;
  const slot=t==='g.buy'?o.own.shop.slots[decision.action.slot]:null;
  const bankPurchase=slot&&(decision.economic?.mode==='hold'||itemFinance(slot.id,c)?.kind==='cash');
  // Let already-planned useful spending settle, then inspect the real remainder.
  if(t&&!['g.refresh','g.freeze'].includes(t)&&!bankPurchase)return decision;
  if(decision.requestedAction||decision.acquisitionGoal||decision.state.bridge||pendingStrategicOffers(o,c,d).length)return decision;
  if(c.config.economy.leftoverFundsKeptByBands?.includes(o.own.bandId))
    return freeze('现金可原额带到下轮，直接冻结玩偶');
  const bank=cashStorage(o,c,d,0,{fullyLossless:true});
  if(bank)return keep(bank.action,'把剩余现金全部无损存下，结算后保留玩偶',{economic:bank.economic});
  const refresh={t:'g.refresh'};
  if(!permitsRefresh(d)||!checkAction(o,refresh,c).plausible)
    return freeze('本轮无法刷新，保留收入玩偶');
  return keep(o.own.shop.frozen?{t:'g.freeze'}:refresh,o.own.shop.frozen?'余钱无法无损存完，先解除冻结':'余钱无法无损存完，刷新继续找人');
}
// At an actual stop, expiring cash can buy next-round income while the
// declared merge stays frozen. Liquidate only a spare, banked reserve.
function closingPurchase(o,c,d,decision){
  if(decision.action||decision.requestedAction||decision.acquisitionGoal||decision.requestedPurchase||
     o.public.round>9||o.public.round>=(o.public.hiddenRound??o.public.lastRound??15))return null;
  const slots=o.own.shop.slots;
  const slot=slots.findIndex(s=>s?.kind==='item'&&!s.sold&&s.price===1&&c.items[s.id]?.name==='见钱眼开玩偶');
  if(slot<0||!o.own.board.some(p=>p?.kind==='chess'&&(p.items?.length??0)<2))return null;
  if(pendingStrategicOffers(o,c,d).length&&!o.own.shop.frozen)return null;
  const buy={t:'g.buy',slot};
  if(checkAction(o,buy,c).plausible)return {...decision,action:buy,incomeDoll:true,reason:'整备结束前用余钱买见钱眼开玩偶'};
  if(o.own.funds>=1)return null;
  const bank=new Set([...(d.economy?.economicBodyUids??[]),...(decision.state.bankHoldings??[]).map(x=>x.uid)]);
  const keep=[...(decision.state.bridge?.heldUids??[]),...(d.assessment?.selectedUids??[])];
  const idleAuthorized=process.env.STRONGHOLD_OPS552==='1'?{...d,saleValues:(d.saleValues??[]).map(v=>!v.selected&&d.cardValues?.[c.chess[v.id]?.baseId??v.baseId]?.useValue===0?{...v,loss:0}:v)}:d;
  const {sales,coins,target}=authorizedLiquidity(o,c,{...idleAuthorized,fundingLimit:0},{protectedUids:keep});
  const coin=coins.find(p=>itemFinance(p.id,c).min===1);
  if(coin)return {...decision,action:{t:'g.equip',itemUid:coin.uid,targetUid:target.uid},incomeDoll:true,reason:'整备结束前兑现储备金币购买见钱眼开玩偶'};
  const spare=sales.find(x=>x.p.zone==='hand'&&(bank.has(x.p.uid)||process.env.STRONGHOLD_OPS552==='1'&&!x.value.selected&&!d.cardValues?.[c.chess[x.p.id]?.baseId]?.retain&&!d.cardValues?.[c.chess[x.p.id]?.baseId]?.production)&&x.sale===1);
  return spare?{...decision,action:{t:'g.sell',uid:spare.p.uid},incomeDoll:true,reason:'整备结束前兑现一元闲置理财牌购买见钱眼开玩偶'}:null;
}
export const incomeDollPolicy={findSlot,canRepay,allowedShop,shortfall,closingPurchase,isDoll:(c,s)=>dolls.has(c.items[s.id]?.name)};
