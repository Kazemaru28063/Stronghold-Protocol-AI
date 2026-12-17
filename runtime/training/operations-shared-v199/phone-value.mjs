import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining,recruitRecords} from './opportunities.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {kazPhoneGoal} from './kaz-phone-goal.mjs';

export function quoteRecruitPhone(o,c,d,item,price){
 // A held small phone can expose a pair before spending any more money.
 // The investor preference only breaks ties outside the pure home pool.
 if(Number(process.env.SP_REV560)>=18&&price===0&&d.stageId?.startsWith('yan:')&&item.name==='简易通讯机'){
  const pure=phoneTarget(o,c,item,[],{price,outcomes:d.phoneOutcomes,cardValues:d.cardValues,
   rewardTier:d.search.rewardTier,forbiddenMergeShopTiers:d.search.forbiddenMergeShopTiers,
   receiverBonds:b=>b.length===1&&b[0]==='yanShip'});
  if(pure.expectedValue>0)return {...pure,pureHome:true,reason:'纯本家先揭示，再按实际库存规划对子'};
 }
 if(item?.name==='寻呼模块'&&d.stageId?.startsWith('aegir:jessica-')&&
   !(Number(process.env.SP_REV560)>=4&&o.public.round>=(o.public.hiddenRound??15)&&o.own.shop.level<5&&o.own.shop.upgradePrice>o.own.funds)){
  const terminal=recruitRecords(o,c,5,true).find(r=>r.canonicalFullName==='克莱门莎');
  if(o.own.shop.level<5||!terminal)return {chance:0,accepted:false,reserve:true,reason:'五本纯阿戈尔寻呼'};
  const e=phoneTarget(o,c,item,[terminal.baseId],{price,prioritizeKey:true,receiverBonds:b=>b.length===1&&b[0]==='egirShip'});
  return {...e,accepted:e.chance>0,producerGoal:terminal.baseId,producerGoals:[terminal.baseId],orderedGoals:true};
 }
 if(process.env.STRONGHOLD_OPS553==='1'&&d.stageId?.startsWith('yan:')&&!o.own.bonds?.some(b=>b.bondId==='investShip'&&b.active)){
  const receiver=assets(o).find(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='琳琅诗怀雅'&&(p.items?.length??0)<2);
  if(receiver){
   const e=phoneTarget(o,c,item,[],{outcomes:d.phoneOutcomes,price,cardValues:d.cardValues,rewardTier:d.search.rewardTier,forbiddenMergeShopTiers:d.search.forbiddenMergeShopTiers,receiverId:c.chess[receiver.id].baseId});
   if(e.expectedValue>0)return {...e,preferredReceiver:true,reason:'三投资未启动：优先琳琅的投资招募池'};
  }
 }
 const goal=kazPhoneGoal(o,c,d,item);
 if(goal){
  const e=phoneTarget(o,c,item,goal.primary?[goal.primary]:goal.ids,{outcomes:goal.ids.map(id=>({id,value:1})),price,
   prioritizeKey:!!goal.latePager,kazProducer:!goal.receiver&&!goal.latePager,receiverId:goal.receiver,
   receiverBonds:goal.receiver||goal.latePager?null:b=>b.includes('indomShip')||b.length===1&&b[0]==='kazimierzShip'});
  return {...e,producerGoal:goal.primary??goal.ids[0],producerGoals:goal.ids,orderedGoals:!!goal.latePager,accepted:goal.latePager?e.chance>0:true,reason:goal.reason};
 }
 return phoneTarget(o,c,item,[],{outcomes:d.phoneOutcomes,price,cardValues:d.cardValues,rewardTier:d.search.rewardTier,forbiddenMergeShopTiers:d.search.forbiddenMergeShopTiers});
}

