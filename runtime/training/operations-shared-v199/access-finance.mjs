import {permitsRefresh} from '../operations-common/refresh-permission.mjs';
import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {fundingResource as fundBank} from './economy.mjs';
import {cashStorage} from './cash-storage.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';

// Only called after deciding not to roll before the pending level-up. Future
// returns rank legal detours; they never pay for the level-up in this PREP.
export function accessFinance(o,c,d,required,state={}){
 if((state.economyCycles||0)>=4||d.economy.allow===false)return null;
 // Choosing to level before rolling is not a promise to stop spending for
 // this round. If any post-level cash remains in an active search path,
 // keep it liquid: existing disposable reserves may finance the drawn card.
 // Requiring a whole roll-plus-card in cash missed precisely that case.
 // More than one roll may be needed;
 // buying a lossy bank now and selling it after the next roll wastes principal.
 // End-of-PREP banking remains available once the actual search has stopped.
 if(required>0&&o.own.shop.level>=2&&d.search.tier>o.own.shop.level&&o.own.funds>required)return null;
 const all=assets(o),groups=normalGroups(o,c),choices=[];
 if(!all.some(p=>p.kind==='chess'))return null;
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold)continue;
  const projected=structuredClone(o);projected.own.funds=Math.max(o.own.funds,s.price);
  if(!checkAction(projected,{t:'g.buy',slot},c).plausible)continue;
  if(s.kind==='item'){
   const f=itemFinance(s.id,c);if(!f||o.own.funds-s.price<required||!all.some(p=>p.kind==='chess'&&(p.items||[]).length<2))continue;
   if(f.kind==='cash'&&f.min>=s.price)choices.push({slot,value:300+f.min,reason:'先把升本余钱存成金币；升本资金完整保留，金币按需跨回合兑现'});
   if(f.kind==='next-income'&&f.count>=s.price&&o.public.round<(o.public.bossRound||14))choices.push({slot,value:400+f.count,reason:'本轮确定升本不刷新：先买收入玩偶，再升本，收入只计入下轮'});
   continue;
  }
  const r=c.chess[s.id],f=r&&chessFinance(s.id,c);if(nextPurchasePromotes(o)||!r||!f||r.isGolden||f.randomOnGain||f.specialOnSell||f.gainItems.length)continue;
  if(d.cards.some(x=>x.id===r.baseId)||d.cardValues?.[r.baseId]?.retain)continue;
  if((groups.get(r.baseId)||[]).length+1>=(c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3))continue;
  const loss=s.price-f.sale,free=f.freeOnGain+f.freeOnSell,future=o.public.round<(o.public.bossRound||14)?f.nextOnSell:0;
  if(loss>future+free||future+free<=0)continue;
  // First fund the complete transaction's CURRENT cash requirement. Do not
  // spend tomorrow's grant, or liquidate extra reserves for ordinary banking.
  const principal=Math.max(s.price,required+s.price-f.sale);
  let funding=null;
  if(o.own.funds<principal){
   // A stored coin is strictly more flexible than a refresh voucher. Only
   // an actual net-income investment may draw on saved principal here.
   if(future<=Math.max(0,loss))continue;
   if(required<=0)continue;
   const people=all.filter(p=>p.kind==='chess'), retained=people.find(p=>!d.economy.disposableUids?.includes(p.uid))||people[0],protectedUids=[retained.uid];
   funding=fundBank(o,c,d,principal,{protectedUids});if(!funding)continue;
  }
  const e={slot,id:s.id,baseId:r.baseId,mode:future===0&&o.own.funds-s.price>=required?'hold':'return-immediately',originalUids:all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r.baseId).map(p=>p.uid),knownReturn:{sale:f.sale,free,nextIncome:future}};
  if(e.mode==='return-immediately'&&d.cardValues?.[r.baseId]?.useValue>0)continue;
  choices.push({slot,economic:e,funding,principal,value:future>=Math.max(1,loss)?320+future:100+free,reason:future?'升本前先买卖经济牌：当轮本金足够升本，额外收入留到下轮':e.mode==='hold'?'升本前买入经济储备，保留身体与延后卖出选择':'升本前把会过期的余钱转成可继承的免费刷新；购买后仅为完成升本再出售'});
 }
 const storage=cashStorage(o,c,d,required);
 if(storage)choices.push({slot:storage.action.slot,economic:storage.economic,value:300+storage.stored+storage.bodies*.02,reason:storage.reason});
 const q=choices.sort((a,b)=>b.value-a.value||a.slot-b.slot)[0];
 return q?.funding?{action:q.funding,reason:'先筹齐可见理财交易本金；买入、卖出后仍够升本，不预支下一轮收入',funding:{required:q.principal,onlyNextAction:true}}:q?{action:{t:'g.buy',slot:q.slot},reason:q.reason,economic:q.economic}:null;
}

