// Public rule estimates only. This module does not instantiate an engine,
// inspect random state or generate unrevealed offers. Native actions settle.
import {assets} from './identity.mjs';
export const ECONOMY_VERSION='visible-finance-v1';
export function chessFinance(id,c){
 const r=c.chess[id];if(!r)return null;
 const out={id,name:r.name,sale:Math.max(0,r.sellPrice??c.config.economy.chessSell?.[r.tier]?.[r.isGolden?'golden':'normal']??1),freeOnGain:0,freeOnSell:0,nextOnSell:0,gainItems:[],specialOnSell:false,randomOnGain:false};
 for(const gid of r.garrisonIds||[]){const g=c.garrisons?.[gid];if(!g)continue;const n=Math.max(0,Math.trunc(g.bb?.count??1));
  if(g.effectType==='SERVER_GAIN_FREE_REFRESH_COUNT'){if(g.eventType==='SERVER_GAIN')out.freeOnGain+=n;if(g.eventType==='SERVER_CHESS_SOLD')out.freeOnSell+=n;}
  if(g.eventType==='SERVER_CHESS_SOLD'&&g.effectType==='SERVER_ONCE_GOLD')out.nextOnSell+=n;
  if(g.eventType==='SERVER_GAIN'&&g.effectType==='SERVER_GAIN_EQUIP'&&c.items[g.bbStr?.chess])for(let i=0;i<Math.min(10,n);i++)out.gainItems.push(g.bbStr.chess);
  if(g.eventType==='SERVER_CHESS_SOLD'&&g.effectType==='SERVER_SELL_CHESS_GAIN_SPECIAL_GOODS')out.specialOnSell=true;
  if(g.eventType==='SERVER_GAIN'&&['SERVER_POOL_CHAR','SERVER_POOL_EQUIP','SERVER_GAIN_RANDOM_EQUIP_CHESS_IN_POOL'].includes(g.effectType))out.randomOnGain=true;
 }
 return out;
}
export function itemFinance(id,c){
 const r=c.items[id];if(!r)return null;const keys=new Set((r.buffs||[]).map(b=>b.key)),p=r.params||{};
 if(keys.has('equip_destory_gain_random_coin'))return{kind:'cash',min:Math.max(0,p.min||0),max:Math.max(0,p.max||p.min||0),immediate:true};
 if(keys.has('use_equip_gain_coin_when_next_round_start'))return{kind:'next-income',count:Math.max(0,p.count||0)};
 if(keys.has('gain_coin_when_round_start'))return{kind:'permanent-income',count:Math.max(0,p.count||0)};
 return null;
}
export function baseQuoteUpper(slot,c){
 const r=c.chess[slot.id];if(!r)return slot.price;let p=r.price??c.config.economy.chessPrice?.[r.tier]?.[r.isGolden?'golden':'normal']??slot.price;
 for(const gid of r.garrisonIds||[]){const g=c.garrisons?.[gid];if(g?.effectType==='SERVER_CHESS_PRICE')p-=g.bb?.price||0;}
 return Math.max(slot.price,Math.max(0,p));
}
export function normalGroups(o,c){const out=new Map();for(const p of assets(o).filter(p=>p.kind==='chess'&&!c.chess[p.id]?.isGolden)){const id=c.chess[p.id]?.baseId;if(!id)continue;if(!out.has(id))out.set(id,[]);out.get(id).push(p);}return out;}
export function pairInventory(o,c,best){
 const selected=new Set(best.selectedUids),groups=[];
 const eligible=Object.values(c.chess).filter(x=>!x.isGolden&&x.visible!==false&&x.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(x.baseId)&&!o.own.diyBanned?.includes(x.baseId));
 const total=o.stockEstimate?.kind==='exact-public'?eligible.reduce((s,x)=>s+(o.stockEstimate.remainingById[x.baseId]||0),0):null;
 for(const [id,ps] of normalGroups(o,c)){if(ps.length!==2)continue;const r=c.chess[id],useful=ps.some(p=>selected.has(p.uid)),mergeN=c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3;
  const remaining=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById[id]:null;
  const odds=remaining!=null&&total>0&&r.tier<=o.own.shop.level?1-(1-remaining/total)**Math.max(1,o.own.shop.slots.filter(s=>s?.kind==='chess').length):null;
  const tierOneAccess=r.tier===1&&Object.values(c.chess).some(x=>x.name==='松果'&&!o.public.bannedChess?.includes(x.baseId));
  // Useful pairs are expensive to break; an obsolete low-tier pair at a high
  // shop level can be released together for a concrete improvement. A normal
  // and an elite never form a pair. Pinecone keeps tier-1 options distinct.
  const obsolete=!useful&&o.own.shop.level>=r.tier+3&&odds!==null&&odds<.08&&!tierOneAccess;
  const value=mergeN===3?(useful?7:obsolete?1.2:3.2)+(odds??.05)*3:0;
  groups.push({id,name:r.name,uids:ps.map(p=>p.uid),useful,obsolete,remaining,shopHitEstimate:odds,tierOneAccess,value});
 }
 return groups;
}
export function financialStock(o,c,best){
 const selected=new Set(best.selectedUids);let stored=0;
 for(const p of assets(o)){
  if(p.kind==='item'){const f=itemFinance(p.id,c);if(f?.kind==='cash')stored+=f.min;}
  // Only reserve bodies are disposable savings. Frontline/medic value belongs
  // to the roster; do not encourage selling them to manufacture bank balance.
  if(p.kind==='chess'&&!selected.has(p.uid)&&!best.reserveUids?.includes(p.uid))stored+=chessFinance(p.id,c)?.sale||0;
 }
 return{stored,free:o.own.shop.freeRefreshes||0,next:o._finance?.next||0,permanent:o._finance?.permanent||0,options:o._finance?.options||0};
}