// Operations only prices the strategy's supplied outcomes. Faction-specific
// definitions of a useful phone result live in the private strategy teacher.
export function phoneTarget(o,c,item,targetIds,context={}){
 const targets=new Set((targetIds.length?targetIds:(context.outcomes||[]).filter(x=>x.value>=.99).map(x=>x.id)).filter(id=>c.chess[id]?.tier<=o.own.shop.level));
 const useful=new Map((context.outcomes||[...targets].map(id=>({id,value:1,reason:'current-key'}))).map(x=>[x.id,x]));
 // The route supplies unit usefulness; operations supplies merge access.
 // A fourth-shop grant can complete a tier-five reward, never directly draw it.
 const tier=Math.min(6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
 if(context.rewardTier===tier&&!context.forbiddenMergeShopTiers?.includes(o.own.shop.level))for(const [id,ps]of normalGroups(o,c)){
  if(!context.cardValues?.[id]?.investment)continue;
  const need=(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-ps.length;
  const value=need===1?.85:need===2?.35:0;
  if(value>(useful.get(id)?.value||0))useful.set(id,{id,value,reason:need===1?'useful-merge-reward-opportunity':'useful-pair-development',rewardTier:tier,guaranteedKey:false});
 }
 // A held phone already paid for can turn a home draw into a pair or liquid reserve.
 // Do not count an unrevealed grant as cash or change the purchase quote.
 const held=context.price===0&&process.env.STRONGHOLD_OPS552==='1'&&context.cardValues;
 if(held&&o.own.shop.level>=4){
  for(const [id,v] of Object.entries(context.cardValues)){
   if(!v.homeMember||v.investmentReason==='retired'||!c.chess[id])continue;
   const value=v.constructionDemand?.55:v.investment?.25:.1;
   if(value>(useful.get(id)?.value??0))useful.set(id,{id,value,reason:v.constructionDemand?'home-demand':'home-pair-or-reserve'});
  }
 }
 const records=recruitRecords(o,c,o.own.shop.level,item.name==='寻呼模块');
 if(records.some(r=>remaining(o,r.baseId)===null))return{chance:0,accepted:false,reason:'public-stock-unavailable'};
 const rollPool=records.filter(r=>remaining(o,r.baseId)>0),total=rollPool.reduce((s,r)=>s+remaining(o,r.baseId),0);
 const good=rollPool.reduce((s,r)=>s+(useful.has(r.baseId)?remaining(o,r.baseId):0),0);
 const slots=Math.max(1,o.own.shop.slots.filter(s=>s?.kind==='chess').length),rollChance=total?1-(1-good/total)**slots:0;
 const buyMean=good?rollPool.reduce((s,r)=>s+(useful.has(r.baseId)?remaining(o,r.baseId)*(r.price??c.config.economy.chessPrice[r.tier].normal):0),0)/good:3;
 const free=Math.max(0,o.own.shop.freeRefreshes||0),fee=o.own.shop.refreshPrice??c.config.economy.refreshPrice??1;
 // A geometric search uses the already-owned free rolls first. These rolls
 // cannot buy cards, so the purchase price remains part of the comparison.
 const refreshCost=fee*(1-rollChance)**free/Math.max(.001,rollChance)+buyMean;
 const pager=item.name==='寻呼模块',draw=Math.max(1,pager?item.params?.refresh_cnt??3:item.params?.count??1),price=context.price??item.price??2,cache=new Map(),choices=[];
 for(const p of assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]&&(p.items||[]).length<2)){
  if(context.receiverId&&c.chess[p.id].baseId!==context.receiverId)continue;
  const bonds=pieceBonds(p,c);
  if(context.receiverBonds&&!context.receiverBonds(bonds))continue;
  const signature=[...bonds].sort().join('|');let estimate=cache.get(signature);
  if(!estimate){
   const pool=rollPool.filter(r=>r.bonds.some(b=>bonds.includes(b))),massTotal=pool.reduce((s,r)=>s+remaining(o,r.baseId),0);
   const mass=test=>massTotal?pool.reduce((s,r)=>s+(test(r)?remaining(o,r.baseId):0),0)/massTotal:0;
   const singleUseful=mass(r=>useful.has(r.baseId)),singleKey=mass(r=>targets.has(r.baseId));
   // Pager samples distinct identities. This independent-draw success estimate
   // is conservative, explicitly not an exact forecast of its native offers.
   const success=p=>{
    if(pager)return 1-(1-p)**draw; // identity-distinct: conservative lower bound
    // Direct grants remove one pool copy per successful grant. Two normal
    // phones merged into a gold phone still grant two cards, possibly same-name.
    let miss=1;for(let j=0;j<Math.min(draw,massTotal);j++)miss*=Math.max(0,massTotal*(1-p)-j)/(massTotal-j);
    return 1-miss;
   };
   const chance=success(singleKey),usefulChance=success(singleUseful);
   const levels=[...new Set(pool.map(r=>useful.get(r.baseId)?.value||0))].filter(x=>x>0).sort((a,b)=>a-b);
   let expected=0,prev=0;for(const level of levels){expected+=(level-prev)*success(mass(r=>(useful.get(r.baseId)?.value||0)>=level));prev=level;}
   const expectedCost=price/Math.max(.001,usefulChance),broad=usefulChance>=.75,focused=chance>=.65;
   estimate={chance,usefulChance,singleUseful,draws:draw,expectedValue:expected,expectedCost,refreshCost,comparisonFreeRefreshes:free,comparisonRefreshFee:fee,
    accepted:massTotal>0&&(broad||focused)&&expected>=.65&&expectedCost<=refreshCost*.95,
    outcomes:pool.map(r=>({id:r.baseId,name:r.canonicalFullName,copies:remaining(o,r.baseId),...(useful.get(r.baseId)||{value:0,reason:'unused'})})),
    evidence:'copy-weighted public pool; direct grants remove copies; conservative pager approximation; ordinary refresh comparison includes owned free rolls; no special-refresh model',
    reason:broad?'大部分结果推进当前构筑':focused?'公开牌库已集中在当前核心':'筛选不足：不为单一低概率目标购买电话'};cache.set(signature,estimate);
  }
  if(context.kazProducer){
   const pure=bonds.length===1&&bonds[0]==='kazimierzShip';
   const twoChoice=bonds.includes('indomShip')&&estimate.outcomes.length<=2&&estimate.chance>0;
   if(!pure&&!twoChoice)continue;
   choices.push({...estimate,recipient:p.uid,priority:twoChoice?2:1});
  }else {
   const pureHome=held&&bonds.length===1&&estimate.outcomes.length>0&&estimate.outcomes.every(r=>context.cardValues[r.id]?.homeMember);
   choices.push({...estimate,recipient:p.uid,priority:pureHome&&estimate.expectedValue>0?1:0});
  }
 }
 return choices.sort((a,b)=>b.priority-a.priority||(context.prioritizeKey?b.chance-a.chance:0)||Number(b.accepted)-Number(a.accepted)||b.expectedValue-a.expectedValue||b.chance-a.chance)[0]||{chance:0,accepted:false,reason:'no-recipient'};
}

