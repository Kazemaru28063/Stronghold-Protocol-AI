import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {remaining} from './opportunities.mjs';

// Economics executes a strategy-approved finite layer budget. Unknown grants
// are never spendable cash: only the new, specifically bound body is resold.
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
  choices.push({slot,id:s.id,baseId:r.baseId,mode:'return-immediately',production:true,
   originalUids:all.filter(x=>x.kind==='chess'&&c.chess[x.id]?.baseId===r.baseId).map(x=>x.uid),
   knownReturn:{sale:f.sale,free:f.freeOnGain+f.freeOnSell,nextIncome:f.nextOnSell},
   quote:{price:s.price,cashLoss,extraConditional:extra,futureDiscounted:future,freeDiscounted:free,effectiveLoss},
   reason:'夕与星源已就位：用有限预算购买并返售低损角色，兑现购人和花钱叠层；额外赠卡揭示后再决定'});
 }
 return choices.sort((a,b)=>a.quote.effectiveLoss-b.quote.effectiveLoss||a.quote.cashLoss-b.quote.cashLoss||a.slot-b.slot)[0]||null;
}
