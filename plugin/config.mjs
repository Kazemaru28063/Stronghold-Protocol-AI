import {soloRoutes} from '../training/operations-alliance/solo-route620.mjs';

// Room requests identify a branch. During play route identifies its alliance.
export const ROUTES=Object.freeze(Object.fromEntries(
  Object.entries(soloRoutes).map(([branch,[name,route,band]])=>[branch,{name,branch,route,band}])
));
export function validConfig(c){
  if(!c || typeof c.route!=='string')return false;
  if(c.route==='auto'||Object.hasOwn(ROUTES,c.route))return true;
  if(c.cover===true)return c.route==='mixed' && typeof c.branch==='string';
  const selected=ROUTES[c.branch];
  return !!selected && c.route===selected.route && c.bandId===selected.band;
}

export function budgetFor(deadline,now,requested){return deadline>0?Math.max(0,Math.min(requested,deadline-now-6000)):requested;}
export const ECONOMY_ACTIONS=new Set(['g.buy','g.refresh','g.freeze','g.levelUp','g.sell','g.equip','g.art','g.destroy','g.reward','g.choice','g.move']);
export const MUTATIONS=new Set([...ECONOMY_ACTIONS,'g.ready','g.autoplay','g.leave']);
export function automaticPlacementBudget(remainingMs=Infinity){return Math.max(0,Math.min(20000,remainingMs*2/3,remainingMs-5000));}
export function effectiveTeamRoute(config,actor){return actor?.effectiveRoute||(config?.cover?'mixed':config?.route);}
