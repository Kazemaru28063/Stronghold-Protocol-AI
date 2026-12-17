import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,itemFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining,recruitRecords,rewardTier} from './opportunities.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {authorizedLiquidity} from './economy.mjs';


export const randomRecruitNames=new Set(['紧急调度券','简易通讯机','寻呼模块','拟态物质']);
export function equipmentPolicy(_o,_c,d){
 // Random-item risk tolerance is supplied by strategy. The executor must not
 // silently recreate a route/K policy when a contract field is missing.
 if(!d.equipmentPolicy)throw Error('Missing strategy equipment risk policy');
 return d.equipmentPolicy;
}

// Only inventory and already revealed offers. No future shop or RNG state.
export function afterVisiblePurchases(o,c,d){return d.afterPurchases||{kind:'stay',targetTier:d.search.tier};}

export function recruitPool(o,c,item,recipient){
 const count=Math.max(1,Math.trunc(item.params?.count||1));
 if(item.name==='紧急调度券'){
  const rows=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&remaining(o,c.chess[s.id].baseId)!==0?[{id:c.chess[s.id].baseId,chessId:s.id,slot,weight:1,price:s.price,copies:remaining(o,c.chess[s.id].baseId)}]:[]);
  const ids=[...new Set(rows.map(r=>r.id))],available=ids.reduce((n,id)=>n+Math.min(rows.filter(r=>r.id===id).length,rows.find(r=>r.id===id).copies??0),0);
  return {kind:'shop',count:Math.min(count,available),rows,unknownStock:rows.some(r=>r.copies===null)};
 }
 const bonds=new Set(pieceBonds(recipient,c)),mimic=item.name==='拟态物质';
 const rows=recruitRecords(o,c,mimic?6:o.own.shop.level,item.name==='寻呼模块').filter(r=>r.bonds.some(b=>bonds.has(b)))
  .map(r=>({id:r.baseId,chessId:r.chessId,weight:mimic?1:remaining(o,r.baseId),price:r.price??3}));
 return {kind:item.name==='寻呼模块'?'choice':'pool',count:item.name==='寻呼模块'?1:count,rows:rows.filter(r=>r.weight>0),unknownStock:rows.some(r=>r.weight===null)};
}

function mergeForbidden(o,c,d,id,memory,policy){
 if(memory.bridge?.id===id&&o.own.shop.level<memory.bridge.buyTier)return true;
 if(d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level))return true;
 if(policy.allowOrdinaryMerge)return false;
 const targetTiers=[d.search.rewardTier||d.search.tier];
 return d.search.phase==='build-bridge'&&Math.max(0,...targetTiers)>rewardTier(c,o.own.shop.level);
}

// Exact for shop coupons (<= six visible operators). Pool grants use a
// conservative union bound for unsafe merges; zero means every draw is safe.
export function acquisitionRisk(o,c,d,item,recipient,memory={},policy=equipmentPolicy(o,c,d)){
 const pool=recruitPool(o,c,item,recipient),groups=normalGroups(o,c),hazards=[];
 const total=pool.rows.reduce((n,x)=>n+x.weight,0);
 for(const [id,ps]of groups){
  const n=c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3,need=n-ps.length;
  const mass=pool.rows.filter(r=>r.id===id).reduce((n,r)=>n+r.weight,0);
  // A paid-for phone no longer risks losing a future reward grade at the
  // hidden boss. The real hand and pool checks below still apply.
  if(Number(process.env.SP_REV560)>=4&&o.public.round>=(o.public.hiddenRound??15)&&
     ['寻呼模块','简易通讯机'].includes(item.name)&&memory.bridge?.id!==id)continue;
  if(mass<=0||need<1||need>pool.count||!mergeForbidden(o,c,d,id,memory,policy))continue;
  if(pool.kind==='shop'&&(pool.rows.find(r=>r.id===id)?.copies??0)<need)continue;
  let probability=0;
  if(need===1){let miss=1;for(let j=0;j<Math.min(pool.count,total);j++)miss*=Math.max(0,total-mass-j)/(total-j);probability=1-miss;}
  else if(need===2&&pool.count===2&&total>1)probability=mass/total*(mass-1)/(total-1);
  if(probability>0)hazards.push({id,need,probability,uids:ps.map(p=>p.uid)});
 }
 const free=o.own.hand.filter(p=>!p).length+(assets(o).some(p=>p.kind==='item'&&p.uid===item.uid)?1:0);
 return {...pool,hazards,unsafeChance:Math.min(1,hazards.reduce((n,h)=>n+h.probability,0)),safe:!!total&&!pool.unknownStock&&!hazards.length&&free>=Math.min(pool.count,total),room:free};
}

