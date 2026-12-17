import {permitsRefresh} from '../operations-common/refresh-permission.mjs';
import {pendingStrategicOffers} from '../operations-common/contract-boundary.mjs';
import {coinForSpace} from '../operations-common/bench-coins.mjs';
import {enabled as openingTrial,openingOrder} from '../shop510/opening544/opening.mjs';
import {promotionPairBeforeRoll} from './promotion-pair.mjs';
import {pineconePairTrade} from './production-economy.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {isStrategicConsumable} from '../operations-alliance/beacon-v127.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {itemFinance,chessFinance} from '../operations-cover/economy-rules.mjs';
import {bankingDecision} from './banking.mjs';
import {cashStorage} from './cash-storage.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';
import {incomeDollPolicy} from './income-dolls.mjs';
import {chiaveBridgeSlot} from './shop-access.mjs';
import {authorizedLiquidity,fundingResource} from './economy.mjs';
import {smallPhoneProducerGoal,isPagerReward} from './kaz-phone-goal.mjs';
import {recruitItemService,redeemProducerPhoneAtCapacity,recruitSearchPurchase,recruitStoragePurchase} from './recruit-items.mjs';

function equipmentAction(o,c,d,{capacity=false}={}){
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item');
 const reservedPager=it=>d.stageId?.startsWith('aegir:jessica-')&&o.own.shop.level<5&&c.items[it?.id]?.name==='寻呼模块';
 const legal=a=>!redundantBond(o,c,a)&&checkAction(o,a,c).plausible,reserved=new Map((d.equipment?.reservedSlots||[]).map(x=>[x.uid,x.itemIds]));
 for(const row of d.equipment?.assignments||[]){
  const it=loose.find(it=>it.id===row.itemId&&(row.itemUid==null||it.uid===row.itemUid)),p=people.find(p=>p.uid===row.targetUid);
  if(!it||!p||reservedPager(it)||p.items.length>=2||reserved.has(p.uid)&&!reserved.get(p.uid).includes(it.id))continue;
  if(smallPhoneProducerGoal(o,c,d,c.items[it.id]))continue;
  const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};
  if(legal(action))return{action,reason:row.reason,equipmentPlan:row};
 }
 for(const row of d.equipment?.actions||[]){
  if(row.action.t==='g.sell'&&!d.economy.disposableUids.includes(row.action.uid))continue;
  if(row.action.t==='g.equip'){
   const item=loose.find(it=>it.uid===row.action.itemUid);
   if(reservedPager(item)||item&&smallPhoneProducerGoal(o,c,d,c.items[item.id]))continue;
  }
  if(legal(row.action))return row;
 }
 if(!capacity)return null;
 // Named recipients are supplied by the inventory contract. A bank unit is
 // only a fallback when no long-term host has a free pair of slots.
 for(const uid of d.equipment?.converterHosts??[]){
  const p=people.find(p=>p.uid===uid&&!p.items?.length&&!reserved.has(uid));
  const orb=loose.find(it=>c.items[it.id]?.canGiveBond);
  if(p&&orb){
   const action={t:'g.equip',itemUid:orb.uid,targetUid:p.uid};
   if(legal(action))return {action,reason:'腾位先给实际转职目标留球，避免转给待售理财牌'};
  }
 }
 const carriers=people.filter(p=>d.economy.disposableUids.includes(p.uid)&&p.items.length<2&&!reserved.has(p.uid));
 for(const it of loose){const r=c.items[it.id];if(!r||r.name==='商业包装方案'||r.itemType!=='EQUIP'||isStrategicConsumable(r)||smallPhoneProducerGoal(o,c,d,r)||itemFinance(it.id,c)||r.params?.damage>0||r.params?.max_hp<0)continue;
  const p=process.env.STRONGHOLD_OPS556==='1'&&r.canGiveBond?
   carriers.find(p=>!p.items.length):carriers[0];
  if(p){const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};if(legal(action))return{action,reason:'容量紧张：装备暂存策略允许出售的储备角色，保留回收机会'};}
 }
 for(const row of d.equipment?.replacements||[]){
  const it=loose.find(it=>it.id===row.itemId&&(row.itemUid==null||it.uid===row.itemUid)),p=people.find(p=>p.uid===row.targetUid);
  if(!it||!p||reservedPager(it)||reserved.has(p.uid)||!p.items.some(x=>x.uid===row.replaceUid))continue;
  if(smallPhoneProducerGoal(o,c,d,c.items[it.id]))continue;
  const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid,replaceUid:row.replaceUid};
  if(legal(action))return{action,reason:row.reason,equipmentPlan:row};
 }
 return null;
}
export function capacityFromContract(o,c,d,{incomingId,request}={}){
 if(process.env.STRONGHOLD_OVERFLOW557==='1'&&!o.own.temp.some(Boolean)){
  if(!request||!['g.buy','g.reward'].includes(request.t)||checkAction(o,request,c).reason!=='HAND_FULL')return null;
 }
 if(!d||o.own.hand.some(p=>!p)&&!o.own.temp.some(Boolean))return null;
 const coin=coinForSpace(o,c);if(coin)return coin;
 const equipment=equipmentAction(o,c,d,{capacity:true});if(equipment)return equipment;
 const all=assets(o),reserved=new Set(d.economy.protectedStructureUids);
 const ordered=Number(process.env.SP_REV560)>=18&&d.stageId?.startsWith('yan:');
 const incoming=request?.t==='g.buy'&&o.own.shop.slots[request.slot];
 const replaceGold=p=>ordered&&incoming&&!incoming.sold&&incoming.price<=o.own.funds&&
   !c.chess[incoming.id]?.isGolden&&c.chess[p.id]?.isGolden&&d.saleValues.some(s=>s.uid===p.uid&&s.spentGold&&s.canSell);
 all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===incomingId&&!replaceGold(p)).forEach(p=>reserved.add(p.uid));
 const pagerWaiting=d.stageId?.startsWith('aegir:jessica-')&&o.own.temp.some(p=>p&&c.items[p.id]?.name==='寻呼模块');
 const isPair=p=>p?.kind==='chess'&&!c.chess[p.id].isGolden&&all.some(q=>q.kind==='chess'&&q.uid!==p.uid&&q.id===p.id);
 function releaseCarrier(singleOnly){
  // A sale with one loose converter returns it to the same bench cell. Only
  // authorize this if the next step can park it on an unused, empty carrier.
  if(Number(process.env.SP_REV560)>=4&&request&&o.own.hand.every(Boolean)&&o.own.temp.every(p=>!p)){
   const locked=new Set(d.equipment?.reservedSlots?.map(x=>x.uid)??[]);
   for(const row of d.saleValues){
    const p=all.find(x=>x.uid===row.uid&&x.zone==='hand'&&x.items?.length===1&&c.items[x.items[0].id]?.canGiveBond);
    if(!p||reserved.has(p.uid)||row.canSell===false||!d.economy.disposableUids.includes(p.uid))continue;
    if(singleOnly&&(row.reserveForPair||isPair(p)))continue;
    if(!all.some(x=>x.kind==='chess'&&x.ownerUid==null&&!x.items?.length&&!locked.has(x.uid)&&x.zone!=='temp'&&
      c.chess[x.id].baseId!==incomingId))continue;
    const action={t:'g.sell',uid:p.uid};
    if(checkAction(o,action,c).plausible)return {action,reason:'满席已获售出授权，收回单颗空球再暂存腾格',saleConsent:row};
   }
  }
 }
 // Temporary storage is permitted only for an actual full-slot request.
 // A lone converter has no bond effect. Put at most one on any empty
 // unreserved unit, including protected units, without selling a core.
 if(process.env.STRONGHOLD_OVERFLOW557==='1'&&o.own.hand.every(Boolean)&&(request||o.own.temp.some(Boolean))){
  const reserved=new Set((d.equipment?.reservedSlots??[]).map(p=>p.uid));
  const order=new Map((d.equipment?.converterHosts??[]).map((id,i)=>[id,i]));
  const people=all.filter(p=>p.kind==='chess'&&p.ownerUid==null&&p.zone!=='temp'&&
    !p.items?.length&&!reserved.has(p.uid)).sort((a,b)=>(order.get(a.uid)??order.size)-(order.get(b.uid)??order.size)||
     Number(!d.economy.disposableUids.includes(a.uid))-Number(!d.economy.disposableUids.includes(b.uid))||
     Number(a.zone==='board')-Number(b.zone==='board')||a.uid-b.uid);
  for(const it of all.filter(p=>p.kind==='item'&&['hand','temp'].includes(p.zone)&&c.items[p.id]?.canGiveBond)){
   for(const p of people){
    const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};
    if(checkAction(o,action,c).plausible){
     if(process.env.STRONGHOLD_LOG557)console.log('overflow557',o.public.round,JSON.stringify(action));
     return {action,reason:'无可售备战位，单独暂存一颗转职球到无装备且无预留的干员'};
    }
   }
  }
 }
 // A full bench by itself is not a reason to sell. This path is only reached
 // after a quoted request failed HAND_FULL or a forced grant overflowed.
 if(process.env.STRONGHOLD_OVERFLOW557==='1'&&o.own.hand.every(Boolean)&&d.economy.slotFallback?.length){
  const byUid=new Map(all.map(p=>[p.uid,p]));
  const proposals=new Map(d.economy.slotFallback.map(row=>[row.uid,row]));
  const candidates=[];
  const offer=(uid,cost,saleConsent,reason)=>{
   const p=byUid.get(uid);
   const refill=p?.zone==='board'&&proposals.get(uid)?.replaceOnBoard&&request&&
    o.own.hand.some(u=>u?.kind==='chess')&&o.own.deployCount===o.own.deployCap;
   if(!p||(!['hand','temp'].includes(p.zone)&&!refill)||p.items?.length||p.kind!=='chess'||c.chess[p.id]?.baseId===incomingId&&!replaceGold(p))return;
   const action={t:'g.sell',uid};
   if(!checkAction(o,action,c).plausible)return;
   const quote=request?.t==='g.buy'?o.own.shop.slots[request.slot]:o.own.shop.rewardOffer?.slots[request?.idx];
   // A conditional exception cannot narrow an existing sale permission.
   const special=!saleConsent||!(Number(process.env.SP_REV560)>=27);
   if(special&&proposals.get(uid)?.confirmedOnly){
    const funded=request?.t==='g.buy'&&quote&&!quote.sold&&o.own.funds>=quote.price&&
     (d.cards.some(v=>v.id===c.chess[quote.id]?.baseId&&(v.purpose!=='bridge-reserve'||proposals.get(uid)?.onlyFor?.includes(quote.id)))||d.items.some(v=>v.id===quote.id));
    if(!funded&&request?.t!=='g.reward'&&!o.own.temp.some(Boolean))return;
   }
   if(special&&proposals.get(uid)?.onlyFor&&(!quote||request?.t!=='g.buy'||!proposals.get(uid).onlyFor.includes(quote.id)))return;
   const capacityConsent=saleConsent?undefined:{uid,request,offerId:quote?.id,price:quote?.price,round:o.public.round};
   candidates.push({action,cost,reason,capacityConsent,saleConsent});
  };
  for(const s of d.saleValues){
   const p=byUid.get(s.uid);
   if(!p||reserved.has(s.uid)||s.canSell===false||p.kind!=='chess')continue;
   const base=c.chess[p.id].baseId;
   // A second copy in the cash list can still be half of a pair. A visible
   // replacement may re-trigger the very purchase the sale was meant to fund.
   const pair=!c.chess[p.id].isGolden&&all.some(q=>q.uid!==p.uid&&q.kind==='chess'&&q.id===p.id);
   const visible=o.own.shop.slots.some(q=>q?.kind==='chess'&&!q.sold&&c.chess[q.id]?.baseId===base);
   const cost=s.spentGold?-2:s.redeemSpareFirst?-1:s.reserveForPair&&!pair?9:s.surplusToGold&&!pair?0.25:proposals.get(s.uid)?.cost??(pair?20:visible?5:0.5);
   offer(s.uid,cost,s,'满席，按授权与当前构筑价值腾出一格');
  }
  for(const row of proposals.values())offer(row.uid,row.cost,undefined,row.reason);
  const benchFirst=!!incoming&&d.unitValues?.some(x=>x.holding);
  if(ordered||benchFirst){
   // Use the reviewed sale order for liquid bodies. Conditional offers
   // cannot leapfrog them, and a real pair is not two separate singles.
   const pair=new Set((d.economy.pairQuality??[]).filter(q=>q.held>=2).flatMap(q=>q.uids));
   const singles=candidates.filter(x=>x.saleConsent&&!pair.has(x.action.uid));
   // A unit sold on the board creates a board vacancy. A sale in the
   // bench actually frees the slot required by this purchase immediately.
   if(singles.length){
    const direct=benchFirst?singles.filter(row=>byUid.get(row.action.uid)?.zone==='hand'):[];
    return (direct.length?direct:singles).sort((a,b)=>a.saleConsent.order-b.saleConsent.order)[0];
   }
  }
  if(candidates.length){
   const best=candidates.sort((a,b)=>a.cost-b.cost)[0];
   // A parked converter can be moved. Do not break a real pair merely
   // because a disposable single temporarily holds the converter.
   if(Number(process.env.SP_REV560)>=26&&ordered&&incoming&&incoming.price<=o.own.funds&&isPair(byUid.get(best.action.uid))){
    const spare=releaseCarrier(true);
    if(spare)return spare;
   }
   return best;
  }
 }
 const candidates=d.saleValues.flatMap(s=>{const p=all.find(p=>p.uid===s.uid);return p&&['hand','temp'].includes(p.zone)&&!reserved.has(p.uid)?[{s,p}]:[];})
  .sort((a,b)=>(pagerWaiting?Number(b.p.zone==='hand')-Number(a.p.zone==='hand'):0)||
    (d.explanation?.retention201?(a.s.loss-b.s.loss||a.s.order-b.s.order):(Number(!!a.p.items?.length)-Number(!!b.p.items?.length)||a.s.order-b.s.order)));
 for(const {s,p}of candidates){if(process.env.STRONGHOLD_OVERFLOW557==='1'&&p.items?.length)continue;const action={t:'g.sell',uid:p.uid};if(checkAction(o,action,c).plausible)return{action,reason:'满席：按策略允许出售顺序释放容量，优先无装备储备',saleConsent:s};}
 // Automatic fill temporarily deploys liquid bodies. For a real blocked
 // order use the same sale authority, then the controller can fill that
 // board slot from the hand. Never sell just because the hand is full.
 if(process.env.STRONGHOLD_NEEDS558==='1'&&(process.env.STRONGHOLD_PAIRED558!=='1'||process.env.STRONGHOLD_CAP_REVIEW558==='1')&&
    request&&o.own.hand.every(Boolean)&&o.own.deployCount===o.own.deployCap&&o.own.hand.some(u=>u.kind==='chess')){
  const target=request.t==='g.buy'?o.own.shop.slots[request.slot]:request.t==='g.reward'?o.own.shop.rewardOffer?.slots[request.idx]:null;
  if(target&&!target.sold&&target.price<=o.own.funds)for(const s of d.saleValues){
   const u=all.find(p=>p.uid===s.uid&&p.zone==='board'&&p.kind==='chess');
   if(!u||u.items?.length||reserved.has(u.uid)||c.chess[u.id]?.baseId===incomingId)continue;
   const action={t:'g.sell',uid:s.uid};
   if(checkAction(o,action,c).plausible)return {action,reason:'实际购买缺位，兑现已获准出售的无装备上场牌，随后从备战席补位',saleConsent:s};
  }
 }
 // A cash item can release a bench slot without selling a protected core.
 // This is a last-resort capacity expense, not normal end-of-round cashing.
 const coins=all.filter(p=>p.kind==='item'&&['hand','temp'].includes(p.zone)&&itemFinance(p.id,c)?.kind==='cash'&&itemFinance(p.id,c).min>0)
  .sort((a,b)=>itemFinance(a.id,c).min-itemFinance(b.id,c).min||a.uid-b.uid);
 for(const coin of coins)for(const p of all.filter(p=>p.kind==='chess'&&p.items.length<2)){
  const action={t:'g.equip',itemUid:coin.uid,targetUid:p.uid};
  if(checkAction(o,action,c).plausible)return{action,reason:'满席且无获准出售角色：兑现最小金币腾位，保留核心与装备',capacityCash:itemFinance(coin.id,c).min};
 }
 if(o.own.hand.every(Boolean)&&o.own.temp.some(Boolean)){
  for(const uid of d.economy.overflowSaleUids??[]){
   const p=all.find(x=>x.uid===uid);
   if(!p||p.items?.length||!['hand','temp'].includes(p.zone)||!all.some(x=>x.uid!==uid&&c.chess[x.id]?.baseId===c.chess[p.id]?.baseId))continue;
   const action={t:'g.sell',uid};
   if(checkAction(o,action,c).plausible)return {action,reason:'BOSS满席：按最终阵容授权卖出未上场的普通重复牌',saleConsent:{uid,capacityOnly:true}};
  }
 }
 const release=releaseCarrier(false);
 if(release)return release;
 const merge=d.equipment?.capacityMerge;
 if(merge&&request?.t==='g.buy'&&incoming&&!incoming.sold&&incoming.price<=o.own.funds&&
    o.own.hand.every(Boolean)&&!o.own.temp.some(Boolean)&&checkAction(o,request,c).reason==='HAND_FULL'){
  const copies=all.filter(p=>p.kind==='chess'&&p.ownerUid==null&&p.id===merge.card);
  const item=o.own.hand.find(p=>p.uid===merge.itemUid&&p.id===merge.itemId&&p.kind==='item');
  if(item&&copies.length===2&&copies.every(p=>merge.pair.includes(p.uid)&&!p.items.length)&&
     copies.some(p=>p.zone==='hand')&&!o.own.shop.slots.some(s=>s&&!s.sold&&s.id===merge.card)){
   const action={t:'g.equip',itemUid:item.uid,targetUid:copies[0].uid};
   if(checkAction(o,action,c).plausible)return {action,reason:'已点名购买确实满仓且无单张可售，用库存拟态合成本家或生产对子，保留购入资金'};
  }
 }
 const everyoneFull=all.filter(p=>p.kind==='chess').every(p=>p.items.length>=2);
 if(everyoneFull){const it=all.filter(p=>p.kind==='item'&&!isStrategicConsumable(c.items[p.id])&&!itemFinance(p.id,c)&&(d.equipment?.reserveValues[p.id]??30)<30).sort((a,b)=>(d.equipment.reserveValues[a.id]||0)-(d.equipment.reserveValues[b.id]||0))[0];
  if(it&&checkAction(o,{t:'g.destroy',uid:it.uid},c).plausible)return{action:{t:'g.destroy',uid:it.uid},reason:'全部装备槽已满且无合法出售：舍弃最低保留价值的普通装备'};
 }
 return null;
}
function redundantBond(o,c,a){
 if(!(Number(process.env.SP_REV560)>=21)||a?.t!=='g.equip')return false;
 const all=assets(o),p=all.find(x=>x.uid===a.targetUid),it=all.find(x=>x.uid===a.itemUid);
 if(!p||!it||p.kind!=='chess'||it.kind!=='item')return false;
 const pair=[...p.items,it];
 if(!pair.some(x=>c.items[x.id]?.canGiveBond))return false;
 return pair.some(x=>c.chess[p.id]?.bonds?.includes(c.items[x.id]?.giveBondId));
}
export function nativeServicesLinear(o,c,d,decision){
 o=incomeDollPolicy.allowedShop(o,c);
 const wrap=(action,reason,extra={})=>({...decision,action,reason,requestedAction:undefined,unsupported:undefined,exchangeQuote:undefined,economic:undefined,purchaseRequest:undefined,funding:undefined,completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,...extra});
 if(decision.state.trade)return decision;
 if(o.own.personalChoice)return wrap({t:'g.choice',idx:d.personalChoice?.idx??0,choiceId:o.own.personalChoice.id},'执行策略对已揭示个人选项的选择');
 if(o.own.shop.rewardOffer){
  const estimate=decision.state.recruitChoice?.estimate;
  const goals=estimate?.producerGoals??[estimate?.producerGoal].filter(Boolean);
  const phoneOffer=isPagerReward(o.own.shop.rewardOffer)&&!d.reward?.ranked?.[0]?.completesKazStarter;
  const slots=o.own.shop.rewardOffer.slots;
  const focus=!phoneOffer?-1:estimate?.orderedGoals?(goals.map(id=>slots.findIndex(s=>s&&!s.sold&&c.chess[s.id]?.baseId===id)).find(i=>i>=0)??-1):slots.findIndex(s=>s&&!s.sold&&goals.includes(c.chess[s.id]?.baseId));
  const idx=d.contractVersion==='stronghold.strategy-operations/3'?d.reward?.idx:(focus>=0?focus:d.reward?.idx);if(idx==null)return wrap(null,'missing-strategy-reward-choice');
  const action={t:'g.reward',idx};if(checkAction(o,action,c).plausible)return wrap(action,'执行策略对已揭示奖励的选择',decision.state.recruitChoice?{acquisitionIntent:decision.state.recruitChoice}:{});
  const fix=capacityFromContract(o,c,d,{incomingId:c.chess[o.own.shop.rewardOffer.slots[idx]?.id]?.baseId,request:action});return fix?wrap(fix.action,fix.reason,{capacityConsent:fix.capacityConsent}):wrap(null,'reward-capacity-unresolved',{requestedAction:action});
 }
 if(Number(process.env.SP_REV560)>=18&&d.stageId?.startsWith('yan:')&&!decision.state.bridge&&
    !decision.pageOrder&&!decision.state.recruitTransaction&&!decision.state.settling&&
    !o.own.temp.some(Boolean)&&o.own.shop.level>=4){
  const reveal=redeemProducerPhoneAtCapacity(o,c,d,decision,{profile:{repeatNames:[]},options:{}},true);
  if(reveal)return wrap(reveal.action,reveal.reason,reveal);
 }
 // An interrupted transaction never equips an unrelated item. Validate
 // the exact returned UIDs before each of the two native equip actions.
 const transfer=d.equipment?.transfer;
 const finishing=transfer?.finalPackage&&!decision.state.bridge&&!decision.state.recruitTransaction;
 // Protect the remaining sales income. Park the first half without spending
 // the package, and leave the donor in reserve until normal trading stops.
 const available=finishing&&d.finishPackage===true&&!decision.action;
 if(finishing&&!available&&!decision.state.movingConversion){
  const now=assets(o),p=now.find(x=>x.uid===transfer.to);
  const held=now.find(x=>x.kind==='item'&&transfer.items.includes(x.uid));
  if(p?.items.length===1&&p.items[0].uid===transfer.replace&&held){
   const equip={t:'g.equip',itemUid:held.uid,targetUid:p.uid};
   if(checkAction(o,equip,c).plausible)return wrap(equip,'末轮先把转职材料放上火陈，保留商业包装方案继续周转');
  }
 }
 const moving=decision.state.movingConversion??(available&&transfer.from==null?transfer:null);
 if(moving){
  const all=assets(o),p=all.find(x=>x.uid===moving.to);
  const uid=moving.items.find(id=>!p?.items?.some(x=>x.uid===id));
  const equip={t:'g.equip',itemUid:uid,targetUid:moving.to};
  const ok=!moving.finalPackage||(p?.id===moving.toId&&p.items.some(x=>x.uid===moving.replace)&&
    moving.items.every(id=>p.items.some(x=>x.uid===id)||all.some(x=>x.uid===id&&x.kind==='item')));
  if(moving.finalPackage&&p?.items.length===2)equip.replaceUid=moving.replace;
  if(ok&&p&&uid&&all.some(x=>x.uid===uid&&x.kind==='item')&&!redundantBond(o,c,equip)&&checkAction(o,equip,c).plausible)
   return wrap(equip,moving.finalPackage?'末轮用转职球和奥术法阵替换火陈的商业包装方案':'回收的转职配套交给已确定的输出',
     {state:{...decision.state,movingConversion:moving}});
  delete decision.state.movingConversion;
 }
 if(transfer?.from!=null&&(transfer.finalPackage?available:transfer.sameCarry||!decision.action||decision.action.t==='g.refresh'||decision.action.t==='g.sell'&&decision.action.uid===transfer.from)&&!decision.state.bridge&&!decision.state.recruitTransaction){
  const sell={t:'g.sell',uid:transfer.from};
  if(checkAction(o,sell,c).plausible)return wrap(sell,transfer.finalPackage?'末轮收回闲置备战干员上的材料，给火陈转奥术':transfer.parked?'只卖备战席闲置的材料宿主，补全上场主C已有转职球':transfer.sameCarry?'主C已金，回收普通副本的完整转职给金主C':'收回重复本籍的转职，保住主阵各档和五绝技',{state:{...decision.state,movingConversion:transfer}});
 }
 const pack=d.equipment?.assignments?.filter(x=>x.packaging||x.advanced&&x.itemUid!=null);
 if(pack?.length){
  const use=equipmentAction(o,c,{...d,equipment:{...d.equipment,assignments:pack,actions:[]}});
  if(use)return wrap(use.action,use.reason,use);
 }
 // A planned package can use genuinely surplus cash equivalents before
 // rolling. Never sell a pair or its designated recipient for the option.
 const wrapOffer=d.items?.find(x=>x.packaging);
 if(wrapOffer&&decision.action?.t==='g.refresh'&&!decision.state.bridge&&!o.own.shop.frozen){
  const s=o.own.shop.slots[wrapOffer.slot];
  if(s&&!s.sold&&s.id===wrapOffer.id&&s.price>o.own.funds){
   const stock=assets(o).filter(u=>u.kind==='chess');
   const spare=d.saleValues.filter(x=>{
    const u=stock.find(p=>p.uid===x.uid);
    return u&&u.uid!==wrapOffer.recipient&&!u.items.length&&!d.selectedUids.includes(u.uid)&&
      (c.chess[u.id].isGolden||!stock.some(v=>v.uid!==u.uid&&v.id===u.id));
   });
   const ids=spare.map(x=>x.uid);
   const fund=fundingResource(o,c,{...d,saleValues:spare,fundingPurpose:'purchase',fundingLimit:0,
    economy:{...d.economy,saleValues:spare,disposableUids:ids,coreSaleUids:[],releasePairUids:[]}},s.price);
   if(fund&&(fund.t!=='g.sell'||ids.includes(fund.uid)))return wrap(fund,'刷新前用可兑现闲钱补齐商业包装方案，不拆对子');
  }
 }
 const reclaim=d.saleValues?.find(x=>x.reclaimConverter);
  if(reclaim&&d.equipment?.converterHosts?.length&&(d.cards.some(x=>x.priority===177)||d.items.some(x=>x.exactThird))&&
    checkAction(o,{t:'g.sell',uid:reclaim.uid},c).plausible)
   return wrap({t:'g.sell',uid:reclaim.uid},'本家人数仍足，收回临时寄存的转职球给正式目标');
  if(d.equipment?.assignments?.some(x=>x.conversion)){
   const use=equipmentAction(o,c,{...d,equipment:{...d.equipment,assignments:d.equipment.assignments.filter(x=>x.conversion),actions:[]}});
   if(use)return wrap(use.action,use.reason,{equipmentPlan:use.equipmentPlan});
  }
  if(openingTrial()){const proposal=openingOrder(o,c,d,decision);if(proposal)return proposal;}
 const chiaveTransit=d.stageId==='siracusa:chiave-four-access';
 if(!chiaveTransit&&decision.state.chiaveFourAttemptRound===o.public.round){
  decision={...decision,state:{...decision.state,chiaveFourAttemptRound:null}};
 }
 if(o.own.shop.level===2&&chiaveTransit&&decision.state.chiaveFourAttemptRound===o.public.round){
  const shop=o.own.shop,next=decision.action;
  const cost=next?.t==='g.buy'?shop.slots[next.slot]?.price:next?.t==='g.refresh'?(shop.freeRefreshes>0?0:shop.refreshPrice):0;
  const up={t:'g.levelUp'};
  if((!next||next.t==='g.freeze'||o.own.funds-cost<shop.upgradePrice)&&checkAction(o,up,c).plausible)
   return wrap(up,'用已预留本金升三，同页剩余需求随升本保留');
 }
 if(o.own.shop.level===2&&chiaveTransit&&decision.action?.t==='g.levelUp'){
  const shop=o.own.shop,first=shop.upgradePrice,second=c.config.modes?.[o.public.modeId]?.upgradePrices?.[2];
  const available=authorizedLiquidity(o,c,{...d,fundingPurpose:'upgrade',fundingLimit:0}).capacity;
  // Reserve the first upgrade. If both jumps can be financed, the existing
  // settlement keeps priority. Otherwise search on tier two with expiring cash.
  if(Number.isFinite(second)&&available<first+second&&o.own.funds>first){
   decision={...decision,state:{...decision.state,chiaveFourAttemptRound:o.public.round}};
   const budget=o.own.funds-first;
   for(const p of d.cards){
    const s=shop.slots[p.slot];
    if(!s||s.sold||s.kind!=='chess'||c.chess[s.id]?.baseId!==p.id||p.deferMerge||
       s.price>budget||!purchaseAdmission(o,c,d,s.id).allowed)continue;
    const buy={t:'g.buy',slot:p.slot};
    if(checkAction(o,buy,c).plausible)return wrap(buy,'连升四本差钱，留足升三本金先兑现二本点名',{purchaseRequest:p});
   }
   const bank=cashStorage(o,c,d,first,{fullyLossless:true,allowRemainder:true});
   if(bank)return wrap(bank.action,bank.reason,{economic:bank.economic});
   const fee=shop.freeRefreshes>0?0:shop.refreshPrice;
   // Leave the page intact while any named card is still available to claim.
   if(d.refreshControl!==-1&&!d.cards.length&&!shop.frozen&&budget>=fee&&checkAction(o,{t:'g.refresh'},c).plausible)
    return wrap({t:'g.refresh'},'连升四本差钱，保留升三本金，在二本用余钱过牌');
  }
 }
 if(o.own.shop.level===3&&d.stageId?.startsWith('siracusa:chiave-four-access')){
  const price=o.own.shop.upgradePrice,up={t:'g.levelUp'};
  const state={...decision.state,bridge:null,pageSettlement:null,accessSearchPlan:null};
  if(o.own.funds>=price&&checkAction(o,up,c).plausible)
   return wrap(up,'叙拉古经过三本，直接升四碰五',{state});
  const fund=fundingResource(o,c,{...d,fundingPurpose:'upgrade',fundingLimit:0},price);
  if(fund)return wrap(fund,'兑现获准的无损储备升四',{state});
  // The page stays visible through the first upgrade. Cash expires at battle
  // start, so settle affordable, requested cards even on this transit tier.
  const visible=d.cards.filter(p=>{
   const s=o.own.shop.slots[p.slot];
   return s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===p.id;
  });
  for(const p of visible){
   const s=o.own.shop.slots[p.slot];
   if(s.price>o.own.funds||p.deferMerge||!purchaseAdmission(o,c,d,s.id).allowed)continue;
   const buy={t:'g.buy',slot:p.slot};
   if(checkAction(o,buy,c).plausible)return wrap(buy,'升四差钱，先兑现同页已点名且不会碰四的需求',{state,purchaseRequest:p});
   const fix=capacityFromContract(o,c,d,{incomingId:p.id,request:buy});
   if(fix)return wrap(fix.action,fix.reason,{state,capacityConsent:fix.capacityConsent});
  }
  if(decision.incomeDoll&&decision.action)return decision;
  const reserve=cashStorage(o,c,d,0,{fullyLossless:true,allowRemainder:true});
  if(reserve)return wrap(reserve.action,reserve.reason,{state,economic:reserve.economic});
  const freeze=!o.own.shop.frozen&&(visible.length>0||chiaveBridgeSlot(o,c)>=0)&&checkAction(o,{t:'g.freeze'},c).plausible;
  return wrap(freeze?{t:'g.freeze'}:null,freeze?'保留未兑现的点名商品，待升四后结算':'三本只中转，留待下一轮升四',{state});
 }
 // A cycle may propose a specific authorized sale before it issues the buy.
 // Try the same equipment relief as an ordinary purchase, but keep the
 // original, narrower sale consent if no equipment can release a slot.
 if(decision.spaceFor&&decision.action?.t==='g.sell'){
  const request=decision.spaceFor,slot=o.own.shop.slots[request.slot];
  if(slot&&!slot.sold&&slot.price<=o.own.funds&&checkAction(o,request,c).reason==='HAND_FULL'){
   const fix=capacityFromContract(o,c,d,{incomingId:c.chess[slot.id]?.baseId,request});
   if(fix?.action?.t==='g.equip')return wrap(fix.action,fix.reason,{spaceFor:undefined});
  }
 }
 // A committed, affordable on-tier triple can release space for a phone.
 // Do not spend the last empty slot on the phone before resolving the triple.
 if(decision.action?.t==='g.buy'&&!decision.state.bridge&&!decision.pageOrder&&
    !o.own.temp.some(Boolean)&&o.own.hand.filter(p=>!p).length===1&&
    o.own.shop.level===d.search.tier&&!d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level)){
  const phone=o.own.shop.slots[decision.action.slot];
  if(phone?.kind==='item'&&['简易通讯机','寻呼模块'].includes(c.items[phone.id]?.name)){
   for(const r of d.cards){
    const s=o.own.shop.slots[r.slot];
    if(r.deferMerge||!s||s.kind!=='chess'||s.sold||s.id!==r.chessId||c.chess[s.id]?.isGolden||
       s.price+phone.price>o.own.funds||!purchaseAdmission(o,c,d,s.id).allowed)continue;
    const need=c.config.economy.mergeCountOverrides?.[s.id]??c.config.economy.mergeCount??3;
    const held=assets(o).filter(p=>p.kind==='chess'&&p.id===s.id&&p.ownerUid==null);
    const buy={t:'g.buy',slot:r.slot};
    if(held.length+1===need&&held.some(p=>p.zone==='hand')&&checkAction(o,buy,c).plausible)
     return wrap(buy,'末格先兑现当前本可负担的碰，再回看电话和奖励',{purchaseRequest:r});
   }
  }
 }
 if(decision.legality?.reason==='HAND_FULL'){
  const s=decision.requestedAction?.t==='g.buy'?o.own.shop.slots[decision.requestedAction.slot]:null;
  const fix=capacityFromContract(o,c,d,{incomingId:c.chess[s?.id]?.baseId,request:decision.requestedAction});
  if(fix)return wrap(fix.action,fix.reason,{capacityConsent:fix.capacityConsent});
  if(s&&!s.sold&&o.own.funds>=s.price){
   const redeem=redeemProducerPhoneAtCapacity(o,c,d,decision,{best:d.assessment,profile:{repeatNames:[]},options:{}});
   if(redeem)return wrap(redeem.action,redeem.reason,redeem);
   // A duplicate phone with no legal space must not strand the whole turn.
   // Try the existing home call first. Do not waive a second pending request.
   if(s.kind==='item'&&['简易通讯机','寻呼模块'].includes(c.items[s.id]?.name)&&
      o.own.hand.some(it=>it?.kind==='item'&&it.id===s.id)&&
      !decision.state.bridge&&!decision.state.recruitTransaction&&!o.own.shop.frozen&&
      !d.search.frozenThirdIds?.length){
    const call=redeemProducerPhoneAtCapacity(o,c,d,decision,{best:d.assessment,profile:{repeatNames:[]},options:{}},true);
    if(call)return wrap(call.action,call.reason,call);
    if(!d.cards.length&&d.items.every(r=>r.id===s.id)&&
       pendingStrategicOffers(o,c,d).every(i=>i===decision.requestedAction.slot)&&
       permitsRefresh(d)&&checkAction(o,{t:'g.refresh'},c).plausible)
     return wrap({t:'g.refresh'},'满仓已有同款电话且无法安全腾位，保留构筑继续找牌');
   }
   if(s.kind==='chess'&&!decision.state.bridge&&!decision.state.recruitTransaction){
    const home=redeemProducerPhoneAtCapacity(o,c,d,decision,{best:d.assessment,profile:{repeatNames:[]},options:{}},true);
    if(home)return wrap(home.action,home.reason,home);
   }
   const slots=d.economy.optionalFullSlots??[];
   if(slots.includes(decision.requestedAction.slot)&&!decision.state.bridge&&!o.own.shop.frozen&&
      !d.search.frozenThirdIds?.length&&!d.items.some(r=>r.funding==='commitment')&&
      pendingStrategicOffers(o,c,d).every(i=>slots.includes(i))&&permitsRefresh(d)&&
      checkAction(o,{t:'g.refresh'},c).plausible)
    return wrap({t:'g.refresh'},'只有可跳过的补副本需求且无腾位方案，保留原对子，继续找牌');
   // Last resort after ordinary relief has failed. A surplus body can
   // carry a transferable emblem as well as an empty profession orb.
   // Require a funded triple, an explicit sale and a legal place to park it.
   if(!decision.action&&decision.reason==='needs-native-capacity-or-resource'&&
      o.public.round>=(o.public.bossRound??14)&&!o.own.temp.some(Boolean)&&
      s.kind==='chess'&&!c.chess[s.id]?.isGolden&&!decision.state.bridge&&
      d.cards.some(r=>r.slot===decision.requestedAction.slot&&!r.deferMerge)){
    const rows=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
    const copies=rows.filter(p=>p.id===s.id);
    const need=c.config.economy.mergeCountOverrides?.[s.id]??c.config.economy.mergeCount??3;
    if(copies.length+1===need)for(const sale of d.saleValues){
     if(!sale.canSell||sale.selected||!sale.surplusToGold||!d.economy.disposableUids.includes(sale.uid)||
        d.economy.protectedStructureUids?.includes(sale.uid))continue;
     const p=rows.find(u=>u.uid===sale.uid&&u.zone==='hand'&&u.items?.length===1);
     if(!p||p.id===s.id||c.chess[p.id]?.isGolden||!rows.some(u=>c.chess[u.id]?.isGolden&&
        c.chess[u.id].baseId===c.chess[p.id].baseId))continue;
     const it=p.items[0],gear=c.items[it.id];
     if(!gear?.giveBondId||gear.canGiveBond||gear.itemType!=='EQUIP')continue;
     const action={t:'g.sell',uid:p.uid};
     if(!checkAction(o,action,c).plausible)continue;
     // A returned badge occupies exactly the same slot. Quote the existing
     // equipment service on that public projection, then replan on the server.
     const projected={...o,own:{...o.own,hand:o.own.hand.map(x=>x?.uid===p.uid?
      {...it,kind:'item',ownerUid:null,items:[]}:x)}};
     const park=equipmentAction(projected,c,d,{capacity:true})?.action;
     if(park?.t==='g.equip'&&park.itemUid===it.uid)
      return wrap(action,'满仓确认碰牌，回收获准出售的溢出同名干员所带盟约装备',{saleConsent:sale});
    }
   }

   // A saved page also preserves the loose offer after upgrading. If the
   // normal boss is here, never waste the upgrade cost just to wait for space.
   if(!decision.action&&decision.reason==='needs-native-capacity-or-resource'&&
      o.public.round===(o.public.bossRound??14)&&o.own.shop.frozen&&
      !decision.state.bridge&&!decision.state.recruitTransaction&&!d.holdForStrength&&
      !d.search.frozenThirdIds?.length&&o.own.shop.level+2===d.search.tier&&
      o.own.shop.level<(d.search.maxLevel??6)&&d.search.allowDeferredBridgePurchase&&
      d.cards.some(r=>r.slot===decision.requestedAction.slot&&r.chessId===s.id&&!r.deferMerge)&&
      checkAction(o,{t:'g.levelUp'},c).plausible){
    const bodies=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
    const triples=o.own.shop.slots.some(v=>v&&!v.sold&&v.kind==='chess'&&!c.chess[v.id]?.isGolden&&
     bodies.filter(p=>p.id===v.id).length+o.own.shop.slots.filter(x=>x&&!x.sold&&x.id===v.id).length>=
     (c.config.economy.mergeCountOverrides?.[v.id]??c.config.economy.mergeCount??3));
    if(!triples)return wrap({t:'g.levelUp'},'已冻住单张且满仓无可售位置，用本轮余钱到达目标碰牌本');
   }
   // If every body is protected, retain a genuine funded request rather
   // than silently losing the shop or selling a protected producer.
   if(!decision.action&&decision.reason==='needs-native-capacity-or-resource'&&
      !o.own.shop.frozen&&o.public.round<(o.public.hiddenRound??15)&&
      d.cards.some(r=>r.slot===decision.requestedAction.slot&&r.chessId===s.id)&&
      checkAction(o,{t:'g.freeze'},c).plausible)
    return wrap({t:'g.freeze'},'已无合法腾位，保留已点名的牌，等下轮重新核算库存');
  }
  return decision;
 }
 if(decision.incomeDoll&&decision.action)return decision;
 // Capacity and revealed choices above retain priority. The selected settlement
 // owns spending while it is paying, banking or freezing a specific page.
 if(decision.pageOrder&&decision.action)return decision;
 const ctx={best:d.assessment,profile:{repeatNames:[]},options:{}};
 const phoneOrder=process.env.TEMPO406_PHONE_SERVICE;
 if(['ordered','ranked-explicit'].includes(phoneOrder)&&['g.levelUp','g.refresh'].includes(decision.action?.t)){
  const assigned=(d.equipment?.assignments||[]).filter(a=>c.items[a.itemId]?.name==='简易通讯机'&&
   (phoneOrder==='ranked-explicit'?a.targetUid!=null&&a.value>0:a.reason==='economically favorable already-owned phone'));
  if(assigned.length){
   const approved=equipmentAction(o,c,{...d,equipment:{assignments:assigned,actions:[],replacements:[],reservedSlots:d.equipment.reservedSlots}});
   if(approved?.action?.t==='g.equip')return wrap(approved.action,approved.reason,approved);
  }
 }
 if(process.env.TEMPO406_CONTROLLED_PAGER_UID){
  const assignments=(d.equipment?.assignments||[]).filter(a=>String(a.itemUid)===process.env.TEMPO406_CONTROLLED_PAGER_UID&&a.reason==='public pager timing comparison');
  if(assignments.length){
   const use=equipmentAction(o,c,{...d,equipment:{...d.equipment,assignments,actions:[]}});
   if(use)return wrap(use.action,use.reason,use);
  }
 }
 const recruit=!decision.incomeDoll&&recruitItemService(o,c,d,decision,ctx);
 if(recruit&&(!decision.pageOrder||recruit.action?.t==='g.equip'))return wrap(recruit.action,recruit.reason,recruit);
 const recruitBuy=!decision.pageOrder&&recruitSearchPurchase(o,c,d,decision,ctx);if(recruitBuy)return wrap(recruitBuy.action,recruitBuy.reason,recruitBuy);
 const all=assets(o),safe=all.filter(p=>p.kind==='chess'&&p.items.length<2);
 for(const it of all.filter(p=>p.kind==='item')){const f=itemFinance(it.id,c),p=safe.find(p=>!d.equipment?.reservedSlots?.some(x=>x.uid===p.uid));
  if(f&&f.kind!=='cash'&&p)return wrap({t:'g.equip',itemUid:it.uid,targetUid:p.uid},'运营立即启用已买收入玩偶；收入只计下回合');
 }
 // Defer combat allocation until the known financial series has finished.
 if(!decision.action||decision.action.t==='g.freeze'){const equip=equipmentAction(o,c,d);if(equip&&(!decision.pageOrder||equip.action.t==='g.equip'))return wrap(equip.action,equip.reason,equip);}
 if(decision.pageOrder)return decision;
 if(decision.incomeDoll)return decision;
 if(d.stageId?.startsWith('siracusa:chiave-')&&[2,4].includes(o.own.shop.level)&&
   o.own.funds<=o.own.shop.refreshPrice&&!(o.own.shop.freeRefreshes>0)&&!o.own.shop.frozen&&
   !decision.state.bridge&&!decision.requestedAction&&!decision.acquisitionGoal&&
   (!decision.action||decision.action.t==='g.refresh')&&d.search.pairSearch&&d.refreshControl!==-1){
  const allowed=new Set(d.economy?.disposableUids??[]),field=new Set(d.assessment?.selectedUids??[]);
  const texas=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='德克萨斯');
  const spare=texas.find(p=>p.zone!=='board'&&!p.items?.length&&c.chess[p.id].isGolden&&allowed.has(p.uid)&&!field.has(p.uid));
  if(spare&&texas.length>=2&&checkAction(o,{t:'g.sell',uid:spare.uid},c).plausible)
   return wrap({t:'g.sell',uid:spare.uid},'兑现多余金德克萨斯，保留同名户口并以免费刷新继续找牌');
 }
 if(['g.refresh','g.freeze'].includes(decision.action?.t)){
  const rows=(d.equipment?.assignments||[]).filter(x=>x.beacon||Number(process.env.SP_REV560)>=2&&x.conversion&&o.public.round>=(o.public.bossRound??14));
  if(rows.length){const use=equipmentAction(o,c,{...d,equipment:{...d.equipment,assignments:rows,actions:[],replacements:[]}});if(use)return wrap(use.action,use.reason,use);}
 }
 if(decision.action?.t==='g.refresh'&&!decision.accessSearchReveal&&!decision.acquisitionGoal){
  const trade=pineconePairTrade(o,c,d,decision.state);
  if(trade)return wrap(trade.action,trade.reason,trade.economic?{economic:trade.economic}:{});
 }
 const exchange=d.economy?.exchangeRollId;
 if(exchange&&decision.action?.t==='g.refresh'&&!decision.state.bridge&&!decision.state.settling&&
    !decision.accessSearchReveal&&!decision.acquisitionGoal&&!o.own.shop.freeRefreshes&&!o.own.shop.frozen&&
    o.own.hand.some(p=>!p)&&!o.own.temp?.some(Boolean)&&!all.some(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===c.chess[exchange].baseId)){
  const f=chessFinance(exchange,c),slot=o.own.shop.slots.findIndex(s=>s&&!s.sold&&s.id===exchange);
  const price=o.own.shop.slots[slot]?.price;
  if(f?.freeOnSell>=1&&price<=o.own.funds&&price-f.sale<=o.own.shop.refreshPrice&&
     checkAction(o,{t:'g.buy',slot},c).plausible)
   return wrap({t:'g.buy',slot},'用等价回收与免费刷新替代一次付费刷新',{economic:{
    slot,id:exchange,baseId:c.chess[exchange].baseId,originalUids:[],mode:'return-immediately',
    knownReturn:{sale:f.sale,free:f.freeOnSell,nextIncome:0}}});
 }
 const bank=bankingDecision(o,c,d,decision);if(bank)return wrap(bank.action,bank.reason,{economic:bank.economic});
 const reserve=recruitStoragePurchase(o,c,d,decision,ctx);if(reserve)return wrap(reserve.action,reserve.reason,reserve);
 // Exhausting the planner's action list is not itself purchase consent.
 // Never let a fallback spend the budget reserved for a frozen acquisition,
 // and require the strategy's explicit purchase admission (not equip utility).
 if(!decision.action&&!decision.requestedAction&&!decision.acquisitionGoal&&!decision.state.bridge)
  for(const x of d.equipment?.surplus||[]){
   const offer=x.action?.t==='g.buy'&&o.own.shop.slots[x.action.slot];
   if(x.action?.t==='g.buy'&&!offer)continue;
   if(x.purchaseApproval&&checkAction(o,x.action,c).plausible)return wrap(x.action,x.reason,{itemPurchaseIntent:x.purchaseApproval});
  }
 if(process.env.STRONGHOLD_PROMOTION_PAIR_TEST==='1'){
  const pair=promotionPairBeforeRoll(o,c,d,decision);
  if(pair)return wrap(pair.action,pair.reason,pair);
 }
 return decision;
}


