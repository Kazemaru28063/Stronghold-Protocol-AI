import {BEACON_TEAM_KEYS,isBeacon} from './beacon-v127.mjs';
import {assets} from '../operations-cover/identity.mjs';
const bandHome={band_emperor:'kazimierzShip',band_pepe:'sargonShip',band_pith:'egirShip',band_ermengard:'egirShip',band_chiave:'siracusaShip',band_duyaoy:'yanShip'};
export function teammateKeyClaims(o,c){
 const claims=new Map();
 for(const p of o.public.players||[]){if(p.playerId===o.own.playerId||p.alive===false)continue;
  const active=(p.bonds||[]).filter(b=>b.active&&!b.off).map(b=>b.id||b.bondId);
  const home=bandHome[p.bandId];if(home)active.push(home);
  for(const bond of new Set(active))for(const name of BEACON_TEAM_KEYS[bond]||[]){
   for(const r of Object.values(c.chess))if(!r.isGolden&&!r.isDiy&&r.canonicalFullName===name){const a=claims.get(r.baseId)||[];a.push({playerId:p.playerId,bond,source:home===bond?'public-band':'active-bond'});claims.set(r.baseId,a);}
  }
 }return claims;
}
export function hasUsableBeacon(o,c){return assets(o).some(p=>p.kind==='item'&&isBeacon(c.items[p.id]))||o.own.shop.slots.some(s=>s&&!s.sold&&isBeacon(c.items[s.id])&&s.price<=o.own.funds);}
// A strategic filter before purchase sequences are inferred. It does not call
// placement or manufacture a second strategy/operations feedback cycle.
export function applyTeamKeyPolicy(o,c,ctx,options){
 if(!options.teamKeyAvoidance)return;
 const d=ctx.demand,claims=teammateKeyClaims(o,c),beacon=hasUsableBeacon(o,c),home=ctx.profile.homeId,own=new Set([...(d.search.targetIds||[]),...(d.search.rewardTargetIds||[])]);
 const external={sargon:['莱恩哈特','华法琳','魔王','妮芙','引星棘刺','塞雷娅','真言'],yan:['溯光星源','缪尔赛思','塞雷娅','伊内丝'],aegir:['瑕光','伊内丝','白面鸮','能天使','新约能天使','克莱门莎'],siracusa:['铃兰','妮芙','引星棘刺','塞雷娅','琳琅诗怀雅','山'],kazimierz:['斯卡蒂','伊内丝','史尔特尔','缪尔赛思']};
 const required=r=>own.has(r.baseId)&&(external[options.route]||[]).includes(r.canonicalFullName)||(r.bonds||[]).includes(home)||d.cards.some(x=>x.id===r.baseId&&(x.purpose==='side-layer'&&(r.bonds||[]).some(b=>ctx.profile.side.includes(b))||x.purpose==='counter'&&x.urgency==='now'));
 const blocked=[...claims.keys()].filter(id=>!required(c.chess[id]));
 ctx.teamKey={blocked,claims:Object.fromEntries(claims),beacon};
 if(beacon)return; // Actual affordable Beacon only; no hypothetical future gift.
 const denied=new Set(blocked);
 d.cards=d.cards.filter(x=>!denied.has(x.id));
 for(const key of ['targetIds','rewardTargetIds','bridgeIds','growthIds'])d.search[key]=(d.search[key]||[]).filter(id=>!denied.has(id));
 d.search.investmentBlockedIds=[...new Set([...(d.search.investmentBlockedIds||[]),...blocked])];
 d.economy.holdBlockedIds=[...new Set([...(d.economy.holdBlockedIds||[]),...blocked])];
 const selected=new Set(ctx.best.selectedUids),releasable=assets(o).filter(p=>p.kind==='chess'&&denied.has(c.chess[p.id]?.baseId)&&!selected.has(p.uid)&&!p.items?.length).map(p=>p.uid);
 d.economy.releaseToTeamUids=[...new Set([...(d.economy.releaseToTeamUids||[]),...releasable])];
 d.economy.disposableUids=[...new Set([...d.economy.disposableUids,...releasable])];
 d.economy.protectedStructureUids=(d.economy.protectedStructureUids||[]).filter(uid=>!releasable.includes(uid));
}
export function rankTeamAwareRewards(ctx,ranked){
 if(!ctx.teamKey||ctx.teamKey.beacon)return ranked;
 const blocked=new Set(ctx.teamKey.blocked);
 // Mandatory rewards cannot be skipped. Prefer any useful unclaimed alternative;
 // if all are claimed, take the best and release unused inventory next inference.
 return ranked.map(x=>({...x,teamConflict:blocked.has(x.id),value:x.value-(blocked.has(x.id)?10000:0)})).sort((a,b)=>b.value-a.value||a.idx-b.idx);
}

