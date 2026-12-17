import assert from 'node:assert/strict';
import {prepare,applyLayout} from './environment.mjs';
import {GEO} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
// Resolve deployment/devour/revival only. No enemy tick, future wave or rollout
// result enters candidate ranking. Coordinates are transformed by native Battle.
export function opening185(s,layout,{side=s.bossSide}={}){
 const e=prepare(s,1851);
 try{
  applyLayout(e,layout);
  let b;const original=e.m.newBattle.bind(e.m);
  if(['boss','hidden'].includes(s.kind))e.m.bossWaves=[{players:['p'],wave:structuredClone(s.bossWave)}];
  e.m.newBattle=opts=>{
   if(['boss','hidden'].includes(opts.kind)&&side==='R'){
    opts.players[0].side='R';opts.players[0].colOffset=8;
   }
   const battle=original(opts);battle.start();b??=battle;return battle;
  };
  // PREP_FIN is part of the actual opening: it can change starting layers/HP.
  e.m.endPrep();if(!b)e.scheduler.runUntil(()=>!!b,{maxSteps:10000,maxTime:600000});
  assert(b,'Opening battle was not constructed');
  assert.equal(b.errorCount||0,0,JSON.stringify(e.logs));
  const units=e.pieces.map(p=>{const u=b.allyUnits.find(u=>u.kind==='op'&&u.uid===p.uid);assert(u,'Missing opening operator');return {uid:p.uid,alive:u.alive,hp:u.hp,maxHp:u.s.maxHp,respawnAt:u.respawnAt??null,row:u.tileR,col:u.tileC,mirror:!!u.player?.mirror,deploySeq:u.deploySeq};});
  return {units,availability:units.map((u,i)=>u.alive?1:Math.max(.1,1-(Math.max(0,u.respawnAt??60))/(s.wave?.timeLimit||90)))};
 }finally{e.dispose();}
}
export function openingResolver185(s){const cache=new Map();return layout=>{const key=JSON.stringify(layout);if(!cache.has(key))cache.set(key,opening185(s,layout));return cache.get(key);};}
