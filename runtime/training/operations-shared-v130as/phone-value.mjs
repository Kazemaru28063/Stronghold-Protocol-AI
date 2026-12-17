import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining} from './opportunities.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';

// Operations only prices the strategy's supplied outcomes. Faction-specific
// definitions of a useful phone result live in the private strategy teacher.
export function phoneTarget(o,c,item,targetIds,context={}){
 if(context.preferredHome){
  const receiver=assets(o).find(p=>p.kind==='chess'&&(p.items||[]).length<2&&pieceBonds(p,c).length===1&&pieceBonds(p,c)[0]===context.preferredHome);
  if(!receiver)return {accepted:false,chance:0,reason:'等待纯本家身份使用电话'};
  const available=Object.values(c.chess).some(r=>!r.isGolden&&!r.isHidden&&r.visible!==false&&r.tier<=o.own.shop.level&&r.bonds.includes(context.preferredHome)&&!o.public.bannedChess?.includes(r.baseId)&&remaining(o,r.baseId)!==0);
  return {accepted:available,chance:available?1:0,usefulChance:available?1:0,recipient:receiver.uid,expectedValue:1,expectedCost:context.price??2,reason:'高K叙拉古固定经济偏好：纯本家电话',outcomes:[]};
 }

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
 const records=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId));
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
  const bonds=pieceBonds(p,c),signature=[...bonds].sort().join('|');let estimate=cache.get(signature);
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
  choices.push({...estimate,recipient:p.uid});
 }
 return choices.sort((a,b)=>Number(b.accepted)-Number(a.accepted)||b.expectedValue-a.expectedValue||b.chance-a.chance)[0]||{chance:0,accepted:false,reason:'no-recipient'};
}