// Plugin compatibility adapter for accepted route versions using older copies
// of the same one-way contract. No old baseline is silently switched to a new
// operator or strategy implementation.
export function filterTeamContract(o,c,d,route){
 const protectedByStrategy=new Set(d.protectedUids||[]);
 const home={kazimierz:'kazimierzShip',sargon:'sargonShip',yan:'yanShip',aegir:'egirShip',siracusa:'siracusaShip'}[route];
 const side={kazimierz:['raidShip','indomShip','steadShip','deputShip'],sargon:['preciShip','swiftShip','deputShip','steadShip'],yan:['arcaneShip'],aegir:['raidShip','deputShip'],siracusa:['investShip','swiftShip','deputShip']}[route]||['steadShip','deputShip'];
 const ctx={demand:d,profile:{homeId:home,side},best:{selectedUids:d.selectedUids||[]}};
 applyTeamKeyPolicy(o,c,ctx,{route,teamKeyAvoidance:true});d.teamKey=ctx.teamKey;
 if(!ctx.teamKey||ctx.teamKey.beacon)return d;
 const blocked=new Set(ctx.teamKey.blocked);
 const rejectedBudget=(d.purchaseSequence||[]).filter(p=>blocked.has(p.id)).reduce((n,p)=>n+(o.own.shop.slots[p.slot]?.price||0),0);
 d.economy.reserveCash=Math.max(0,(d.economy.reserveCash||0)-rejectedBudget);
 for(const id of blocked)if(d.cardValues?.[id])d.cardValues[id]={...d.cardValues[id],investment:false,useValue:0,production:false};
 d.purchaseSequence=d.purchaseSequence?.filter(p=>!blocked.has(p.id));
 if(d.reward?.ranked){d.reward.ranked=rankTeamAwareRewards(ctx,d.reward.ranked.map(x=>({...x,id:c.chess[x.id]?.baseId||x.id})));d.reward.idx=d.reward.ranked[0]?.idx??d.reward.idx;}
 // The strategy's predicted post-purchase frame already decided which owned
 // UIDs cannot fund another action. The compatibility adapter must not revoke
 // that decision just because the shopping request disappeared after buying.
 const release=(d.economy.releaseToTeamUids||[]).filter(uid=>!protectedByStrategy.has(uid));
 d.economy.releaseToTeamUids=release;
 for(const uid of release)if(d.saleValues&&!d.saleValues.some(x=>x.uid===uid)){const p=assets(o).find(p=>p.uid===uid);d.saleValues.unshift({uid,id:p.id,baseId:c.chess[p.id].baseId,loss:0,order:-1,economicBody:true,reason:'unused-teammate-key'});}
 return d;
}
export function enforceTeamDecision(o,c,d,last){
 if(o.public.phase!=='PREP'||o.own.ready)return last;
 if(d.teamKey?.beacon)return last;
 const blocked=new Set(d.teamKey?.blocked||[]),all=assets(o),p=all.find(p=>p.kind==='chess'&&d.economy.releaseToTeamUids?.includes(p.uid)&&!d.protectedUids?.includes(p.uid)&&!d.selectedUids?.includes(p.uid)&&!p.items.length);
 if(p&&all.filter(p=>p.kind==='chess').length>1&&!o.own.shop.rewardOffer&&!o.own.personalChoice&&!last.state?.trade)return {...last,action:{t:'g.sell',uid:p.uid},reason:'返还未使用的队友关键牌',economic:undefined};
 if(last.action?.t==='g.buy'&&blocked.has(c.chess[o.own.shop.slots[last.action.slot]?.id]?.baseId))return {...last,action:null,reason:'拒绝把队友关键牌用于闲置存钱或对子',economic:undefined};
 return last;
}

// K0 keeps its original cover actor. Hide only optional foreign-key purchases
// from that legacy shop scan; mandatory rewards retain their original indices.
export function legacyTeamObservation(o,c){
 if(hasUsableBeacon(o,c))return o;
 const claims=teammateKeyClaims(o,c),blocked=x=>x&&claims.has(c.chess[x.id]?.baseId);
 const q=structuredClone(o);q.own.shop.slots=q.own.shop.slots.map(x=>blocked(x)?{...x,sold:true}:x);
 const offer=q.own.shop.rewardOffer;
 if(offer?.slots.some(x=>x&&!x.sold&&!blocked(x)))offer.slots=offer.slots.map(x=>blocked(x)?{...x,sold:true}:x);
 return q;
}
export function legacyTeamDecision(o,c,last){
 if(o.public.phase!=='PREP'||o.own.ready)return last;
 if(hasUsableBeacon(o,c))return last;
 const claims=teammateKeyClaims(o,c),selected=new Set(last.assessment?.selectedUids||[]);
 const release=assets(o).filter(p=>p.kind==='chess'&&claims.has(c.chess[p.id]?.baseId)&&!selected.has(p.uid)&&!p.items.length);
 if(last.assessment&&release.length&&!last.plan&&!last.continuing&&!o.own.shop.rewardOffer&&!o.own.personalChoice&&assets(o).filter(p=>p.kind==='chess').length>1)return {...last,action:{t:'g.sell',uid:release[0].uid},reason:'返还旧版兜底未使用的队友关键牌'};
 return last;
}
