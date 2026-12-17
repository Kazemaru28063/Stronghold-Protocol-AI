import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {cardDemand} from './demand.mjs';
import {mayInvestForTriple} from './purchase-admission.mjs';

export function remaining(o, id) {
  if (o.stockEstimate?.kind !== 'exact-public') return null;
  const n = o.stockEstimate.remainingById[id];
  return Number.isFinite(n) ? Math.max(0, n) : null;
}
export function keyTargetsAt(o, c, d, tier) {
  return (d.search.rewardTargetIds||d.search.targetIds).filter(id => c.chess[id]?.tier === tier && remaining(o, id) !== 0);
}
export function rewardTier(c, shopTier) {
  return Math.min(c.config.economy.rewardOffer?.maxTier || 6, shopTier + (c.config.economy.rewardOffer?.tierOffset ?? 1));
}
export function visibleTriples(o, c, d) {
  const groups = normalGroups(o, c), offers = new Map(), out = [];
  for (const [slot, s] of o.own.shop.slots.entries()) {
    const r = c.chess[s?.id];
    if (!s || s.sold || s.kind !== 'chess' || !r || r.isGolden || !Number.isFinite(s.price)) continue;
    const id = r.baseId;
    if (!offers.has(id)) offers.set(id, []);
    offers.get(id).push({slot, id:s.id, price:s.price});
  }
  for (const [id, slots] of offers) {
    const held = groups.get(id) || [], request = cardDemand(d, c, id);
    if(!mayInvestForTriple(d,id))continue;
    const need = (c.config.economy.mergeCountOverrides?.[id] || c.config.economy.mergeCount || 3) - held.length;
    if (need < 1 || need > slots.length || remaining(o,id) !== null && remaining(o,id) < need) continue;
    // Do not start a purchase of three unrelated fresh cards solely for a prize.
    if (!held.length && !request) continue;
    const picks = [...slots].sort((a,b) => a.price-b.price || a.slot-b.slot).slice(0, need);
    const current = rewardTier(c,o.own.shop.level), next = rewardTier(c,o.own.shop.level+1);
    const nowKeys = d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level)?[]:keyTargetsAt(o,c,d,current), laterKeys = next > current ? keyTargetsAt(o,c,d,next) : [];
    if (!nowKeys.length && !laterKeys.length) continue;
    const bridge = !nowKeys.length && laterKeys.length > 0;
    // A needed combat copy must not be held back merely to raise its prize tier.
    if (bridge && !d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level) && (request?.urgency === 'now' || request?.allowDeferredMerge === false)) continue;
    out.push({id, heldUids:held.map(p=>p.uid), need, picks,
      cost:picks.reduce((n,p)=>n+p.price,0), buyTier:o.own.shop.level+(bridge?1:0),
      rewardTier:bridge?next:current, targetIds:bridge?laterKeys:nowKeys, bridge,
      evidence:'Visible missing copies only; a reward may contain a key, never guaranteed'});
  }
  return out.sort((a,b)=>a.cost-b.cost || a.need-b.need || a.id.localeCompare(b.id));
}
