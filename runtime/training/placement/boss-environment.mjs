// Native final-assault placement tasks. Rules, enemy templates, pool scaling,
// onBattleStart hooks, LP drain and settlement all stay in the copied Match.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {data,prepare,applyLayout,defaultLayout,loadoutPolicy,lockedLoadout} from './environment.mjs';
import {createSnapshotLoadout} from './human-snapshot-state.mjs';
import {loadLockedLoadout} from './loadout-lock.mjs';
import {poolForBans,findNativeBans} from './native-bans.mjs';
import {Match} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/Match.js';
import {VirtualScheduler} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/scheduler.js';
import {buildBossWave,previewOf} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
import {createRng} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/rng.js';
import {buildBattleSpec} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/spec.js';
import {PHASE} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';

export function bossSeatScenario(s,i){
 const x=s.team[i],wave=s.waves[Math.floor(i/2)];
 return {...x,kind:s.kind,bossId:s.bossId,stageId:s.stageId,modeId:s.modeId,round:s.round,
  bossSide:i%2?'R':'L',bossPair:s.team.slice(Math.floor(i/2)*2,Math.floor(i/2)*2+2).length===2,bossWave:wave,bossTeamLp:s.team.reduce((n,p)=>n+(p.lp||26),0),weights:{layer:1,leak:8,bonds:{visiShip:2}},
  wave:x.wave||wave,planningWave:undefined};
}

export function prepareBossTeam(s,seed=1){
 assert.ok(['boss','hidden'].includes(s.kind));assert.ok(s.team.length>=1&&s.team.length<=4);
 const scheduler=new VirtualScheduler(),logs=[];
 const locks=s.team.map(x=>x.snapshotLoadout?createSnapshotLoadout(data,x.snapshotLoadout):loadLockedLoadout(data,x.loadoutPolicy||loadoutPolicy));
 const m=new Match({roomCode:'BOSS-PLACEMENT',mode:s.modeId.startsWith('mode_single_')?'solo':'coop',modeId:s.modeId,
  seed,data,scheduler,battleContent:'full',clientCombat:false,botRehearsal:0,
  seats:s.team.map((x,i)=>({playerId:'p'+i,seat:i,name:'Placement '+i,isBot:false,connected:true,loadout:locks[i].source.entries,ops:locks[i].source.ops})),
  send:()=>true,broadcast:()=>{},onEnd:()=>{},log:{info(){},debug(){},warn(...x){logs.push(x.join(' '));},error(...x){logs.push(x.join(' '));}}});
 m.stageId=s.stageId;m.stage=m.gd.stage(s.stageId);m.round=s.round;m.phase=PHASE.PREP;m.wave=null;
 if(s.kind==='hidden')m.hiddenBossId=s.bossId;else m.bossId=s.bossId;
 m.bossWaves=s.waves.map((wave,i)=>({players:m.order.slice(i*2,i*2+2).map(p=>p.playerId),wave:structuredClone(wave)}));
 const poolState=poolForBans(m.gd,s.team[0].disabledBonds||[]);m.pool=poolState.pool;m.bannedChess=poolState.banned;
 // Preserve a source piece's identity within its seat, and keep different seats
 // disjoint just as Match.nextUid does in a real team.
 const used=new Set();const own=s.team.map((_,i)=>{
  const x=bossSeatScenario(s,i);let next=structuredClone(x);
  if(next.humanState){for(const u of [...next.roster,...next.bench||[]]){while(used.has(u.uid))u.uid+=100000;used.add(u.uid);}}
  return prepare(next,seed,{m,ps:m.order[i],scheduler,logs});
 });
 return {m,own,scheduler,logs,dispose(){m.dispose();scheduler.dispose();}};
}

