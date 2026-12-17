import {shopAccess} from './shop-access.mjs';
import {cashStorage} from './cash-storage.mjs';
import {authorizedLiquidity,fundingResource} from './economy.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';
import {nextPurchasePromotes} from './native-finance-guards.mjs';

// Native upgrades insert operator slots before the existing equipment section.
function equipmentStart(o,c){
 const configured=c.config.modes?.[o.public.modeId]?.shopSlots?.[o.own.shop.level]?.chess;
 return Number.isInteger(configured)?configured:o.own.shop.slots.findIndex(s=>s?.kind==='item');
}
function visible(o,c,rows){
 const slots=o.own.shop.slots;
 return rows.flatMap(row=>{
  const slot=row.kind==='item'?equipmentStart(o,c)+row.offset:row.slot,s=slots[slot];
  return s&&!s.sold&&s.id===row.id?[{...row,slot,price:s.price}]:[];
 });
}
function reserveSources(o,c,d,rows){
 const requestedBases=new Set(rows.filter(r=>r.kind==='chess').map(r=>c.chess[r.id]?.baseId));
 const protectedUids=[...o.own.hand,...o.own.temp,...o.own.board].filter(p=>p?.kind==='chess'&&requestedBases.has(c.chess[p.id]?.baseId)).map(p=>p.uid);
 const demand={...d,fundingLimit:0};
 return {liquidity:authorizedLiquidity(o,c,demand,{protectedUids}),fund:n=>fundingResource(o,c,demand,n,{protectedUids})};
}
function projectedBank(o,c,d,rows,acquired,cash){
 const slots=o.own.shop.slots.map((s,i)=>rows.some(r=>r.slot===i)?null:s);
 const hand=o.own.hand.slice();
 for(const row of acquired){
  const index=hand.indexOf(null);
  if(index<0)return null;
  hand[index]={uid:-100000-index,id:row.id,kind:row.kind,items:[]};
 }
 return cashStorage({...o,own:{...o.own,hand,funds:cash,shop:{...o.own.shop,slots}}},c,d);
}
function quote(o,c,d,rows,available,advance){
 const fee=o.own.shop.upgradePrice;
 if(advance&&available<fee)return null;
 const budget=available-(advance?fee:0);
 const cashCarries=c.config.economy.leftoverFundsKeptByBands?.includes(o.own.bandId);
 const nextIncome=c.config.economy.income?.[o.public.round+1];
 const total=rows.reduce((sum,r)=>sum+r.price,0);
 let best=null;
 function consider(index,remaining,taken){
  if(index<rows.length){
   const r=rows[index];
   if(r.price<=remaining&&r.requires.every(key=>taken.includes(key)))
    consider(index+1,remaining-r.price,[...taken,r.key]);
   consider(index+1,remaining,taken);
   return;
  }
  // Untouched reserves already survive settlement. Only price the expiring cash.
  const surplus=Math.max(0,o.own.funds-(available-remaining));
  const bank=cashCarries?null:projectedBank(o,c,d,rows,rows.filter(r=>taken.includes(r.key)),surplus);
  const stored=cashCarries?surplus:Math.min(surplus,bank?.stored??0);
  const deferred=total-(budget-remaining);
  const nextNeed=deferred+(advance?0:Math.max(0,fee-1));
  const shortfall=Number.isFinite(nextIncome)?Math.max(0,nextNeed-nextIncome-(remaining-surplus)-stored):0;
  const loss=surplus-stored;
  const production=Number(rows.some(r=>r.request?.startsProduction&&taken.includes(r.key)));
  if(!best||production>best.production||production===best.production&&(shortfall<best.shortfall||shortfall===best.shortfall&&(loss<best.loss||loss===best.loss&&deferred<best.deferred)))
   best={advance,taken:taken.length,pay:taken,deferred,loss,stored,shortfall,production};
 }
 consider(0,budget,[]);
 return best;
}

