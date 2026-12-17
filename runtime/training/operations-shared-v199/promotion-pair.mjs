import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {fundingResource} from './economy.mjs';
import {remaining} from './opportunities.mjs';

// Test a single promotion pair on the live page. No future shops, combat
// data or reward rolls are used. Strategic purchases and upgrades go first.
export function promotionPairBeforeRoll(o,c,d,decision){
 const shop=o.own.shop;
 if(d.stageId!=='siracusa:chiave-five-merge'||shop.level!==4||d.search.rewardTier!==5||
    !d.search.pairSearch||decision.state.bridge||decision.pageOrder||shop.frozen)return null;
 const groups=normalGroups(o,c);
 const acceptable=id=>c.chess[id]?.tier<=shop.level&&
   c.chess[id].bonds.some(b=>b==='siracusaShip'||b==='investShip');
 const missing=id=>(c.config.economy.mergeCountOverrides?.[id]??c.config.economy.mergeCount??3)-(groups.get(id)?.length??0);
 const pairs=[...groups.keys()].filter(id=>c.chess[id].tier<=shop.level&&missing(id)===1);
 if(decision.refreshFunding&&decision.action?.t==='g.sell'&&pairs.length===1&&acceptable(pairs[0])){
  const uids=groups.get(pairs[0]).map(p=>p.uid);
  if(!uids.includes(decision.action.uid))return null;
  const alternative=fundingResource(o,c,d,shop.refreshPrice,{protectedUids:uids});
  return {action:alternative??null,reason:'保留唯一可碰的构筑对子，不拆对子支付盲刷新'};
 }
 if(decision.action?.t!=='g.refresh'||decision.requestedAction||decision.acquisitionGoal)return null;
 const candidates=[];
 for(const [slot,s] of shop.slots.entries()){
  if(s?.kind!=='chess'||s.sold||!acceptable(s.id)||!groups.has(s.id))continue;
  const need=missing(s.id),left=remaining(o,s.id);
  if(need>1&&left!==null&&left<need)continue;
  if(need!==1&&(need!==2||pairs.length||o.public.round>=(o.public.hiddenRound??15)||
     !o.own.hand.includes(null)||o.own.funds<2*s.price+shop.refreshPrice))continue;
  if(o.own.funds<s.price||!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  candidates.push({slot,id:s.id,need,price:s.price});
 }
 candidates.sort((a,b)=>a.need-b.need||a.price-b.price||a.slot-b.slot);
 const row=candidates[0];
 return row?{action:{t:'g.buy',slot:row.slot},reason:'用已有本家或投资人准备四碰五',
  purchaseRequest:{id:row.id,purpose:'bridge-reserve',acquire:'pair'}}:null;
}
