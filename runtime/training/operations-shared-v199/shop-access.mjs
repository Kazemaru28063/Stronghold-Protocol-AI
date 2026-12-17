// Only the target card tier crosses the shop-level boundary.
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {assets} from '../operations-cover/identity.mjs';

export function chiaveBridgeSlot(o,c){
 const groups=normalGroups(o,c),owned=assets(o).filter(p=>p.kind==='chess');
 return (o.own.shop.slots??[]).findIndex(s=>{
  const r=s&&!s.sold&&s.kind==='chess'&&c.chess[s.id];
  if(!r||r.isGolden)return false;
  if(['琳琅诗怀雅','忍冬','铃兰'].includes(r.canonicalFullName)&&owned.some(p=>c.chess[p.id]?.baseId===r.baseId&&c.chess[p.id].isGolden))return false;
  const limit=c.config.economy.mergeCountOverrides?.[r.baseId]??c.config.economy.mergeCount??3;
  return (groups.get(r.baseId)?.length??0)>=limit-1;
 });
}
export function routeStage(stageId, route) {
 if (!route || stageId?.startsWith(route + ':')) return stageId;
 return route + ':unspecified';
}

export function shopAccess(level, tier, stageId, bandId, refreshControl) {
 if(level>=4&&tier===5&&bandId==='band_chiave'&&stageId==='siracusa:chiave-five-family')return {cap:5,preparesMerge:false,canAdvance:level<5};
 if(tier===5&&stageId?.startsWith('aegir:jessica-'))return {cap:5,preparesMerge:false,canAdvance:level<5};
 if(tier===5&&bandId==='band_duyaoy'&&level>=4)return {cap:5,preparesMerge:false,canAdvance:level<5};
 const cap = tier >= 5 ? tier - 1 : tier;
 const preparesMerge = tier >= 5 && level === cap - 1;
 // At four, a six-tier goal is served by rolling at five and merging for six.
 // If the contract disallows rolling at four, waiting for an unseen third
 // copy strands cash. A visible third still goes through the merge planner.
 const skipClosedShop=level===4&&tier===6&&refreshControl===-1;
 return {cap, preparesMerge, canAdvance: level < cap && (!preparesMerge||skipClosedShop),skipClosedShop};
}

export function deferShopMerge(level,tier,urgency,causesMerge,{reserveNextReward=false}={}) {
 return causesMerge && (reserveNextReward||urgency!=='now') && tier>=5 && level<tier-1;
}

export function materializeShopAccess(o, d, tier, finalTier = tier) {
 const level = o.own.shop.level;
 const {cap, preparesMerge, canAdvance,skipClosedShop} = shopAccess(level,tier,d.stageId,o.own.bandId,d.refreshControl);
 const final = shopAccess(level,finalTier,d.stageId,o.own.bandId,d.refreshControl);
 const {bridgeIds = [], investmentBlockedIds = [], growthIds = []} = d.search;
 d.search = {...(process.env.STRONGHOLD_OPS552==='1'?{allowDeferredBridgePurchase:d.search.allowDeferredBridgePurchase===true}:{}),tier, phase:preparesMerge ? 'build-bridge' : level < tier ? 'seek-key' : 'refine', bridgeIds, investmentBlockedIds, growthIds,
  maxLevel: cap, rewardTier: tier, allowUpgrade: canAdvance,
  currentAccess: level >= tier, pairSearch: tier >= 5 && cap < tier && (preparesMerge || level === cap),
  specialRefresh: d.refreshControl === -1 ? 'save' : 'none',
  forbiddenMergeShopTiers: tier >= 5 && cap < tier ? Array.from({length: cap - 1}, (_, i) => i + 1) : [],
  minUsefulPurchasePrice: Math.min(...d.cards.map(v => o.own.shop.slots[v.slot]?.price ?? Infinity), tier === 1 ? 2 : 3),
  purchaseReserve: d.repair?.reserve || 0};
 d.afterPurchases = {kind: final.canAdvance ? 'access' : final.preparesMerge ? 'bridge' : 'stay', targetTier: finalTier};
 if(skipClosedShop)d.search.priorityAccess={reason:'当前本不允许刷新，进入五本找牌及碰六'};
 if(d.stageId==='yan:duyaoye-growth'&&level===4&&tier===5&&o.own.funds<o.own.shop.upgradePrice)
  d.search.pairSearch=true;
 if(d.stageId==='sargon:precision-swift'&&level===3){
  // A usable tier-four prize is available now, even when the next access goal is tier six.
  d.search.rewardTier=4;d.search.mergeAtCurrentTier=true;d.search.pairSearch=true;
 }
 if(d.stageId?.startsWith('siracusa:chiave-')){
  d.search.forbiddenMergeShopTiers=[1,3,5,6];
  d.search.rewardTier=level<=2?3:5;
  d.search.mergeAtCurrentTier=level===2;
  d.search.pairSearch=level===2||level===4||level===3&&d.stageId.startsWith('siracusa:chiave-three-');
  if(level===5&&process.env.STRONGHOLD_OPERATIONS546==='1'){
   d.search.forbiddenMergeShopTiers=[1,3,6];
   d.search.rewardTier=6;
   d.search.mergeAtCurrentTier=true;
   d.search.pairSearch=true;
  }
  if(level===3&&tier===5){
   d.search.pairSearch=true;
   // Three is the approach to the five-tier reward. At the due round, advance even without a completed pair.
   if(o.public.round>=8){d.search.allowUpgrade=true;d.search.priorityAccess={reason:'叙拉古到期，保留第三张并进入四本'};}
  }
 }
 d.economy.reservePolicy = {enabled:true, preferOpeningCoin:!!(d.economy.openingCoin || d.economy.reservePolicy?.preferOpeningCoin),
  deadline:d.equipmentPolicy?.deadline, accessPending:d.search.allowUpgrade, bridgeReady:preparesMerge, retainEconomicPairs:true};
}
