// Bounded known-resource sale -> level-up plans. No shop/reward is invented.
// Both current combat loss and lost owned development options are priced on
// the complete remaining roster, rather than summing isolated sale margins.
import {assets} from '../operations-cover/identity.mjs';
import {chessFinance,pairInventory} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {counterOption} from './counter-plan.mjs';
import {pieceBonds} from './membership.mjs';
import {routeSpec} from './routes.mjs';
export function upgradeSaleSequences(o,c,{best,plan,options,evaluate,sales,actionsLeft=56}={}){
 if(!options.familyDiscipline||o.own.shop.rewardOffer||o.own.shop.level>=o.own.shop.maxLevel||o.own.funds>=o.own.shop.upgradePrice)return[];
 const all=assets(o).filter(p=>p.kind==='chess'),home=plan.home,keys=new Set(routeSpec(o,options).keys.map(k=>k.name));
 const pool=sales.filter(s=>!s.p.items?.length&&s.p.id!=='chess_char_1_15_a'&&(chessFinance(s.p.id,c)?.sale||0)>0);
 const orders=[pool,pool.toSorted((a,b)=>Number(pieceBonds(a.p,c).includes(home))-Number(pieceBonds(b.p,c).includes(home))||a.cost-b.cost)];
 const out=[],seen=new Set();
 for(const order of orders){let funds=o.own.funds;const removed=[],steps=[];
  for(const s of order){if(removed.length>=Math.min(6,all.length-2,actionsLeft-1))break;removed.push(s.p.uid);funds+=chessFinance(s.p.id,c).sale;steps.push({action:{t:'g.sell',uid:s.p.uid}});if(funds>=o.own.shop.upgradePrice)break;}
  if(funds<o.own.shop.upgradePrice||removed.length<2)continue;
  const key=[...removed].sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);
  const deleted=new Set(removed),keep=p=>!p||!deleted.has(p.uid),q={...o,own:{...o.own,funds,board:o.own.board.filter(keep),hand:o.own.hand.map(p=>keep(p)?p:null),temp:o.own.temp.map(p=>keep(p)?p:null)}};
  if(!checkAction(q,{t:'g.levelUp'},c).plausible)continue;
  const after=evaluate(q),lostPairs=pairInventory(o,c,best).filter(p=>p.uids.some(uid=>deleted.has(uid))),counterLoss=options.counterPlanning?Math.max(0,-counterOption(o,q,c,options).gain):0;
  const pairLoss=lostPairs.reduce((n,p)=>n+(c.chess[p.id].bonds.includes(home)||keys.has(c.chess[p.id].canonicalFullName)?2:2*(1-(options.tempoK??0))**2),0);steps.push({action:{t:'g.levelUp'}});
  out.push({action:steps[0].action,value:0,fundingUpgrade:true,fundingAmount:funds-o.own.funds,
   saleCurrent:Math.max(0,best.currentScore-after.currentScore),saleFuture:Math.max(0,best.futureScore-after.futureScore),salePremium:counterLoss+pairLoss,fundingNeeds:after.unmetNeeds,saleLossTerms:{counterLoss,pairLoss,pairIds:lostPairs.map(p=>p.id)},
   reason:'比较兑现'+removed.map(uid=>c.chess[all.find(p=>p.uid===uid).id].canonicalFullName).join('、')+'后升本；计入完整剩余名单的战力／发育损失',
   plan:{kind:'known-inventory-sales-then-upgrade',steps,expected:{removedUids:removed,level:o.own.shop.level+1,upgradePrice:o.own.shop.upgradePrice,remainingFunds:funds-o.own.shop.upgradePrice,unknownNextShop:true,verifyEveryNativeStep:true}},
   upgradeIntent:{level:o.own.shop.level+1,price:o.own.shop.upgradePrice,knownSales:removed,scope:'bounded-native-sequence',unknownNextShop:true}});
 }
 return out;
}