export function makeBossScenario({id,bossId,kind=data.bosses[bossId]?.hidden?'hidden':'boss',stageId,modeId='mode_multi_abyss',team,waveSeed=321}){
 const probe=new Match({roomCode:'BOSS-DATA',mode:modeId.startsWith('mode_single_')?'solo':'coop',modeId,seed:waveSeed,data,scheduler:new VirtualScheduler(),seats:[{playerId:'p',seat:0,isBot:false,connected:true}],send:()=>true,broadcast:()=>{},onEnd:()=>{},log:{info(){},debug(){},warn(){},error(){}}});
 try{
  assert.ok(probe.gd.mode.stages?.includes(stageId)&&data.stages[stageId]?.weight>0,'Map is unavailable in this mode');
  assert.ok(probe.gd.bossWeights(kind==='hidden').some(([id])=>id===bossId),'Boss is unavailable in this mode');
  const round=kind==='hidden'?probe.gd.hiddenRound:probe.gd.bossRound;
  const waves=Array.from({length:Math.ceil(team.length/2)},(_,i)=>buildBossWave(probe.gd,createRng(waveSeed+i*131),probe.factions,round,{bossId,solo:probe.isSolo||team.slice(i*2,i*2+2).length===1}));
  assert.ok(waves.every(w=>w.spawns.some(p=>p.tag==='boss')),'Native template lacks leader');
  const scenario={id:id||`boss-${bossId}-${stageId}`,kind,bossId,stageId,modeId,round,waveSeed,waves,
   team:team.map(x=>{const lock=x.snapshotLoadout?createSnapshotLoadout(data,x.snapshotLoadout):null,policy=lock?.id||x.loadoutPolicy||loadoutPolicy;return {...x,loadoutPolicy:policy,loadout:x.loadout||structuredClone(lock?.source.entries||lockedLoadout.source.entries),ops:x.ops||structuredClone(lock?.source.ops||lockedLoadout.source.ops),...(x.publicDeployment?{publicDeployment:{...x.publicDeployment,loadoutPolicy:policy}}:{})};}),
   nativeWave:{unchanged:true,source:'buildBossWave native mode/round/template; native Match pool and escorts'},
   boundary:'Fixed supplied team/rosters and loadouts, only prep placement; native final-assault outcome.'};
  if(team.every(x=>x.disabledBonds===undefined)){
   const e=prepareBossTeam(scenario);try{
    e.own.forEach((own,i)=>applyLayout(own,defaultLayout(bossSeatScenario(scenario,i))));
    const keep=[...new Set(e.own.flatMap(x=>Object.entries(x.ps.bonds).filter(([id,b])=>b.active&&e.m.gd.bond(id).isCore).map(([id])=>id)))],owned=[...new Set(e.own.flatMap(x=>[...x.ps.board.values(),...x.ps.hand,...x.ps.temp].filter(p=>p?.kind==='chess'&&!x.ps.gd.chess(p.id).isDiy).map(p=>x.ps.gd.chess(p.id).baseId)))];
    let ban;try{ban=findNativeBans(e.m.gd,{keep,owned,seed:waveSeed+72101});}catch(err){throw Error(scenario.id+' '+JSON.stringify({keep,owned,bans:e.m.gd.bans(e.m.gd.difficulty)})+' '+err.message);}scenario.team.forEach(x=>x.disabledBonds=ban.drawn);scenario.banProof=ban;
   }finally{e.dispose();}
  }else{
   const disabled=team[0].disabledBonds||[],req=probe.gd.bans(probe.gd.difficulty);assert.ok(team.every(x=>JSON.stringify(x.disabledBonds)===JSON.stringify(disabled)),'Team ban set must be global');
   assert.equal(disabled.filter(id=>probe.gd.bond(id)?.isCore).length,req.core);assert.equal(disabled.filter(id=>!probe.gd.bond(id)?.isCore).length,req.addon);
  }
  return scenario;
 }finally{probe.dispose();probe.sched.dispose();}
}

