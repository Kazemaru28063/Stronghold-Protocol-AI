import {assets} from '../operations-cover/identity.mjs';
import {chessFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from './membership.mjs';

export const isBeacon=r=>!!r&&/^chess_item_5_04_e_[ab]$/.test(r.id);
// These items are actions, never passive storage. In particular a recruitment
// item may destroy its carrier, consume a reserve, or change the roster later.
export const isStrategicConsumable=r=>!!r&&(String(r.kind||'').startsWith('consume')||r.category==='RECRUIT'||/destroy|transform|recruit/.test(String(r.kind||'')));
export const strategicReserveValue=(r,fallback=0)=>isStrategicConsumable(r)?Math.max(40,fallback):fallback;

// Explicit teaching priors, used ONLY when the possible receiver already has
// this covenant active. No inference of a teammate's hidden strategy or hand.
export const BEACON_TEAM_KEYS={
 yanShip:['夕','小满','溯光星源','琳琅诗怀雅','录武官','余'],
 sargonShip:['莎草','至简','缇缇','佩佩','异客'],
 egirShip:['乌尔比安','歌蕾蒂娅','浊心斯卡蒂','归溟幽灵鲨'],
 siracusaShip:['拉普兰德','忍冬','阿罗玛','伺夜','荒芜拉普兰德'],
 kazimierzShip:['瑕光','砾','远牙','玛恩纳','耀骑士临光'],
 victoriaShip:['薄绿','号角','烛煌','维娜·维多利亚'],
 kjeragShip:['灵知','初雪','凛御银灰'],
 lateranoShip:['莫斯提马','空弦','圣约送葬人','新约能天使'],
 preciShip:['缇缇','莱恩哈特','蕾缪安'],swiftShip:['妮芙','引星棘刺','莱恩哈特','忍冬'],
 skillfulShip:['空弦','断崖','溯光星源'],raidShip:['瑕光','伊内丝'],
 indomShip:['砾','隐德来希','归溟幽灵鲨'],steadShip:['塞雷娅'],deputShip:['白面鸮'],arcaneShip:['夕','溯光星源'],
};
const base=(id,c)=>c.chess[id]?.baseId||id;
const diy=r=>!!(r?.isDiy||r?.diyFor||r?.chessType==='DIY'||/_diy\d+_/.test(r?.chessId||''));
const names=o=>assets(o).filter(p=>p.kind==='chess');
export function beaconOwnNeeds(c,ctx){
 const d=ctx.demand,ids=new Set([...(d.search?.targetIds||[]),...(d.search?.rewardTargetIds||[])]);
 for(const x of d.cards||[])if(x.acquire!=='pair'&&!['bridge-reserve','transition','home-member'].includes(x.purpose))ids.add(x.id);
 return new Set([...ids].map(id=>base(id,c)));
}
export function beaconRecipients(o,c,p){
 const bonds=pieceBonds(p,c),mates=(o.public.players||[]).filter(x=>x.playerId!==o.own.playerId&&x.alive!==false).map(x=>{
  const score=bonds.reduce((n,b)=>n+(x.bonds||[]).filter(y=>(y.bondId||y.id)===b).reduce((a,y)=>a+(y.count||0),0),0);
  return{playerId:x.playerId,score,active:(x.bonds||[]).filter(b=>b.active&&!b.off).map(b=>b.bondId||b.id)};
 });
 const top=Math.max(-1,...mates.map(x=>x.score));return mates.filter(x=>x.score===top).map(x=>({...x,probability:1/mates.filter(y=>y.score===top).length}));
}
export function beaconGiftValue(o,c,p){
 const r=c.chess[p.id];if(!r||diy(r))return{value:0,recipients:[]};
 const recipients=beaconRecipients(o,c,p).map(m=>({...m,keyBonds:m.active.filter(b=>BEACON_TEAM_KEYS[b]?.includes(r.canonicalFullName))}));
 // Useful cards, not arbitrary members, receive gift value. Cold small
 // covenants and coincidental one-person identities give no bonus.
 return{value:recipients.reduce((n,m)=>n+m.probability*(m.keyBonds.length?6:0),0),recipients};
}
export function beaconPoolEstimate(o,c,tier,wanted,donor=null){
 if(o.stockEstimate?.kind!=='exact-public')return{known:false,chance:0,rows:[],reason:'public-pool-required'};
 const rows=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&r.tier===tier&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)).flatMap(r=>{
  const returned=donor&&base(donor.id,c)===r.baseId?(c.chess[donor.id]?.isGolden?(c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3):1):0;
  const mass=(o.stockEstimate.remainingById[r.baseId]||0)+returned;
  return mass>0?[{id:r.baseId,mass,needed:wanted.has(r.baseId)}]:[];
 });
 const total=rows.reduce((n,r)=>n+r.mass,0);let chance=0;
 // Native chooses two distinct identities, copy-weighted. The first draw
 // does not consume stock but excludes that identity from the second draw.
 for(const a of rows){const rest=total-a.mass,second=rest>0?rows.filter(b=>b.id!==a.id&&b.needed).reduce((n,b)=>n+b.mass/rest,0):0;chance+=a.mass/total*(a.needed?1:second);}
 return{known:true,chance,rows,total,requestedTier:tier,lowerTierFallback:rows.length<2};
}
function candidates(o,c,ctx,options,sales,memory){
 const wanted=beaconOwnNeeds(c,ctx),all=names(o),selected=new Set(ctx.best.selectedUids),heldBridge=new Set(memory?.bridge?.heldUids||[]);
 const maxWantedTier=Math.max(0,...[...wanted].map(id=>c.chess[id]?.tier||0));
 return sales.flatMap(s=>{
  const p=all.find(x=>x.uid===s.uid),r=c.chess[p?.id];
  if(!p||!r||p.uid<0||diy(r)||selected.has(p.uid)||heldBridge.has(p.uid)||p.items.length>=2||wanted.has(r.baseId)||s.loss>.75)return[];
  const pool=beaconPoolEstimate(o,c,r.tier,wanted,p),gift=beaconGiftValue(o,c,p),higherPending=maxWantedTier>r.tier;
  if(!pool.known||higherPending&&pool.chance===0)return[];
  const sell=chessFinance(p.id,c)?.sale||1;
  const own=pool.chance*12;
  const team=pool.chance>0||maxWantedTier<=r.tier?gift.value*.6:0;
  const value=own+team-s.loss-sell*.5;
  return[{targetUid:p.uid,id:p.id,tier:r.tier,loss:s.loss,saleOpportunity:sell,pool,gift,own,value,higherPending}];
 }).sort((a,b)=>b.own-a.own||b.value-a.value||a.loss-b.loss||b.tier-a.tier||a.targetUid-b.targetUid);
}

