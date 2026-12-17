// Infer a static template from the player's visible enemy counts. This entry point
// never receives the match RNG, schedule, actual wave, or preview event timestamps.
import {data} from '../../placement/environment.mjs';
import {GameData} from '../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/gamedata.js';
import {createRng} from '../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/rng.js';
import {previewOf,buildBossWave,buildNormalWave} from '../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
const catalogs=new Map(),cache=new Map();
function keyOf(preview){
 const groups=new Map();
 for(const v of preview){
  if(v.source&&v.source!=='wave'||v.tag==='bounty'||v.tag==='part')continue;
  const key=[v.enemyKey,v.gate,!!v.fly].join('/');
  groups.set(key,(groups.get(key)||0)+v.count);
 }
 return JSON.stringify([...groups].sort(([a],[b])=>a.localeCompare(b)));
}
export function visibleWave({modeId,round,bossId=null,solo=true,factions,preview}){
 if(!Array.isArray(factions)||factions.some(x=>typeof x!=='string')||!Array.isArray(preview)||!preview.length)return null;
 const signature=keyOf(preview),key=JSON.stringify([modeId,round,bossId,solo,factions,signature]);
 if(cache.has(key))return cache.get(key);
 if(!catalogs.has(modeId))catalogs.set(modeId,new GameData(data,modeId));
 const gd=catalogs.get(modeId);let available=null;
 for(let k=0;k<384;k++){
  const rng=createRng((72515627+Math.imul(k,2654435761))>>>0);
  const w=bossId?buildBossWave(gd,rng,factions,round,{bossId,solo}):buildNormalWave(gd,rng,factions,round);
  if(keyOf(previewOf(w.spawns))===signature){available=w;break;}
 }
 if(cache.size>2048)cache.clear();cache.set(key,available);return available;
}