export function evaluateBoss(s,deployments,seed,{capture=false,timeoutMs=60000,observe=null,prefixSeconds=null}={}){
 if(prefixSeconds!=null)assert.ok(Number.isFinite(prefixSeconds)&&prefixSeconds>0,'Invalid BOSS prefix duration');
 const started=performance.now(),e=prepareBossTeam(s,seed),{m,scheduler}=e;
 // The native instant scheduler runs a whole assault in one callback. Prefix
 // evaluation uses the same native paced path on a virtual clock so 60 s is observable.
 if(prefixSeconds!=null)scheduler.instant=false;
 try{
  assert.equal(deployments.length,e.own.length);e.own.forEach((x,i)=>applyLayout(x,deployments[i]));
  const initialLp=m.order.reduce((n,p)=>n+p.lp,0),before=m.order.map(p=>({...p.layers})),specs=[],battles=[];
  const original=m.newBattle.bind(m);m.newBattle=opts=>{
   const b=original(opts);battles.push(b);
   // A paced scheduler callback can advance several native ticks before the
   // outer runUntil predicate runs. Stop each isolated field at the boundary,
   // without forcing a timeout/settlement or simulating overtime damage.
   if(prefixSeconds!=null){const step=b.step;b.step=function(){
    if(this.time+this.dt>prefixSeconds+1e-9)return;
    return step.call(this);
   };}
   specs.push(buildBattleSpec({...opts,content:'full',boss:{poolHp:opts.sharedBoss.hp,poolMax:opts.sharedBoss.maxHp}}));
   observe?.(b);return b;
  };
  for(let i=0;i<m.order.length;i++)if(!s.team[i].humanState?.skipCapturedPrepEnd){m.dispatch(m.order[i],'onPrepEnd',{round:s.round});m.order[i].endPrep();}
  if(s.kind==='hidden'){m.teamLp=initialLp;m.order.forEach(p=>p.lpAtFinal=p.lp);}
  m.hiddenLayerSum=m.order.reduce((n,p)=>n+p.activatedLayers(),0);m.startFinalAssault(s.kind==='hidden');
  const boundary=()=>m.lastResults.size===m.order.length&&m.fields.every(f=>!f.live);
  const prefixDone=()=>prefixSeconds!=null&&battles.length>0&&battles.every(b=>b.finished||b.time+b.dt>prefixSeconds+1e-9);
  scheduler.runUntil(()=>boundary()||prefixDone()||performance.now()-started>timeoutMs,{maxSteps:100000,maxTime:1600000});
  assert.ok(boundary()||prefixDone(),'Boss simulation truncated: '+JSON.stringify({round:m.round,phase:m.phase,logs:e.logs}));
  if(m.errorCount+m.simErrors+m.dispatcher.errors+scheduler.errors.length||e.logs.length){const error=new Error('Native BOSS simulation failed: '+e.logs.join('\n'));error.code='NATIVE_SIMULATION_ERROR';error.nativeDetails={logs:e.logs,specs,expected:battles.map(b=>b.result())};throw error;}
  const victory=m.bossPool.hp<=0,time=Math.max(...battles.map(b=>b.time)),lpRemaining=m.teamLp,lpLoss=initialLp-lpRemaining,damage=m.bossPool.maxHp-m.bossPool.hp,damageFraction=damage/m.bossPool.maxHp;
  const complete=boundary();
  const perPlayer=m.order.map((p,i)=>({playerId:p.playerId,result:m.lastResults.get(p.playerId),prepGains:Object.fromEntries(Object.entries(p.layers).filter(([id,v])=>v!==(before[i][id]||0)).map(([id,v])=>[id,v-(before[i][id]||0)]))}));
  // A separate boss objective: clearing first, then retaining team LP and time.
  // This is never mixed into the ordinary layer-minus-leak objective.
  const score=victory?10000+100*lpRemaining/initialLp-time/100:1000*damageFraction-lpLoss/initialLp;
  return {score,victory,time,complete,prefixSeconds,bossDps:time>0?damage/time:0,initialLp,lpRemaining,lpLoss,activatedLayers:m.hiddenLayerSum,bossHp:m.bossPool.maxHp,bossRemaining:m.bossPool.hp,damage,damageFraction,
   leaks:perPlayer.reduce((n,x)=>n+(x.result?.leaked||[]).filter(l=>l.counted!==false).length,0),perPlayer,
   errors:0,wallMs:performance.now()-started,
   ...(capture?{replay:{specs,expected:battles.map(b=>b.result()),lifecycle:{initialLp,timeScale:m.gd.combatTimeScale,afterReal:m.bossOvertimeStartReal,drainReal:m.gd.bossOvertimeDrainReal,initialPool:m.bossPool.maxHp},wavePreview:s.waves.map(w=>previewOf(w.spawns))}}:{})};
 }finally{e.dispose();}
}

// The ordinary fight owns the result and replay. Only an early clear needs a
// second, isolated run to observe the rest of the damage window.
export function evaluateBossWithRefill(s, deployments, seed, {prefixSeconds, capture=false, timeoutMs=60000, observeWindow=null}={}) {
 assert.ok(Number.isFinite(prefixSeconds) && prefixSeconds>0);
 const options={prefixSeconds,timeoutMs};
 let pool;
 const native=evaluateBoss(s,deployments,seed,{...options,capture,observe(b){pool=b.sharedBoss;observeWindow?.(b,'initial');}});
 let damage=native.damage, seconds=native.time, bars=Number(native.victory);
 let firstBreak=native.victory ? native.time : null;
 if(native.victory && native.time+1e-8<prefixSeconds){
  bars=0;
  firstBreak=null;
  const sustained=evaluateBoss(s,deployments,seed,{...options,observe(b){
   pool=b.sharedBoss;
   observeWindow?.(b,'refill');
   // HP loss and native damage credit have already settled when this event
   // fires. Refill before the death check. Keep position, phases and cooldowns.
   b.on('damaged',({target})=>{
    if(target?.bossPool!==pool || pool.hp>0)return;
    if(firstBreak===null)firstBreak=b.time;
    bars++;
    pool.hp=pool.maxHp;
    b._syncBossHp(target);
   },{owner:'boss-dps-benchmark',priority:10000});
  }});
  assert.ok(bars>0 && firstBreak!==null,'Refill replay did not reproduce the native clear');
  damage=bars*pool.maxHp+sustained.damage;
  seconds=sustained.time;
 }
 // A team eliminated during the window deals no more damage. Native clips
 // each finishing hit to the remaining HP of that bar, including the first.
 return {...native,sustain:{limit:prefixSeconds,seconds,bars,firstBreak,damage,
  dps:damage/prefixSeconds,damageByPlayer:Object.fromEntries(pool.byPlayer)}};
}

// Timed damage is a useful auxiliary target. The game's win target includes overtime.
export function officialBossSample(s,deployments,seed,window,timed){
 const [timedWin,timedSeconds,dps]=timed;
 if(timedWin)return [1,timedSeconds,dps,1,timedSeconds];
 const settled=evaluateBoss(s,deployments,seed);
 if(!settled.complete)throw Error('Official BOSS label requires complete settlement');
 return [Number(settled.victory),settled.victory?settled.time/window.scale:null,dps,0,null];
}