export function liquidReserve(o,c,d,excluded=[]){
 return authorizedLiquidity(o,c,d,{protectedUids:excluded}).capacity;
}

export function couponBranches(o,c,d,item,risk,retainIds,goal){
 d=goal?.lossLimit==null?d:{...d,fundingLimit:goal.lossLimit};
 const n=Math.min(risk.count,risk.rows.length),rows=[];
 function visit(picked,left,probability=1){
  // Native coupons retry exhausted slots. Two displayed copies with only one
  // public pool copy cannot both be granted or both be spent as cash.
  const available=left.filter(r=>picked.filter(x=>x.id===r.id).length<(r.copies??remaining(o,r.id)??0));
  if(picked.length<n&&available.length){for(const r of available)visit([...picked,r],left.filter(x=>x.slot!==r.slot),probability/available.length);return;}
  let q=o,cash=0,goalTaken=false;const retained=[],consumed=[];
  for(let i=0;i<picked.length;i++){
   const r=picked[i],f=chessFinance(r.chessId,c),p=projectVisibleGain(q,{uid:-885000-i,id:r.chessId,kind:'chess',items:[]},c);q=p.observation;
   consumed.push(...p.projection.consumedUids);
   if(goal?.t==='g.buy'&&r.slot===goal.slot)goalTaken=true;
   if(retainIds.has(r.id)||p.projection.autoMergePossible)retained.push(r.id);
   // Cash is settled below from survivors: a later draw may merge this card.
  }
  const gainedUids=new Set(picked.map((_,i)=>-885000-i));
  for(const p of assets(q).filter(p=>gainedUids.has(p.uid))){const f=chessFinance(p.id,c);if(!retainIds.has(c.chess[p.id]?.baseId)&&!c.chess[p.id]?.isGolden&&!f?.randomOnGain&&!f?.specialOnSell)cash+=f?.sale||0;}
  const searchProgress=goal?.t==='g.refresh'&&picked.some(r=>d.cardValues?.[r.id]?.retain);
  const due=goal?.purchases?.length?goal.purchases.filter(p=>!picked.some(r=>r.slot===p.slot)).reduce((n,p)=>n+p.price,0):goalTaken||searchProgress?0:goal?.required??0;
  rows.push({slots:picked.map(r=>r.slot),ids:picked.map(r=>r.id),probability,cash,retained,goalTaken,required:due,canFinish:liquidReserve(o,c,d,consumed)+cash>=due});
 }
 if(n)visit([],risk.rows);
 return rows;
}

// Phones can grant two copies of one identity. Enumerate only public outcomes;
// never count a kept or merged card as cash for the original expense.
export function phoneFundingSafe(o,c,d,risk,retainIds,goal){
 d=goal?.lossLimit==null?d:{...d,fundingLimit:goal.lossLimit};
 if(!goal||!risk.safe||risk.kind!=='pool')return false;
 const n=Math.min(risk.count,risk.rows.reduce((s,r)=>s+r.weight,0));
 function visit(q,picked,used,consumed){
  if(picked.length===n){
   const taken=goal.t==='g.buy'&&picked.some(id=>id===c.chess[goal.id]?.baseId)||goal.t==='g.refresh'&&picked.some(id=>d.cardValues?.[id]?.retain);
   const supplied={};for(const id of picked)supplied[id]=(supplied[id]||0)+1;
   const due=goal.purchases?.length?goal.purchases.reduce((sum,p)=>{const id=c.chess[p.id]?.baseId;if(supplied[id]>0){supplied[id]--;return sum;}return sum+p.price;},0):taken?0:goal.required;
   const gainedUids=new Set(picked.map((_,i)=>-884000-i));let cash=0;
   for(const p of assets(q).filter(p=>gainedUids.has(p.uid))){const f=chessFinance(p.id,c);if(!retainIds.has(c.chess[p.id]?.baseId)&&!c.chess[p.id]?.isGolden&&!f?.randomOnGain&&!f?.specialOnSell)cash+=f?.sale||0;}
   return liquidReserve(o,c,d,consumed)+cash>=due;
  }
  for(const r of risk.rows){
   if((used[r.id]||0)>=r.weight)continue;
   const gain=projectVisibleGain(q,{uid:-884000-picked.length,id:r.chessId,kind:'chess',items:[]},c);
   if(!visit(gain.observation,[...picked,r.id],{...used,[r.id]:(used[r.id]||0)+1},[...consumed,...gain.projection.consumedUids]))return false;
  }
  return true;
 }
 return n>0&&visit(o,[],{},[]);
}

