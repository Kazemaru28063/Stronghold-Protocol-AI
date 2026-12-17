import {nextPurchasePromotes} from './native-finance-guards.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {purchaseAdmission} from './purchase-admission.mjs';

// Enumerate the small, REVEALED shop only. Compare complete banking bundles,
// with current principal reserved, rather than buying a coin then wasting cash.
export function cashStorage(o,c,d,reserve=0,{fullyLossless=false,allowRemainder=false}={}){
 const budget=o.own.funds-reserve,groups=normalGroups(o,c),room=o.own.hand.filter(p=>!p).length;
 if(budget<1||room<(fullyLossless?1:2))return null;
 const people=assets(o).filter(p=>p.kind==='chess'),offers=[];
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.price>budget)continue;
  if(s.kind==='item'){
   const f=itemFinance(s.id,c);if(f?.kind==='cash'&&people.some(p=>(p.items||[]).length<2))offers.push({slot,cost:s.price,stored:f.min,body:false,id:s.id});
  }else{
   const r=c.chess[s.id],f=r&&chessFinance(s.id,c);
   if(nextPurchasePromotes(o)||!f||r.isGolden||s.price>2||f.sale<=0||f.randomOnGain||f.specialOnSell||f.gainItems.length||f.freeOnGain||f.freeOnSell||f.nextOnSell||d.economy.holdBlockedIds?.includes(r.baseId))continue;
   if(d.search.investmentBlockedIds?.includes(r.baseId)&&d.cards.some(q=>q.id===r.baseId))continue;
   if(!purchaseAdmission(o,c,d,s.id,{investment:false}).allowed)continue;
   offers.push({slot,cost:s.price,stored:f.sale,body:true,id:r.baseId});
  }
 }
 let best=null;
 for(let mask=1;mask<(1<<offers.length);mask++){
  const picks=offers.filter((_,i)=>mask&(1<<i));if(fullyLossless?picks.length>room:picks.length>=room)continue;
  const cost=picks.reduce((s,x)=>s+x.cost,0);if(cost>budget)continue;
  if(fullyLossless&&((!allowRemainder&&cost!==budget)||picks.some(x=>x.stored<x.cost)))continue;
  const ids=[...new Set(picks.filter(x=>x.body).map(x=>x.id))];
  if(ids.some(id=>(groups.get(id)||[]).length+picks.filter(x=>x.body&&x.id===id).length>=(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)))continue;
  const stored=picks.reduce((s,x)=>s+x.stored,0),bodies=picks.filter(x=>x.body).length;
  // On equal guaranteed redemption, prefer the smaller outlay and the liquid coin.
  if(!best||stored>best.stored||stored===best.stored&&(cost<best.cost||cost===best.cost&&bodies<best.bodies))
   best={picks,cost,stored,bodies,reserve,expiringAfter:budget-cost};
 }
 if(!best)return null;
 const first=best.picks.sort((a,b)=>Number(b.body)-Number(a.body)||a.slot-b.slot)[0];
 return{...best,action:{t:'g.buy',slot:first.slot},economic:first.body?{mode:'hold',baseId:first.id}:undefined,
  reason:`按整组理财结算选择：保留本金${reserve}，可存${best.stored}金币与${best.bodies}张身体；不为存钱提前卖人`};
}