export function earlyThreeDecision(o,c,d,state,fundingResource){
 if(!d.search.earlyThree)return undefined;
 const all=assets(o).filter(p=>p.kind==='chess'),level=o.own.shop.level,round=o.public.round;
 const offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?[{...s,slot,request:d.cards.find(r=>r.id===c.chess[s.id].baseId)}]:[]).filter(s=>purchaseAdmission(o,c,d,s.id,{investment:!!s.request}).allowed);
 // The second opening body can be a liquid reserve, not a new construction
 // investment. Filter admission before ranking; rejected candidates must not
 // terminate PREP while another affordable, legal body remains.
 const buy=s=>({action:{t:'g.buy',slot:s.slot},reason:s.request?'速三路径：只购买本轮需要且有后续位置的角色':'首轮低损储备补第二张身体；不视作后续必须保留的构筑',purchaseRequest:s.request,
  ...(!s.request&&s.kind==='chess'?{economic:{mode:'hold',baseId:c.chess[s.id].baseId,openingBody:true}}:{})});
 const desired=offers.filter(s=>s.request&&s.request.acquire!=='pair'&&!all.some(p=>c.chess[p.id]?.baseId===c.chess[s.id].baseId)).sort((a,b)=>b.request.priority-a.request.priority||a.price-b.price);
 if(round===1){
  if(all.length<2){
   const rank=s=>(s.request?20:0)+(chessFinance(s.id,c)?.nextOnSell||0)*8+(chessFinance(s.id,c)?.freeOnSell||0)*2;
   const s=offers.filter(s=>s.price<=2&&s.price<=o.own.funds).sort((a,b)=>rank(b)-rank(a)||a.slot-b.slot)[0];
   if(s)return buy(s);
  }
  const bank=accessFinance(o,c,d,0,state);if(bank)return bank;
  const coin=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&itemFinance(s.id,c)?.kind==='cash'&&s.price===1);
  if(coin&&!o.own.shop.frozen)return{action:{t:'g.freeze'},reason:'首轮两张身体已到位，保留金币供下轮升本余钱购买'};
  return{action:null,reason:'首轮不为三本核心支付一本刷新费'};
 }
 if(state.accessSwap){
  const s=o.own.shop.slots[state.accessSwap.slot];
  if(!s||s.sold||s.id!==state.accessSwap.id)state.accessSwap=null;
  else if(level>=state.accessSwap.afterTier){const out=buy({...s,slot:state.accessSwap.slot,request:state.accessSwap.request});out.completion='access-swap';return out;}
 }
 // A starting Greyy can finance a two-gold replacement AFTER levelling while
 // his next-round grant bridges the next upgrade. Bind the visible replacement.
 if(level===1&&!state.accessSwap){
  const grey=all.find(p=>d.economy.disposableUids.includes(p.uid)&&chessFinance(p.id,c)?.nextOnSell>0&&!p.items?.length&&all.filter(q=>c.chess[q.id].baseId===c.chess[p.id].baseId).length===1);
  const replacement=grey&&desired.find(s=>s.price<=o.own.funds+chessFinance(grey.id,c).sale-o.own.shop.upgradePrice);
  if(replacement){state.accessSwap={slot:replacement.slot,id:replacement.id,request:replacement.request,afterTier:2};return{action:{t:'g.sell',uid:grey.uid},reason:'先兑现已持有经济牌的下轮收入，升本后用余钱换入已展示的有效角色'};}
 }
 const mayUpgrade=level===1||round>=3;
 if(mayUpgrade){
  const required=o.own.shop.upgradePrice+(state.accessSwap?.afterTier>level?o.own.shop.slots[state.accessSwap.slot].price:0);
  const finance=accessFinance(o,c,d,required,state);if(finance)return finance;
  if(o.own.funds>=required){
   return{action:{t:'g.levelUp'},reason:'已完成不挤占本金的理财，再进入目标等级；未持有的核心不计作战力'};
  }
  if(d.search.earlyThree.allowSale){const action=fundingResource(o,c,d,required);if(action)return{action,reason:'仅兑现升本实际缺口；保留必要结构和对子，不预卖购牌预算'};}
 }
 const affordable=desired.find(s=>s.price<=o.own.funds);if(affordable)return buy(affordable);
 const neededItem=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='item'&&s.price<=o.own.funds&&d.items.some(r=>r.id===s.id)?[{...s,slot}]:[])[0];
 if(neededItem)return buy(neededItem);
 const bank=accessFinance(o,c,d,0,state);if(bank)return bank;
 if(level===2&&round===2&&!state.accessSwap){
  // Ordinary exchange comes after the level-up, including gain-time effects.
  const idle=all.find(p=>d.search.earlyThree.safeSaleUids.includes(p.uid));
  const swap=idle&&desired.find(s=>s.price<=o.own.funds+(chessFinance(idle.id,c)?.sale||0));
  if(swap){state.accessSwap={slot:swap.slot,id:swap.id,request:swap.request,afterTier:2};return{action:{t:'g.sell',uid:idle.uid},reason:'已升本，再用闲置角色与余钱交换最终有效户口'};}
 }
 const pending=desired[0];if(pending){if(!o.own.shop.frozen)return{action:{t:'g.freeze'},reason:'保留最终有效角色，升本后的收入再购买'};return{action:null,reason:'冻结保留有效角色，等待下轮资金'};}
 // This is a transit-tier leftover-money fallback, not current-key search.
 // It must not burn stored free charges merely to try to clear one gold.
 if((state.refreshes||0)<1&&o.own.funds>=o.own.shop.refreshPrice&&permitsRefresh(d)&&
    (d.refreshControl===1||o.own.shop.freeRefreshes===0&&o.own.shop.refreshPrice>0&&o.own.funds>0)){
  if(o.own.shop.frozen)return{action:{t:'g.freeze'},reason:'没有保留对象，解除冻结后使用最后的余钱搜索'};
  return{action:{t:'g.refresh'},reason:'本轮理财、有效换人均不可行，最后才刷新一次看可冻结目标'};
 }
 return{action:null,reason:'速三路径等待下一轮收入；不追加过渡对子'};
}

