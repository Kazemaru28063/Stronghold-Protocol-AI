// A route declares purposes and urgency; it never emits shop actions here.
export const DEMAND_VERSION = 'stronghold.operations.demand/1';
const purposes = new Set(['opening-asset','key','home-member','side-layer','side-member','counter','field-upgrade','transition','bridge-reserve']);
export function validateDemand(d, c) {
  if (d?.version !== DEMAND_VERSION || !d.stageId) throw Error('Demand requires a version and stable stageId');
  const s = d.search;
  if (!s || !['seek-key','build-bridge','refine','done'].includes(s.phase)) throw Error('Unknown search phase');
  if (!Number.isInteger(s.tier) || s.tier < 1 || s.tier > 6) throw Error('Invalid target tier');
  if (!Array.isArray(s.targetIds) || s.targetIds.some(id => !c.chess[id] || c.chess[id].isGolden)) throw Error('Unknown ordinary key');
  if (s.fallbackTargetIds && (!Array.isArray(s.fallbackTargetIds) || s.fallbackTargetIds.some(id=>!c.chess[id]||c.chess[id].isGolden))) throw Error('Unknown fallback key');
  if (s.phase !== 'done' && !s.targetIds.length) throw Error('Active search needs explicit keys');
  if (!['use','save','none'].includes(s.specialRefresh ?? 'none')) throw Error('Unknown special-refresh disposition');
  for (const r of d.cards || []) {
    if (!c.chess[r.id] || !purposes.has(r.purpose) || !['use','repeat','pair'].includes(r.acquire)) throw Error('Invalid card purpose');
    if (r.funding && !['ordinary','commitment'].includes(r.funding)) throw Error('Invalid purchase funding permission');
    if (r.funding==='commitment' && r.acquire==='pair') throw Error('A speculative pair cannot consume commitment reserves');
    if (r.urgency && !['now','normal','after-search'].includes(r.urgency)) throw Error('Invalid urgency');
  }
  for(const r of d.items||[])if(!c.items[r.id]||!r.purpose)throw Error('Invalid route item request');
  if (d.repair?.delayable && (!(d.repair.reserve > 0) || !d.repair.acceptsReplacement)) throw Error('Deferred repair needs a purchase reserve and explicit substitutability');
  return d;
}

export function cardDemand(d, c, id) {
  const base = c.chess[id]?.baseId || id;
  return (d.cards || []).find(r => (c.chess[r.id]?.baseId || r.id) === base) || null;
}

export function wantsCard(d, c, id) {
  const r = cardDemand(d, c, id);
  // Merely owning / deploying a piece never creates a new purchase request.
  if (!r) return false;
  if (r.acquire === 'pair' && d.search.phase === 'seek-key') return false;
  return true;
}
