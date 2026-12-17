import {drawDisabledBonds,SharedPool} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/pool.js';
import {createRng} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/rng.js';
export function poolForBans(gd,disabled){
 const off=new Set([...disabled,...gd.modeInactiveBonds]),banned=gd.visibleChess.filter(id=>{const bs=gd.chess(id).bonds||[];return bs.length&&bs.every(b=>off.has(b));});
 return {banned,pool:new SharedPool(gd,{banned})};
}
// Fixture generation only: the placement API never changes a supplied ban set.
export function findNativeBans(gd,{keep=[],owned=[],seed=72301,maxTrials=20000}={}){
 for(let trial=0;trial<maxTrials;trial++){
  const drawSeed=seed+trial*131,ban=drawDisabledBonds(gd,createRng(drawSeed));
  if(keep.some(id=>ban.drawn.includes(id)||ban.staticOff.includes(id))||owned.some(id=>ban.banned.includes(id)))continue;
  return {...ban,seed:drawSeed,source:'Unmodified drawDisabledBonds; conditioned on declared fixture roster/active covenants, not combat outcomes.'};
 }
 throw Error('No legal native ban draw preserves this fixture roster and requested covenants');
}
