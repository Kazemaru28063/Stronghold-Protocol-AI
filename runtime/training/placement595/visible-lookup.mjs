// Static normal-round catalogue. No archival scene, event times, battle seed,
// round schedule, reward history or actual spawn list can enter this function.
import {GameData}from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/gamedata.js';
import {previewOf,buildNormalWave,isFlyKey}from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
import {data}from '../placement/environment.mjs';
const modes=new Map(),mem=new Map();
const entries=preview=>preview.filter(v=>!(v.source&&v.source!=='wave')&&v.tag!=='bounty'&&v.tag!=='part');
function key(preview){
 const counts=new Map();
 for(const v of entries(preview)){
  const k=JSON.stringify([v.enemyKey,v.gate||'lower',!!v.fly]);counts.set(k,(counts.get(k)||0)+v.count);
 }
 return JSON.stringify([...counts].sort(([a],[b])=>a<b?-1:a>b?1:0));
}
export function lookup({round,modeId,preview}){
 if(round>=14||round<1||!Array.isArray(preview)||!preview.length)return null;
 const expected=key(preview),code=JSON.stringify([round,modeId,expected]);
 if(mem.has(code))return mem.get(code);
 if(!modes.has(modeId))modes.set(modeId,new GameData(data,modeId));
 const gd=modes.get(modeId),config=gd.factions.generation||{};
 const half=round<=(config.firstHalfMaxRound||Math.floor((config.maxLevelCnt||15)/2));
 const skip='enemy_9012_acloon';
 const rows=Object.values(gd.factions.entries||{}).filter(e=>e&&e.key!==skip&&!!e.firstHalf===half&&gd.enemy(e.key)&&!gd.inactiveEnemies.has(e.key));
 const choices=xs=>{
  const valid=new Set((xs||[]).map(x=>typeof x==='string'?x:x?.key).filter(k=>k&&k!==skip&&gd.enemy(k)));
  return valid.size?[...valid]:[null];
 };
 const found=new Map(),visible=new Set(entries(preview).map(x=>x.enemyKey));
 const noRng=()=>{throw Error('Static template cannot consume random inputs')};
 for(const e of rows)for(const normal of choices(e.N))for(const elite of choices(e.E)){
  // Enemy kinds visible in the shop preview restrict the possible compositions.
  if(round>1&&![...visible].every(x=>x===e.key||x===normal||x===elite))continue;
  const picks=[];
  picks[round]={round,type:e.type,key:e.key,normal,elite,fly:typeof e.fly==='boolean'?e.fly:isFlyKey(gd,e.key),firstHalf:half};
  const w=buildNormalWave(gd,noRng,{picks},round);
  if(key(previewOf(w.spawns))!==expected)continue;
  const timing=JSON.stringify(w.spawns.map(x=>[x.enemyKey,x.routeIndex,x.time,x.count,x.interval,x.mods]));
  found.set(timing,w);
  if(found.size>1){mem.set(code,null);return null;}
 }
 const answer=found.size===1?found.values().next().value:null;
 if(mem.size>=256)mem.clear();
 mem.set(code,answer);
 return answer;
}
