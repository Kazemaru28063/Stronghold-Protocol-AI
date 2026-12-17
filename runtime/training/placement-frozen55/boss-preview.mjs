// Extract native kit profiles on the actual BOSS half. No normal-field stand-in.
import {SharedBossPool,bossPoolHp} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/finalAssault.js';
import {bountySpawns} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
import {GEO} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
export function nativeProfileBattle(e){
 const {m,ps}=e,g=m.bossGroupOf(ps);if(!g)return m._normalBattle(ps);
 const wave=g.wave,side=g.side,kind=m.round===m.gd.hiddenRound?'hidden':'boss',bossId=kind==='hidden'?m.hiddenBossId:m.bossId;
 const input=ps.battleInput({side,colOffset:side==='R'?8:0});input.lpForBoss=e.scenario?.bossTeamLp||ps.lp;
 const spawns=[...structuredClone(wave.spawns),...bountySpawns(m.gd,m.round,wave,ps.bounties,ps.playerId,{solo:m.isSolo,side})];
 const ev={input,kind,round:m.round,spawns,routes:wave.routes,side:g.players.length>1?side:null};m.dispatch(ps,'onBattleStart',ev);
 const peer={playerId:'_profile_peer',seat:side==='L'?1:0,side:side==='L'?'R':'L',colOffset:side==='L'?8:0,units:[],bonds:{},bandId:null,playerEffects:[],deviceOverrides:{}};
 const players=e.scenario?.bossPair?(side==='L'?[ev.input,peer]:[peer,ev.input]):[ev.input];
 return m.newBattle({seed:91571,kind,modeId:m.modeId,round:m.round,stageId:m.stageId,rect:{...GEO.BOSS_RECT},timeLimit:Infinity,
  players,spawns:m._sanitizeSpawns(spawns),routes:wave.routes,sharedBoss:new SharedBossPool(bossPoolHp(m.gd,bossId,players.length)),
  flags:{layerGainsEnabled:false,...m.gd.dp,enemyScale:m.gd.enemyScale(m.round)},fieldId:'boss-profile',enemyOverrides:wave.overrides,waveId:wave.templateId,bossId});
}
