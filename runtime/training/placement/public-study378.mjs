// Experimental ordinary-wave planner. The actual wave is reserved for evaluating a finished layout.
import assert from 'node:assert/strict';
import {GameData} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/gamedata.js';
import {data,rng} from './environment.mjs';
import {planningView,waveFromVisiblePreview} from './planning-view.mjs';
import {makeBossScenario} from './boss-environment.mjs';

const staticData=new Map();
const fields=['id','family','kind','modeId','round','stageId','lp','funds','shopLevel','deployCap','disabledBonds',
 'route','loadoutPolicy','loadout','snapshotLoadout','ops','roster','bench','layers','roundStats','bandId','bountyCards','humanState','weights',
 'initialMilestonesSettled','publicTeamBands','publicTeammates','midCoverDemand','personnelDocument','bountyRequirements'];
export function publicPlan378(s,preview){
 assert(s.round<14&&Array.isArray(preview));
 if(!staticData.has(s.modeId))staticData.set(s.modeId,new GameData(data,s.modeId));
 const gd=staticData.get(s.modeId),groups=new Map();
 for(const v of preview){
  assert(typeof v.enemyKey==='string'&&Number.isInteger(v.count)&&v.count>=0);
  const row={enemyKey:v.enemyKey,gate:v.gate,fly:!!v.fly,elite:!!v.elite,boss:!!v.boss,tag:v.tag??null,source:v.source??null};
  const k=JSON.stringify(row);if(!groups.has(k))groups.set(k,{...row,count:0});
  groups.get(k).count+=v.count;
 }
 const entries=[...groups].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(([,v])=>v);
 const wave=waveFromVisiblePreview(gd,s.round,entries);
 for(const [i,entry] of entries.entries()){
  if(entry.source==='bounty'||entry.tag==='bounty')wave.spawns[i].tag='bounty';
 }
 // Use the same neutral approximation for all planners. No native start, spacing, route draw,
 // order of preview entries or later-wave data participates in this estimate.
 for(const [i,spawn] of wave.spawns.entries()){
  const span=Math.max(1,wave.timeLimit*.6);
  spawn.time=2+span*.35*(i+.5)/Math.max(1,entries.length);
  spawn.interval=spawn.count>1?Math.max(.5,Math.min(8,span*.6/(spawn.count-1))):0;
 }
 const visible=Object.fromEntries(fields.filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));
 return planningView({...visible,wave,planningWave:wave});
}

// A matched template contains ordinary enemies only. Keep card registration
// separate from preview geometry, so the engine handles timing and payouts once.
export function publicFieldFight(view,template){
 const cards=view.bountyRequirements||[];
 const remaining=new Map();
 for(const card of cards){
  remaining.set(card.enemyKey,(remaining.get(card.enemyKey)||0)+(card.count||1));
 }
 let previewOnly=false;
 const spawns=view.wave.spawns.flatMap(spawn=>{
  if(spawn.tag!=='bounty')return [spawn];
  const available=remaining.get(spawn.enemyKey)||0,used=Math.min(available,spawn.count);
  remaining.set(spawn.enemyKey,available-used);
  if(used===spawn.count)return [];
  previewOnly=true;
  return [{...spawn,count:spawn.count-used}];
 });
 const wave=template&&!previewOnly?template:{...view.wave,spawns};
 return {...view,wave,bountyCards:cards.map(c=>c.effectId)};
}

export function publicBoss378(s){
 // The boss identity and the occupied seats are public. Generate a separate escort draw;
 // no wave, spawn order, simulator seed or future opponent crosses into planning.
 const team=s.team.map(t=>Object.fromEntries([...fields,'retainedOwnDeployment'].filter(k=>t[k]!==undefined).map(k=>[k,t[k]])));
 return makeBossScenario({id:s.id,kind:s.kind,bossId:s.bossId,stageId:s.stageId,modeId:s.modeId,team,waveSeed:461683});
}

// Study-only sensitivity forecasts. Counts, identities, public gates and stage
// stay fixed; hidden actual arrival times and route choices are never read.
export function diversePublicForecast378(s,seed,mode='both'){
 assert(['timing','routes','both'].includes(mode));
 const r=rng(seed),wave=structuredClone(s.wave),limit=wave.timeLimit;
 for(const spawn of wave.spawns){
  if(mode!=='routes'){
   spawn.time=2+r()*Math.max(1,limit*.45-2);
   spawn.interval=spawn.count>1?Math.min(Math.max(.5,(spawn.interval||1)*(.4+1.6*r())),(limit-spawn.time-1)/(spawn.count-1)):0;
  }
  if(mode!=='timing'){
   const fly=!!spawn.preview?.fly,upper=spawn.preview?.gate==='upper';
   const indices=wave.routes.flatMap((route,i)=>!!(route.motionMode==='FLY'||route.motion==='FLY'||route.fly)===fly&&((route.start?.[0]??0)>=12)===upper?[i]:[]);
   if(indices.length)spawn.routeIndex=indices[Math.floor(r()*indices.length)];
  }
 }
 return {...s,wave};
}
