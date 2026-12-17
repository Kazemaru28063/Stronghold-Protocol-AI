import {ROUTES} from './routes-v21.mjs';
// Plans use only copies already owned and unsold slots in this visible shop.
// They project native merges for ranking; the actor buys one real slot at a
// time and re-observes. Unseen promotion reward contents are never sampled.
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
export function visibleMergePlans(o,c,{evaluate,best,route,competition=()=>0,actionsLeft=56,includeForeign=false,flexibleMerges=false}={}){
 const groups=normalGroups(o,c),byId=new Map(),plans=[];
 for(const [slot,s]of o.own.shop.slots.entries())if(s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&!c.chess[s.id].isGolden){const id=c.chess[s.id].baseId;if(!byId.has(id))byId.set(id,[]);byId.get(id).push({slot,s});}
 for(const [id,offers]of byId){
  const r=c.chess[id],owned=groups.get(id)||[],need=(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-owned.length;
  if(need<1||need>offers.length||need>3||need>actionsLeft)continue;
  if(o.stockEstimate?.kind==='exact-public'&&(o.stockEstimate.remainingById[id]??Infinity)<need)continue;
  const used=best.roles.some(x=>x.baseId===id),home=!!ROUTES[route]?.home&&r.bonds.includes(ROUTES[route].home),purpose=ROUTES[route]?.keys.some(k=>k.name===r.canonicalFullName)||r.bonds.some(b=>ROUTES[route]?.side.includes(b));
  // This new high-priority bundle is for home development. Existing ordinary
  // pair/counter evaluation still handles outsiders. Freezing an incidental
  // transition pair here can forfeit the automatic shop and delay route keys.
  if(!home&&!(includeForeign&&used&&(purpose||best.roles.find(x=>x.baseId===id)?.tank>=.5||best.roles.find(x=>x.baseId===id)?.direct>=.5)))continue;
  const choices=offers.sort((a,b)=>a.s.price-b.s.price).slice(0,need),cost=choices.reduce((n,x)=>n+x.s.price,0);
  const affordable=cost<=o.own.funds;let q=structuredClone(o),merged=false,legal=true;q.own.funds=Math.max(cost,q.own.funds);
  for(const {slot,s}of choices){
   if(!checkAction(q,{t:'g.buy',slot},c).plausible){legal=false;break;}
   q.own.funds-=s.price;q.own.shop.slots[slot].sold=true;
   const projected=projectVisibleGain(q,{uid:-80000-slot,id:s.id,kind:'chess',items:[]},c);q=projected.observation;merged||=projected.projection.autoMergePossible;
   // The projection appends a virtual slot. Put the gain in real free space.
   const gained=q.own.hand.pop(),free=q.own.hand.findIndex(x=>!x);if(free<0){legal=false;break;}q.own.hand[free]=gained;
   for(const it of projected.projection.returnedEquipmentIntents){const k=q.own.hand.findIndex(x=>!x);if(k<0){legal=false;break;}q.own.hand[k]={...it,uid:it.itemUid,kind:'item'};}
  }
  const rewardTier=Math.min(c.config.economy.rewardOffer?.maxTier||6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset||1));
  if(!legal||!merged){
   // A concrete unaffordable multi-copy opportunity can justify freezing.
   if(cost>o.own.funds&&used)plans.push({hold:true,id,name:r.canonicalFullName,cost,need,rewardTier,value:3+rewardTier*.4});
   continue;
  }
  const after=evaluate(q),margin=after.score-best.score;
  // Native reward is an option at a known tier, not an invented winning card.
  // Do not buy an irrelevant merge just for its reward or erase a large combat loss.
  if(!flexibleMerges&&(margin<-.25||!used&&margin<.1))continue;
  const rewardOption=1.5+rewardTier*.65,value=margin*3+rewardOption+Math.min(3,owned.length*1.2)-cost*.12-competition(id);
  if(value<=0&&!flexibleMerges)continue;
  plans.push({action:affordable?{t:'g.buy',slot:choices[0].slot}:null,hold:!affordable,value,id,name:r.canonicalFullName,cost,need,rewardTier,margin,
   ...(Number.isFinite(after.currentScore)?{currentMargin:after.currentScore-best.currentScore,futureMargin:after.futureScore-best.futureScore}:{}),
   reason:`兑现可见连续碰牌：手中${owned.length}张＋商店${need}张${r.canonicalFullName}，合成精锐并取得${rewardTier}本原生奖励选项`,
   plan:{kind:'visible-merge',steps:choices.map(({slot,s})=>({action:{t:'g.buy',slot},offerId:s.id})),expected:{id,cost,merge:true,rewardTier,scoreMargin:margin,unseenRewardValue:0}}});
 }
 return plans.sort((a,b)=>b.value-a.value);
}
