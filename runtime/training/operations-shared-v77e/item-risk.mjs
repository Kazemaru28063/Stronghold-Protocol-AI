import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,itemFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining,rewardTier} from './opportunities.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {routeProfile} from './route-profile.mjs';

export const randomRecruitNames=new Set(['紧急调度券','简易通讯机','寻呼模块','拟态物质']);
export function equipmentPolicy(o,c,d,profile={},options={}){
 const K=options.tempoK??d.explanation?.K??0,round=o.public.round;
 const lowStay=K===0||K<.5&&o.own.shop.level<=2&&!d.search.priorityAccess;
 const deadline=Math.min((o.public.bossRound||14)-1,Math.ceil(6+6*K));
 return {K,round,deadline,stayAtLowTier:lowStay,allowOrdinaryMerge:lowStay,
  reserveDiscount:Math.max(.55,.9-.08*K-.025*Math.max(0,round-10)),
  bankRandomRecruit:lowStay||K>=.5&&d.search.phase!=='seek-key',
  minimumUsefulChance:lowStay?.55:.75,protectedRepeatNames:profile.repeatNames||[],
  rationale:lowStay?'长期低本允许正常碰，随机招募可兼作折价储备':'保护启动器与跨本奖励；随机装备必须服从当前目标'};
}

// Only inventory and already revealed offers. No future shop or RNG state.
export function afterVisiblePurchases(o,c,d,ctx,memory={}){
 let q=o;const bought=[];
 for(const s of o.own.shop.slots){
  if(!s||s.sold||s.kind!=='chess')continue;
  const id=c.chess[s.id]?.baseId,r=d.cards.find(x=>x.id===id);
  if(!r||r.acquire==='pair'||r.purpose==='bridge-reserve')continue;
  const n=(normalGroups(q,c).get(id)||[]).length,limit=c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3;
  if(n+1>=limit)continue; // Do not assume a deferred merge has already happened.
  q=projectVisibleGain(q,{uid:-887000-bought.length,id:s.id,kind:'chess',items:[]},c).observation;bought.push(id);
 }
 const p=ctx.options?routeProfile(q,c,ctx.options,memory):ctx.profile;
 return {kind:p?.bridgeMode&&p.targetTier>o.own.shop.level?'bridge':p?.targetTier>o.own.shop.level?'access':'stay',targetTier:p?.targetTier??d.search.tier,targetIds:p?.targets?.map(x=>x.baseId)||d.search.targetIds,bought};
}

export function recruitPool(o,c,item,recipient){
 const count=Math.max(1,Math.trunc(item.params?.count||1));
 if(item.name==='紧急调度券'){
  const rows=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&remaining(o,c.chess[s.id].baseId)!==0?[{id:c.chess[s.id].baseId,chessId:s.id,slot,weight:1,price:s.price,copies:remaining(o,c.chess[s.id].baseId)}]:[]);
  const ids=[...new Set(rows.map(r=>r.id))],available=ids.reduce((n,id)=>n+Math.min(rows.filter(r=>r.id===id).length,rows.find(r=>r.id===id).copies??0),0);
  return {kind:'shop',count:Math.min(count,available),rows,unknownStock:rows.some(r=>r.copies===null)};
 }
 const bonds=new Set(pieceBonds(recipient,c)),mimic=item.name==='拟态物质';
 const rows=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=(mimic?6:o.own.shop.level)&&r.bonds.some(b=>bonds.has(b))&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId))
  .map(r=>({id:r.baseId,chessId:r.chessId,weight:mimic?1:remaining(o,r.baseId),price:r.price??3}));
 return {kind:item.name==='寻呼模块'?'choice':'pool',count:item.name==='寻呼模块'?1:count,rows:rows.filter(r=>r.weight>0),unknownStock:rows.some(r=>r.weight===null)};
}

function mergeForbidden(o,c,d,id,memory,policy){
 if(memory.bridge?.id===id&&o.own.shop.level<memory.bridge.buyTier)return true;
 if(d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level))return true;
 if(policy.allowOrdinaryMerge)return false;
 const targetTiers=(d.search.rewardTargetIds||d.search.targetIds).map(x=>c.chess[x]?.tier||0);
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
 const people=assets(o).filter(p=>p.kind==='chess'),allowed=new Set([...(d.economy.disposableUids||[]),...(d.economy.coreSaleUids||[])]),protectedUids=new Set([...excluded,...(d.economy.protectedStructureUids||[])]);
 for(const ps of normalGroups(o,c).values())if(ps.length>=2)ps.filter(p=>!d.economy.releasePairUids?.includes(p.uid)).forEach(p=>protectedUids.add(p.uid));
 let total=o.own.funds;
 for(const p of assets(o)){
  if(p.kind==='item'&&people.some(x=>x.items.length<2))total+=itemFinance(p.id,c)?.kind==='cash'?itemFinance(p.id,c).min:0;
  if(p.kind==='chess'&&allowed.has(p.uid)&&!protectedUids.has(p.uid)&&!p.items?.length)total+=chessFinance(p.id,c)?.sale||0;
 }
 return total;
}

export function couponBranches(o,c,d,item,risk,retainIds,goal){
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
  const searchProgress=goal?.t==='g.refresh'&&picked.some(r=>goal.targetIds?.includes(r.id));
  const due=goal?.purchases?.length?goal.purchases.filter(p=>!picked.some(r=>r.slot===p.slot)).reduce((n,p)=>n+p.price,0):goalTaken||searchProgress?0:goal?.required??0;
  rows.push({slots:picked.map(r=>r.slot),ids:picked.map(r=>r.id),probability,cash,retained,goalTaken,required:due,canFinish:liquidReserve(o,c,d,consumed)+cash>=due});
 }
 if(n)visit([],risk.rows);
 return rows;
}

// Phones can grant two copies of one identity. Enumerate only public outcomes;
// never count a kept or merged card as cash for the original expense.
export function phoneFundingSafe(o,c,d,risk,retainIds,goal){
 if(!goal||!risk.safe||risk.kind!=='pool')return false;
 const n=Math.min(risk.count,risk.rows.reduce((s,r)=>s+r.weight,0));
 function visit(q,picked,used,consumed){
  if(picked.length===n){
   const taken=goal.t==='g.buy'&&picked.some(id=>id===c.chess[goal.id]?.baseId)||goal.t==='g.refresh'&&picked.some(id=>goal.targetIds?.includes(id));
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