// Pure strategy head. Operations receives only a selected carrier, explicit
// purchase request and reserve value; it never calls this after each coin.
export function compileBeaconPlan(o,c,ctx,options,{sales=[],memory={}}={}){
 const all=assets(o),held=all.filter(p=>p.kind==='item'&&isBeacon(c.items[p.id])),offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='item'&&isBeacon(c.items[s.id])?[{...s,slot}]:[]);
 const out={assignments:[],purchases:[],protectUids:[],reserveValues:Object.fromEntries([...held,...offers].map(x=>[x.id,40])),diagnostics:{reason:'no-beacon'}};
 if(!held.length&&!offers.length)return out;
 if(o.own.shop.rewardOffer){out.diagnostics.reason='choose-existing-reward-first';return out;}
 const wanted=beaconOwnNeeds(c,ctx),visibleKey=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&wanted.has(base(s.id,c)));
 const rows=candidates(o,c,ctx,options,sales,memory);out.diagnostics={reason:'hold-for-suitable-carrier',candidates:rows};
 if(visibleKey||ctx.demand.cards?.some(x=>x.urgency==='now')){out.diagnostics.reason='direct-key-or-current-safety-first';return out;}
 const best=rows.find(x=>x.value>.8&&(x.pool.chance>0||x.gift.value>=3));if(!best)return out;
 const put=(item,paid)=>out.assignments.push({itemId:item.id,itemUid:paid?null:item.uid,targetUid:best.targetUid,value:55+best.value,beacon:true,
  beaconPlan:{...best,paid},reason:`信标：牺牲策略允许退出的${c.chess[best.id].canonicalFullName}，换${best.tier}本二选一；保留原生自动赠送规则`});
 if(held.length){out.protectUids.push(best.targetUid);put(held[0],false);out.diagnostics.reason='use-owned-for-key-or-active-team-key';return out;}
 const offer=offers.find(x=>best.value-x.price*.7>.8);if(!offer){out.diagnostics.reason='price-exceeds-reroll-option';return out;}
 // This bound is only purchase consent. Actual funding, exact affordability,
 // and freeze-across-rounds remain the existing shared operator's decisions.
 out.purchases.push({id:offer.id,purpose:'beacon-key-access',priority:66,retain:true,recipient:best.targetUid,strategicValue:Math.max(1,best.value-offer.price*.7),strategicUrgency:5,
  reason:`信标换${best.tier}本：核心二选一机会或已开盟约队友key；无合适载体则保留，不预支未来资金`,beaconPlan:best});
 out.protectUids.push(best.targetUid);put(offer,true);out.diagnostics.reason='purchase-or-fund-or-freeze';return out;
}

// Reward choices can consider one Beacon continuation. The item must really
// exist in hand or in the current shop; a wished-for item has zero option value.
export function rankBeaconReward(o,c,ctx,ranked){
 const wanted=beaconOwnNeeds(c,ctx);
 if(ranked.some(x=>wanted.has(base(x.id,c))||(x.rosterGain||0)>.5))return ranked;
 const all=assets(o),held=all.some(p=>p.kind==='item'&&isBeacon(c.items[p.id])),offer=o.own.shop.slots.find(s=>s&&!s.sold&&s.kind==='item'&&isBeacon(c.items[s.id]));
 if(!held&&!offer)return ranked;
 return ranked.map(x=>{
  const r=c.chess[x.id];if(!r||diy(r))return x;
  const gift=beaconGiftValue(o,c,{id:x.id,items:[]});if(gift.value<3)return x;
  const pool=beaconPoolEstimate(o,c,r.tier,wanted),higher=Math.max(0,...[...wanted].map(id=>c.chess[id]?.tier||0))>r.tier;
  if(!pool.known||higher&&pool.chance===0)return x;
  const continuation=gift.value*.6+pool.chance*12-(held?0:offer.price*.7)-.5;
  if(continuation<=.8)return x;
  return{...x,value:x.value+continuation,beaconContinuation:{source:held?'held':'visible-shop',itemId:held?all.find(p=>p.kind==='item'&&isBeacon(c.items[p.id])).id:offer.id,requiresPurchase:!held,mayFreeze:!held&&o.own.funds<offer.price,recipients:gift.recipients,value:continuation}};
 }).sort((a,b)=>b.value-a.value||a.idx-b.idx);
}
