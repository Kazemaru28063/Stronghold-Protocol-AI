import {assets} from '../operations-cover/identity.mjs';
import {itemFinance,chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {cashStorage} from './cash-storage.mjs';

export function bankingDecision(o,c,d,decision){
 if(!d.economy.kaz||o.own.shop.rewardOffer||o.own.personalChoice||decision.state?.trade)return null;
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),safe=people.find(p=>(p.items||[]).length<2);
 if(!safe)return null; // Equip to consume; never issue destroy as a substitute.
 const next=decision.action?.t;
 // The final-unfreeze service must honor the same explicit coin reservation
 // that created the freeze. Otherwise both services toggle until action-limit.
 const openingCoin=(d.economy.kaz.high||d.economy.openingCoin)&&o.public.round===1&&o.own.shop.level===1&&people.length>=2&&o.own.funds===0&&o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&s.price===1&&itemFinance(s.id,c)?.kind==='cash'&&itemFinance(s.id,c).min>=1);
 if(openingCoin&&o.own.shop.frozen&&next==='g.freeze')return {action:null,reason:'保留开局金币冻结意图；二本升本后再兑现余钱'};
 if(next&&!['g.refresh'].includes(next))return null;
 const allowed=new Set(d.economy.disposableUids||[]),pairs=normalGroups(o,c),paired=new Set([...pairs.values()].filter(ps=>ps.length>=2).flatMap(ps=>ps.map(p=>p.uid)));
 const redeemable=all.reduce((s,p)=>s+(p.kind==='item'?itemFinance(p.id,c)?.min||0:allowed.has(p.uid)&&!paired.has(p.uid)&&!p.items?.length?chessFinance(p.id,c)?.sale||0:0),0);
 const minPrice=d.search.minUsefulPurchasePrice||3,refresh=o.own.shop.refreshPrice||0;
 const canBuyAfterRefresh=o.own.funds+redeemable-refresh>=minPrice;
 const bridge=decision.state?.bridge;
 const policy=d.equipmentPolicy,activationDeadline=policy?.deadline??d.economy.kaz.deadline;
 const visibleKey=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&!(bridge?.id===c.chess[s.id]?.baseId&&o.own.shop.level<bridge.buyTier)&&s.price<=o.own.funds+redeemable&&d.cards.some(r=>r.id===c.chess[s.id]?.baseId&&['key','home-member','side-member'].includes(r.purpose)));
 const choices=[];
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.kind!=='item'||!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  const f=itemFinance(s.id,c);if(!f)continue;
  if(f.kind==='next-income'){
   if(o.public.round>=(o.public.bossRound||14)||f.count<s.price||visibleKey||next==='g.refresh'&&(canBuyAfterRefresh||refresh===0))continue;
   if(d.economy.kaz.accessPending&&o.own.funds+redeemable>=o.own.shop.upgradePrice)continue;
   choices.push({slot,priority:3,reason:'1元玩偶：不挤占可见key或升本；再刷也无法即时购买，把会过期资金转为下轮收入'});
  }else if(f.kind==='permanent-income'){
   const rounds=Math.max(0,Math.min((o.public.bossRound||14)-1,activationDeadline)-o.public.round),returnBeforeDeadline=rounds*f.count;
   const waiting=d.economy.kaz.bridgeReady||policy?.stayAtLowTier&&!d.economy.kaz.accessPending&&d.search.phase!=='seek-key';
   if(!waiting||visibleKey||returnBeforeDeadline<s.price+1||next==='g.refresh')continue;
   if(d.economy.kaz.accessPending&&o.own.funds+redeemable>=o.own.shop.upgradePrice)continue;
   choices.push({slot,priority:1,reason:`3元玩偶：当前启动key齐全、等待碰升，预计发力前收入${returnBeforeDeadline}，成本${s.price}`} );
  }else if(f.kind==='cash'&&f.min>=s.price){
   if(visibleKey||next==='g.refresh'&&(canBuyAfterRefresh||refresh===0))continue;
   choices.push({slot,priority:2,reason:'把本轮余钱存成金币；需要时再通过原生装备动作兑现'});
  }
 }
 const top=choices.sort((a,b)=>b.priority-a.priority||a.slot-b.slot)[0];
 if(top){
  if(top.priority===2){const bundle=cashStorage(o,c,d);if(bundle)return bundle;}
  return {action:{t:'g.buy',slot:top.slot},reason:top.reason};
 }
 // A visible coin can bridge the tier-1 -> tier-2 opening with one leftover
 // gold next round. It is not an imagined future shop or future cash balance.
 if(!next&&!o.own.shop.frozen&&(d.economy.kaz.high||d.economy.openingCoin)&&o.public.round===1&&o.own.shop.level===1&&people.length>=2&&o.own.funds===0){
  const coin=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&s.price===1&&itemFinance(s.id,c)?.kind==='cash'&&itemFinance(s.id,c).min>=1);
  if(coin)return {action:{t:'g.freeze'},reason:'高K一本无当前搜索目标，冻结已展示金币，二本升本余钱可购买'};
 }
 return null;
}
