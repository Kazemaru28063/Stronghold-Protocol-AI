import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {cashStorage} from './cash-storage.mjs';
import {authorizedLiquidity} from './economy.mjs';
import {pineBank617} from './production-economy.mjs';

export function bankingDecision(o,c,d,decision){
 const reservePolicy=d.economy.reservePolicy;
 if(!reservePolicy?.enabled||o.own.shop.rewardOffer||o.own.personalChoice||decision.state?.trade)return null;
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),safe=people.find(p=>(p.items||[]).length<2);
 if(!safe)return null; // Equip to consume; never issue destroy as a substitute.
 const next=decision.action?.t;
 // The final-unfreeze service must honor the same explicit coin reservation
 // that created the freeze. Otherwise both services toggle until action-limit.
 const openingCoin=(reservePolicy.preferOpeningCoin||d.economy.openingCoin)&&o.public.round===1&&o.own.shop.level===1&&people.length>=2&&o.own.funds===0&&o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&s.price===1&&itemFinance(s.id,c)?.kind==='cash'&&itemFinance(s.id,c).min>=1);
 if(openingCoin&&o.own.shop.frozen&&next==='g.freeze')return {action:null,reason:'保留开局金币冻结意图；二本升本后再兑现余钱'};
 if(next&&!['g.refresh'].includes(next))return null;
 const redeemable=authorizedLiquidity(o,c,d).capacity-o.own.funds;
 const minPrice=d.search.minUsefulPurchasePrice||3,refresh=o.own.shop.refreshPrice||0;
 const canBuyAfterRefresh=o.own.funds+redeemable-refresh>=minPrice;
 const bridge=decision.state?.bridge;
 const visibleKey=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&!(bridge?.id===c.chess[s.id]?.baseId&&o.own.shop.level<bridge.buyTier)&&s.price<=o.own.funds+redeemable&&d.cards.some(r=>r.id===c.chess[s.id]?.baseId&&['key','home-member','side-member'].includes(r.purpose)));
 // The planned freeze is settled. Compare banks by expected return only
 // for expiring cash, never underwrite a future purchase with its mean.
 if(Number(process.env.SP_REV560)>=27&&!next&&o.own.shop.frozen&&o.own.hand.filter(x=>!x).length>=2){
  for(const [slot,s] of o.own.shop.slots.entries()){
   if(!s||s.sold||s.kind!=='item'||s.price>o.own.funds)continue;
   const f=itemFinance(s.id,c);
   if(f?.kind==='cash'&&f.max>f.min&&(f.max+f.min)/2>=s.price&&checkAction(o,{t:'g.buy',slot},c).plausible)
    return {action:{t:'g.buy',slot},reason:'冻结后把余钱存进储蓄罐，留待下次支出再开',economic:{mode:'hold',settlement:true,savings:true}};
  }
 }
 if(!next&&!visibleKey&&o.own.shop.frozen&&d.economy?.pineWindow){
  const pine=pineBank617(o,c,d,decision.state);
  if(pine)return pine;
 }
 const choices=[];
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.kind!=='item'||!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  const f=itemFinance(s.id,c);if(!f)continue;
  if(f.kind==='cash'&&f.min>=s.price){
   // A guaranteed coin can be held across rounds and cashed on demand. If
   // the planned reveal is payable in cash after banking, it costs no reveal.
   // Leave room for the next card and never liquidate another asset to bank it.
   const room=o.own.hand.filter(p=>!p).length;
   const fee=o.own.shop.freeRefreshes>0?0:refresh;
   const reserved=Math.max(d.repair?.reserve??0,d.economy.reserveCash??0);
   if(next==='g.refresh'&&room>=2&&o.own.funds-s.price>=fee+reserved)
    return {action:{t:'g.buy',slot},reason:'先无损存币，余下现金仍能刷新，见到需求再提现'};
   if(!next&&o.own.shop.level===1&&d.search.tier===2)
    return {action:{t:'g.buy',slot},reason:'为二本无损存币，等升本或明确购买时提现'};
   if(visibleKey||next==='g.refresh'&&(canBuyAfterRefresh||refresh===0))continue;
   choices.push({slot,priority:2,reason:'把本轮余钱存成金币；需要时再通过原生装备动作兑现'});
  }
 }
 const top=choices.sort((a,b)=>b.priority-a.priority||a.slot-b.slot)[0];
 if(top){
  const bundle=cashStorage(o,c,d);if(bundle)return bundle;
  return {action:{t:'g.buy',slot:top.slot},reason:top.reason};
 }
 // A visible coin can bridge the tier-1 -> tier-2 opening with one leftover
 // gold next round. It is not an imagined future shop or future cash balance.
 if(!next&&!o.own.shop.frozen&&(reservePolicy.preferOpeningCoin||d.economy.openingCoin)&&o.public.round===1&&o.own.shop.level===1&&people.length>=2&&o.own.funds===0){
  const coin=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&s.price===1&&itemFinance(s.id,c)?.kind==='cash'&&itemFinance(s.id,c).min>=1);
  if(coin)return {action:{t:'g.freeze'},reason:'高K一本无当前搜索目标，冻结已展示金币，二本升本余钱可购买'};
 }
 return null;
}