export function pageSettlement(o,c,d,memory,wanted){
 const shop=o.own.shop,round=o.public.round;
 let plan=memory.pageSettlement;
 if(plan&&(round!==plan.round&&!(round===plan.round+1&&(plan.frozen||!plan.advance))||shop.level<plan.fromLevel))plan=null;
 if(plan&&plan.round===round&&plan.fromLevel<shop.level&&!visible(o,c,plan.rows).length)plan=null;
 if(!plan){
  // Resolve a paid-for promotion before filling the last slots. Keep the
  // displayed core's full cash cost, with no credit for an unknown reward.
  if(Number(process.env.SP_REV560)>=18&&d.economy?.tierOnePairSearch&&!memory.bridge&&
     !memory.accessFunding&&!memory.settling&&!nextPurchasePromotes(o)&&!d.search.suppressTriples){
   const complete=wanted.find(s=>s.request.pipeline==='visible-completion'&&
    !s.request.deferMerge&&purchaseAdmission(o,c,d,s.id).merge);
   const required=wanted.filter(s=>s.request.urgency==='now'||s.request.currentCore);
   const reserve=required.reduce((v,s)=>v+s.price,0)+(d.repair?.reserve||0);
   if(complete&&required.every(x=>!x.request.causesMerge)&&o.own.funds>=reserve+complete.price&&
      (o.own.hand.some(p=>!p)||d.saleValues.some(r=>r.canSell&&!r.reserveForPair&&o.own.hand.some(p=>p?.uid===r.uid&&!p.items?.length&&p.id!==complete.id)))){
    return {action:{t:'g.buy',slot:complete.slot},purchaseRequest:complete.request,
     reason:'留足同页核心现金，先碰第三张腾位，领奖后重看库存'};
   }
   const cash=wanted.find(x=>x.request.turnoverUid&&x.price===o.own.funds+1);
   const release=cash&&d.saleValues.find(v=>v.uid===cash.request.turnoverUid&&v.canSell&&v.spentGold);
   if(release&&!complete&&!required.length&&[...o.own.hand,...o.own.board].some(u=>u?.uid===release.uid&&!u.items?.length))
    return {action:{t:'g.sell',uid:release.uid},reason:'兑现已碰完的闲置金牌，补齐同页理财购买差额'};
  }
  if(!d.pageProjectionComplete||d.afterPurchases?.kind!=='access'||memory.bridge||memory.accessFunding||
     d.holdForStrength||d.repair?.reserve>0||nextPurchasePromotes(o)||
     !shopAccess(o.own.shop.level,d.afterPurchases.targetTier,d.stageId,o.own.bandId,d.refreshControl).canAdvance)return null;
  // A promotion changes the offer and the target. The merge planner owns it.
  if(d.cards.some(r=>r.deferMerge)||wanted.some(s=>purchaseAdmission(o,c,d,s.id).merge))return null;
  const slots=shop.slots,rows=[];
  for(const step of d.purchaseSequence??[]){
   const s=slots[step.slot];
   if(!s||s.sold||s.kind!=='chess'||s.id!==step.id&&c.chess[s.id]?.baseId!==step.id)continue;
   const req=wanted.find(r=>r.slot===step.slot)?.request;
   if(!req&&!rows.length)return null;
   rows.push({key:step.slot,requires:req?[]:rows.map(r=>r.key),slot:step.slot,id:s.id,price:s.price,kind:s.kind,request:req??step.request});
  }
  for(const s of wanted)if(!rows.some(r=>r.slot===s.slot))rows.push({key:s.slot,requires:[],slot:s.slot,id:s.id,price:s.price,kind:s.kind,request:s.request});
  for(const [slot,s] of slots.entries())if(s&&!s.sold&&s.kind==='item'){
   const request=d.items?.find(r=>r.id===s.id&&(r.slot==null||r.slot===slot)&&(r.retain||r.purchaseForLater||r.funding==='commitment'));
   if(request)rows.push({key:slot,requires:[],slot,offset:slot-equipmentStart(o,c),id:s.id,price:s.price,kind:s.kind,request});
  }
  // Keep conditional future purchases in order. Until the preceding purchase
  // actually occurs they can reserve cash, but cannot authorize an early buy.
  if(!rows.length||!rows[0].request)return null;
  const {liquidity}=reserveSources(o,c,d,rows);
  const now=quote(o,c,d,rows,liquidity.capacity,true);
  const later=quote(o,c,d,rows,liquidity.capacity,false);
  // The quoted "lossless" sale can be the last gold fighter on the field.
  // If the purchase page is still useful, pay for it first and defer access.
  const exposed=process.env.FIELD588==='1'&&shop.level>=3&&round<(o.public.bossRound??14)-4&&
   o.own.funds<shop.upgradePrice&&o.own.hand.every(p=>!p)&&!o.own.temp.some(Boolean)&&
   o.own.board.filter(p=>p?.kind==='chess'&&p.ownerUid==null).length<=6&&later.pay.length>0;
  const advance=!exposed&&!!now&&now.production>=later.production&&(now.shortfall<later.shortfall||now.shortfall===later.shortfall&&now.loss<=later.loss);
  if(round>=(o.public.hiddenRound??o.public.lastRound??15))return null;
  plan={round,fromLevel:shop.level,targetTier:d.afterPurchases.targetTier,rows,advance,now,later,frozen:shop.frozen};
 }
 const remaining=(round===plan.round||plan.frozen?visible(o,c,plan.rows):[])
  .filter(row=>row.request?.purpose!=='terminal-promotion'||d.items?.some(r=>r.id===row.id&&r.purpose==='terminal-promotion'));
 const done=(action,reason,extra={})=>({action,reason,pageOrder:plan,...extra});
 const pay=(plan.advance?plan.now:plan.later).pay;
 const eligible=remaining.filter(r=>r.requires.every(key=>!remaining.some(prior=>prior.key===key)));
 const row=(round===plan.round&&eligible.find(r=>pay.includes(r.key)))||eligible[0],funds=o.own.funds;
 const sources=reserveSources(o,c,d,remaining);
 const reached=shop.level>plan.fromLevel;
 const nextRoundUpgrade=round===plan.round+1&&!plan.advance&&!reached&&!row&&
  d.afterPurchases?.kind==='access'&&d.afterPurchases.targetTier>=plan.fromLevel+1;
 const levelFirst=plan.advance&&!reached&&round===plan.round||nextRoundUpgrade;
 if(levelFirst){
  if(funds<shop.upgradePrice){
   const action=sources.fund(shop.upgradePrice);
   return action?done(action,'兑现无损储备用于本次升本'):null;
  }
  return done({t:'g.levelUp'},nextRoundUpgrade?'兑现上一轮买人存钱的升本安排':'比较两种结算后优先升本，同页已点名商品仍保留');
 }
 if(row){
  const request=wanted.find(s=>s.slot===row.slot)?.request??row.request;
  if(!request)return null;
  if(row.kind==='chess'){
   const admission=purchaseAdmission(o,c,d,row.id);
   if(!admission.allowed||admission.merge)return null;
  }
  if(funds>=row.price)return done({t:'g.buy',slot:row.slot},'兑现本页已点名购买',{purchaseRequest:request,
   settledPageRow:{slot:row.slot,id:row.id,offset:row.offset}});
  const action=sources.fund(row.price);
  if(action)return done(action,'为已点名商品兑现无损储备');
  if(!shop.frozen&&round===plan.round)return done({t:'g.freeze'},'冻结剩余已点名商品至下一轮');
  if(shop.frozen&&round===plan.round&&!plan.frozen)plan={...plan,frozen:true};
 }
 if(round!==plan.round||(!row&&reached))return null;
 if(!row&&!plan.advance&&funds>=shop.upgradePrice)return done({t:'g.levelUp'},'购买后资金仍足够，本轮完成升本');
 const bank=!c.config.economy.leftoverFundsKeptByBands?.includes(o.own.bandId)&&projectedBank(o,c,d,remaining,[],funds);
 // A finished page is not a command to end PREP. Return control to the
 // usual access / saving / refresh policy, including its freeze and cash guards.
 if(process.env.STRONGHOLD_OPS558==='1'&&!row){
  delete memory.pageSettlement;
  return null;
 }
 if(bank)return done(bank.action,bank.reason,{economic:bank.economic});
 return done(null,row?'已冻结，等待下轮购买':'本页已买完，余款已结算，等待下轮升本');
}
