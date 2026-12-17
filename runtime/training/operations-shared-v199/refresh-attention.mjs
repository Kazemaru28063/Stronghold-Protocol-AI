import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';

// Strategy publishes a conservative interest set. Economics cannot invent it.
export function refreshAttention(o,c,ctx){
 const p=ctx.profile,d=ctx.demand;
 const names=new Set([...p.buyKeys,...p.repeatNames,...(p.targetNames||[])]);
 const ids=Object.values(c.chess).filter(r=>names.has(r.canonicalFullName)||ctx.inventoryPriority?.miracle&&(r.bonds?.includes('miraShip')||ctx.inventoryPriority.miracle.waiting&&r.bonds?.includes('visiShip'))||r.bonds?.some(b=>b===p.homeId||p.side.includes(b)||ctx.options?.sargonBranches204&&['preciShip','swiftShip','deputShip','steadShip'].includes(b))).map(r=>r.baseId);
 return {ids:[...new Set([...ids,...d.search.targetIds,...(d.search.fallbackTargetIds||[])])],
  enabled:o.own.shop.level>=3&&!d.repair&&!ctx.best.unmetNeeds.length,
  scope:'same-round irrelevant shop only; structural events and uncertain counters reinfer'};
}
const structure=o=>JSON.stringify([o.public.round,o.public.phase,o.public.stageId,o.public.bannedChess,o.own.shop.level,o.own.bonds,o.own.effects,o.own.nextEnemies,o.own.personalChoice,o.own.shop.rewardOffer,
 assets(o).map(p=>[p.uid,p.id,p.items]).sort((a,b)=>a[0]-b[0])]);
export function canReuseAfterRefresh(before,after,c,f){
 if(!f?.attention?.enabled||structure(before)!==structure(after)||f.repair||f.purchases.length||f.equipment?.actions?.length)return false;
 const interested=new Set(f.attention.ids);
 return after.own.shop.slots.every(s=>{
  if(!s||s.sold)return true;
  if(s.kind==='chess'){const r=c.chess[s.id],v=f.cardValues[r?.baseId];return !!r&&!!v&&!interested.has(r.baseId)&&!v.useValue&&!v.retain&&!v.production;}
  // Coupons, phones and combat equipment may change the plan: be conservative.
  return itemFinance(s.id,c)?.kind==='cash';
 });
}
export function rebaseEmptyShopFrame(f){
 const q=structuredClone(f);
 q.purchases=[];q.afterSlots=[];q.items=[];q.repair=undefined;q.economy.reserveCash=0;
 // An irrelevant shop removes item-specific requests, not the cash needed
 // after a planned upgrade. canReuseAfterRefresh already excludes repairs.
 q.equipment={assignments:[],actions:[],replacements:[],reservedSlots:[],surplus:[],reserveValues:{}};
 return q;
}
