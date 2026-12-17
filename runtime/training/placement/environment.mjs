// Offline synthetic placement tasks. Does not start or modify the live server.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {loadLockedLoadout,assertScenarioLoadout,lockPlayerLoadout} from './loadout-lock.mjs';
import {createSnapshotLoadout,applySnapshotState,restorePieceRoundHistory} from './human-snapshot-state.mjs';
import {makeRoomForReserve,placeInTemp} from './reserve-slots.mjs';
import {poolForBans} from './native-bans.mjs';
import {operatorLayout,applySummons,deploymentSignature,placementPolicy} from './prep-summons.mjs';
import {scoreOutcome} from './planning-objective.mjs';
import {observeCash} from '../value389/value.mjs';
import {planningView} from './planning-view.mjs';
import {observeProductionTriggers} from './talent-trigger-value.mjs';
const game=new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/',import.meta.url);
const {loadData}=await import(new URL('server/data.js',game));
const {Match}=await import(new URL('server/match/Match.js',game));
const {VirtualScheduler}=await import(new URL('server/match/scheduler.js',game));
const {buildNormalWave,previewOf}=await import(new URL('server/match/waves.js',game));
const {createRng}=await import(new URL('server/sim/rng.js',game));
const {PHASE}=await import(new URL('shared/constants.js',game));
const {frontOf}=await import(new URL('server/sim/dir.js',game));
const {buildBattleSpec}=await import(new URL('server/sim/spec.js',game));
const {planLayout,rangeTiles,rangeRec,fieldModel}=await import(new URL('server/match/bot.js',game));
export const data=loadData(fileURLToPath(new URL('data/',game)));
export const lockedLoadout=loadLockedLoadout(data);
export const loadoutPolicy=lockedLoadout.id;
export const dirs=['UP','RIGHT','DOWN','LEFT'];
export const catalog=JSON.parse(readFileSync(new URL('../../research/strategy-catalog.json',import.meta.url))).routes;
export const bondIds=Object.keys(data.bonds);
export function rng(seed){return createRng(seed);}
export function card(name,golden=false){const c=Object.values(data.chess).find(c=>c.name===name&&c.isGolden===golden&&!c.isDiy&&c.visible);assert.ok(c,name);return c;}

export function prepare(s,seed=1,context=null){
  const scenarioLock=s.snapshotLoadout?createSnapshotLoadout(data,s.snapshotLoadout):s.loadoutPolicy?loadLockedLoadout(data,s.loadoutPolicy):lockedLoadout;
  assertScenarioLoadout(s,scenarioLock);
  const scheduler=context?.scheduler||new VirtualScheduler();const logs=context?.logs||[];
  const m=context?.m||new Match({roomCode:'PILOT',mode:s.modeId?.startsWith('mode_single_')?'solo':'coop',modeId:s.modeId||'mode_multi_abyss',seed,data,scheduler,
    battleContent:'full',clientCombat:false,botRehearsal:0,
    seats:[{playerId:'p',seat:0,name:'Synthetic',isBot:false,connected:true,loadout:scenarioLock.source.entries,ops:scenarioLock.source.ops}],
    send:()=>true,broadcast:()=>{},onEnd:()=>{},log:{info(){},debug(){},warn(...x){logs.push(x.join(' '));},error(...x){logs.push(x.join(' '));}}});
  m.stageId=s.stageId||'act2autochess_m01';m.stage=m.gd.stage(m.stageId);m.round=s.round||8;m.phase=PHASE.PREP;
  if(s.nativeWave?.unchanged)assert.ok(m.gd.mode.stages?.includes(m.stageId),'Native scenario map is unavailable in its mode');
  m.disabledBonds=[...(s.disabledBonds||[])];
  if(!context){const state=poolForBans(m.gd,m.disabledBonds);m.pool=state.pool;m.bannedChess=state.banned;}
  m.rngBots=createRng(71521); // Candidate construction never uses evaluation randomness.
  const bossLike=s.kind==='boss'||s.kind==='hidden';
  if(bossLike){
    if(s.kind==='hidden')m.hiddenBossId=s.bossId;else m.bossId=s.bossId;
    m.wave=null;
    if(!context)m.bossWaves=[{players:s.bossSide==='R'?['_partner','p']:s.bossPair?['p','_partner']:['p'],wave:structuredClone(s.bossWave)}];
  }
  const ps=context?.ps||m.order[0];ps.lp=s.lp||26;ps.shop.level=s.shopLevel??6;ps.deployCapMin=8;ps.layers={...s.layers};
  if(s.funds!=null||s.coins!=null)ps.funds=s.funds??s.coins;
  lockPlayerLoadout(ps,scenarioLock);
  if(s.humanState?.diy){assert.ok(ps.setDiy(structuredClone(s.humanState.diy)),'Snapshot DIY profile rejected');}
  if(s.humanState?.standIns?.length)assert.ok(ps.setNotOwned(s.humanState.standIns),'Snapshot stand-in list rejected');
  ps.round={refreshes:0,buys:0,sells:0,spent:0,gainedChess:0,arts:0,...s.roundStats};
  ps.bandId=s.bandId??null;
  if(ps.bandId)assert.ok(data.bands[ps.bandId],'Unknown opening strategy');
  // Reconstruct a public team-level fact without adding fictitious players or
  // their battles to the isolated teacher. Original game code is unchanged.
  // In particular, a living Touch teammate supplies the field medic to this
  // player too. The complete actual match remains the outcome authority.
  if(Array.isArray(s.publicTeamBands)){
    const bands=[...new Set([ps.bandId,...s.publicTeamBands].filter(Boolean))];
    for(const id of bands)assert.ok(data.bands[id],'Unknown public teammate strategy');
    m._placementBaseNormalOpts??=m._normalOpts.bind(m);
    m._normalOpts=player=>{const opts=m._placementBaseNormalOpts(player);for(const input of opts.players){input.contentInfo??={};input.contentInfo.matchBands=bands;if(s.publicTeammates)input.contentInfo.teammates=structuredClone(s.publicTeammates);}return opts;};
  }else if(m._placementBaseNormalOpts)m._normalOpts=m._placementBaseNormalOpts;
  // Synthetic layers describe a settled initial state, not unclaimed historical rewards.
  // Inventory is specified separately (earlier rewards may have been consumed/sold).
  if(s.initialMilestonesSettled!==false){
    const bb=(id,key)=>data.bonds[id]?.buffs?.find(b=>b.key===key)?.bb||{};
    for(const [id,key,counter] of [['victoriaShip','bond_layer_added_reward_equip','bond:victoria:hammers'],['visiShip','bond_layer_gain_coin','bondaddon:visi:paid'],['miraShip','bond_layer_gain_coin','bondaddon:mira:paid']]){
      const step=bb(id,key).layer;if(step>0)ps.counters[counter]=Math.floor((s.layers[id]||0)/step);
    }
    const p=bb('visiShip','bond_multi_layer_char_goods_price_bond_discount'),l=s.layers.visiShip||0;
    ps.counters['bondaddon:visi:disc']=l>=p.layer2?2:l>=p.layer1?1:0;
  }
  if(s.humanState)m.uidSeq=Math.max(m.uidSeq,...s.roster.map(u=>u.uid||0),...(s.bench||[]).map(u=>u.uid||0));
  const pieces=s.roster.map((entry,i)=>{
    const c=entry.id?ps.gd.chess(entry.id):card(entry.name,!!entry.golden);
    assert.ok(c,JSON.stringify(entry));
    const p=ps.newPiece('chess',c.chessId,{items:(entry.items||[]).map(id=>({uid:m.nextUid(),id}))});
    restorePieceRoundHistory(p,entry);
    if(!c.isDiy&&m.pool.has(c.baseId))p.poolCopies=m.pool.take(c.baseId,c.isGolden?3:1,{overdraw:true});
    if(s.humanState&&entry.uid)p.uid=entry.uid;
    ps.hand[i]=p;return p;
  });
  if(s.personnelDocument){
    assert.ok(pieces.length>0&&pieces.length<=9);
    const item=ps.newPiece('item','chess_item_6_08_e_a');
    const slot=ps.hand.findIndex(p=>!p);assert.ok(slot>=0);ps.hand[slot]=item;
    // Exercise the actual consume-on-equip rule, rather than bypassing deploy limits.
    assert.ok(ps.equip(item.uid,pieces[0].uid).ok);assert.equal(ps.deployCap,9);
  }
  ps.recompute();
  for(const entry of s.bountyCards||[]){
    const c=data.choices.cards.bounty.find(c=>c.effectId===(entry.effectId||entry));assert.ok(c,'Unknown bounty card');m.addBounty(ps,c);
  }
  // Fixed public wave specification; evaluation seed changes combat/meta randomness only.
  if(bossLike)m.wave=null;
  else if(s.wave)m.wave=structuredClone(s.wave);
  else {m.factions=s.factions||m.factions;m.wave=buildNormalWave(m.gd,createRng(s.waveSeed||321),m.factions,m.round);}
  const result={m,ps,pieces,scheduler,logs,scenario:s,loadoutPolicy:scenarioLock.id,bench:s.bench||[],benchPlaced:false,dispose(){if(!context){m.dispose();scheduler.dispose();}}};
  applySnapshotState(result,s);return result;
}

export function makeScenario(route,{family=route.id,variant=0,layers=60,round=7,stageId='act2autochess_m01',waveSeed=321}={}){
  const s={id:`${family}-v${variant}`,family,provenance:'synthetic_from_research_roster_not_expert_labels',
    modeId:'mode_multi_abyss',round,stageId,waveSeed,lp:26,disabledBonds:[],initialMilestonesSettled:true,
    loadoutPolicy,loadout:structuredClone(lockedLoadout.source.entries),ops:structuredClone(lockedLoadout.source.ops),
    roster:route.sampleBoard.map(name=>({name,items:route.sampleEquipment?.[name]||[]})),
    layers:Object.fromEntries(bondIds.map(id=>[id,layers])),weights:{layer:1,leak:8},
    boundary:'current-prep-after-start-hooks through next-prep-start; no economics actions; no strategy cards'};
  // Victoria's damage multiplier requires equipment. Preserve that core dependency.
  if(route.id.startsWith('victoria'))for(const p of s.roster){if(['烛煌','维娜·维多利亚','薄绿'].includes(p.name)&&!p.items.length)p.items=['chess_item_1_01_e_a'];}
  const e=prepare(s,1731);s.factions=structuredClone(e.m.factions);s.wave=structuredClone(e.m.wave);e.dispose();
  return s;
}
export function legalChoices(e,i){return [...e.ps.deployMap()].filter(([k])=>e.ps._legal(e.pieces[i],...k.split(',').map(Number))).map(([k])=>k);}
export function defaultLayout(s){const e=prepare(planningView(s));try{const p=planLayout(e.m,e.ps,e.pieces);assert.equal(p.size,e.pieces.length);return e.pieces.map(x=>({key:p.get(x.uid),dir:p.dirs.get(x.uid)||'RIGHT'}));}finally{e.dispose();}}
export function applyLayout(e,layout){
  const deployment=Array.isArray(layout)?null:layout;
  layout=operatorLayout(layout);
  if(deployment)assert.equal(deployment.loadoutPolicy,e.loadoutPolicy,'Placement belongs to another loadout');
  assert.equal(layout.length,e.pieces.length);assert.equal(new Set(layout.map(x=>x.key)).size,layout.length,'duplicate occupancy');
  for(let i=0;i<layout.length;i++){
    const [row,col]=layout[i].key.split(',').map(Number);
    const r=e.ps.move(e.pieces[i].uid,{area:'board',row,col},layout[i].dir);
    assert.ok(r.ok,JSON.stringify({i,r,placement:layout[i]}));
  }
  assert.equal(e.ps.board.size,layout.length);
  // Create reserves after deploying operators: the staging hand has only ten
  // slots. Real bench cards count for investment / miracle / foresight; no
  // extra deployed candidate or automatic merge is introduced.
  if(!e.benchPlaced){
    // A real full bench can coexist with newly granted summon stacks in TEMP.
    // Reconstruct operator reserves first when freshly generated token stacks
    // occupy their hand slots. No token is created/deleted here; this is only
    // the isolated teacher's staging order, never a live inventory operation.
    makeRoomForReserve(e);
    for(const entry of e.bench){
      const c=entry.id?e.ps.gd.chess(entry.id):card(entry.name,!!entry.golden);
      const slot=e.ps.hand.findIndex(x=>!x),piece=e.ps.newPiece('chess',c.chessId,{items:(entry.items||[]).map(id=>({uid:e.m.nextUid(),id}))});
      restorePieceRoundHistory(piece,entry);
      if(!c.isDiy&&e.m.pool.has(c.baseId))piece.poolCopies=e.m.pool.take(c.baseId,c.isGolden?3:1,{overdraw:true});
      if((e.loadoutPolicy.startsWith('snapshot-')||entry.reserveArea==='temp')&&entry.uid)piece.uid=entry.uid;
      if(entry.reserveArea==='temp')placeInTemp(e.ps,piece);
      else if(slot<0){assert.ok(e.loadoutPolicy.startsWith('snapshot-'),'Bench capacity exceeded');placeInTemp(e.ps,piece);}else e.ps.hand[slot]=piece;
    }
    e.benchPlaced=true;e.ps.recompute();
  }
  if(deployment)applySummons(e,deployment.summons);
}
export function evaluate(s,layout,seed,{timeoutMs=10000,capture=false,readinessUids=[],onBattle=null,afterApply=null,onBoundary=null}={}){
  const t=performance.now(),e=prepare(s,seed);const {m,ps,scheduler}=e;let productionObserver=null;
  try{
    applyLayout(e,layout);afterApply?.(e);const before={...ps.layers},visiPaidBefore=ps.counters['bondaddon:visi:paid']||0;const active=Object.keys(ps.bonds).filter(k=>ps.bonds[k].active);
    assert.ok(m.round<m.gd.bossRound,'Placement evaluator is for normal-field waves');
    let replay=null,replayBattle=null;
    if(capture||onBattle){const original=m.newBattle.bind(m);m.newBattle=opts=>{
      const b=original(opts);
      if(opts.kind==='normal'){if(capture&&!replay){replay=buildBattleSpec({...opts,content:m.battleContent});replayBattle=b;}onBattle?.(b,e);}
      return b;
    };}
    productionObserver=observeProductionTriggers(e,s.weights);
    let independentCash;
    if(s.weights.value389){independentCash=0;observeCash(ps,m,n=>{independentCash+=n;});}
    const startRound=m.round;m.endPrep();
    const boundary=()=>m.ended||(m.round===startRound+1&&[PHASE.PREP,PHASE.SP_DRAFT,PHASE.FINAL_ASSAULT].includes(m.phase));
    const completed=scheduler.runUntil(()=>boundary()||performance.now()-t>timeoutMs,{maxSteps:100000,maxTime:600000});
    assert.ok(completed&&boundary(),JSON.stringify({reason:'external truncation or unexpected lifecycle',completed,ended:m.ended,round:m.round,phase:m.phase,next:scheduler.nextAt(),callbacks:scheduler.executed,logs:e.logs}));
    // Isolated placement task: no new choice/economy action is supplied. Execute
    // the actual prep hooks on the unchanged roster rather than letting an
    // unrelated draft timeout choose a bounty/item and alter the experiment.
    const draftBoundary=m.phase===PHASE.SP_DRAFT;
    if(draftBoundary)m.enterPrep();
    const pp=m.lastResults?.get('p');assert.ok(pp,'missing battle result');
    onBoundary?.(e);
    assert.equal(m.errorCount+m.simErrors+m.dispatcher.errors+scheduler.errors.length,0,JSON.stringify(e.logs));
    assert.equal(e.logs.length,0,JSON.stringify(e.logs));
    const gains=Object.fromEntries(bondIds.map(k=>[k,(ps.layers[k]||0)-(before[k]||0)]).filter(([,v])=>v!==0));
    const leaks=(pp.leaked||[]).filter(x=>x.counted!==false).length;
    const layerGain=Object.values(gains).reduce((a,b)=>a+b,0);
    const killBountyCoins=pp.coins||0,perfectBountyCoins=knownPerfectBountyCoins(s,leaks,pp.perfect),bountyCoins=killBountyCoins+perfectBountyCoins;
    const objective=scoreOutcome(gains,leaks,s.weights,{initialLayers:s.layers,lpLoss:s.lp-ps.lp,lpCap:m.gd.lpCapPerRound,bountyCoins,independentCash,talentTriggers:productionObserver.events});
    return {...objective,...(s.weights?.talentTriggerVersion?{talentTriggers:productionObserver.events}:{}),layerGain,gains,leaks,killed:pp.killed,lpLoss:s.lp-ps.lp,
      ...(readinessUids.length?{readiness:readinessUids.reduce((n,uid)=>{const u=pp.unitsEnd?.find(u=>u.uid===uid);return n+(u?.alive?1+.1*Math.max(0,Math.min(1,u.hpPct||0)):0);},0)/readinessUids.length}:{}),
      foresightCoins:Math.max(0,(ps.counters['bondaddon:visi:paid']||0)-visiPaidBefore)*(data.bonds.visiShip.bb.count||2),
      killBountyCoins,perfectBountyCoins,bountyCoins,naturalLoss:!!m.ended,boundaryPhase:m.phase,
      skippedNextDraft:draftBoundary,
      active,battleGains:{...pp.layerGains},loadoutPolicy:e.loadoutPolicy,
      placementPolicy:Array.isArray(layout)?'operators-only-v1':placementPolicy,
      placedSummons:Array.isArray(layout)?0:layout.summons.filter(x=>x.key!==null).length,
      nextPrepBoundary:m.phase===PHASE.PREP,wallMs:performance.now()-t,errors:0,
      ...(capture?{replay:{spec:replay,expected:replayBattle?.result()}}:{})};
  }finally{productionObserver?.restore();e.dispose();}
}
export function signature(layout){return deploymentSignature(layout);}
export function mutate(s,layout,random,{joint=false,randomize=false}={}){
  assert.ok(Array.isArray(layout),'Use mutateDeployment for complete prep actions');
  const e=prepare(s);try{
    const out=structuredClone(layout);const n=out.length;
    if(!n)return out;
    let indices=randomize?[...out.keys()]:[Math.floor(random()*n)];
    if(joint&&!randomize){while(indices.length<Math.min(n,2+(random()<.25?1:0))){const i=Math.floor(random()*n);if(!indices.includes(i))indices.push(i);}}
    const taken=new Set(out.filter((_,i)=>!indices.includes(i)).map(x=>x.key));
    for(const i of indices){
      const options=legalChoices(e,i).filter(k=>!taken.has(k));assert.ok(options.length);
      const keep=!randomize&&!joint&&random()<.45;
      const key=keep?out[i].key:options[Math.floor(random()*options.length)];
      out[i]={key,dir:dirs[Math.floor(random()*4)]};taken.add(key);
    }
    return out;
  }finally{e.dispose();}
}
// Structured, deterministic public features. No outcome/seed/family/hash identifiers.
export function features(s,layout){
  assert.ok(Array.isArray(layout),'Legacy features cannot encode summons; use deploymentObservation');
  assert.ok(layout.length<=8,'Legacy eight-slot feature interface; use graph-features for nine operators');
  const e=prepare(s);try{
    applyLayout(e,layout);const model=fieldModel(e.m,e.ps);
    const records=e.pieces.map(p=>rangeRec(e.ps,e.ps.gd.chess(p.id)));
    const covers=records.map((r,i)=>rangeTiles(r,...layout[i].key.split(',').map(Number),layout[i].dir));
    const enemyStats=Array(9).fill(0);let total=0;
    for(const sp of s.wave.spawns){const enemy=e.m.gd.enemy(sp.enemyKey),q=enemy?.stats||{},n=sp.count||1;total+=n;
      const v=[(q.maxHp||0)*(sp.mods?.hpMul||1)*(sp.mods?.supplyHpMul||1)/20000,(q.atk||0)*(sp.mods?.atkMul||1)/2000,
        (q.def||0)/2000,(q.res||0)/100,(q.moveSpeed||0)*(sp.mods?.speedMul||1)/3,+(enemy?.isFlyEnemy),sp.time/120,
        +(sp.preview?.gate==='upper'),+(enemy?.applyWay==='RANGED')];v.forEach((x,i)=>enemyStats[i]+=n*x);}
    const vector=[s.round/15,s.weights.layer,s.weights.leak/20,total/60,...enemyStats.map(x=>x/Math.max(1,total))];
    const bondcounts=bondIds.map(id=>e.ps.bonds[id]?.count||0),layer=bondIds.map(id=>(s.layers[id]||0)/300);
    vector.push(...bondcounts.map(x=>x/8),...layer);
    for(let i=0;i<8;i++){
      if(!layout[i]){vector.push(...Array(24).fill(0));continue;}
      const r=records[i],st=r.stats||{},[row,col]=layout[i].key.split(',').map(Number),cover=new Set(covers[i]);
      const d=dirs.indexOf(layout[i].dir);
      const front=frontOf(row,col,layout[i].dir).join(','),j=layout.findIndex(p=>p.key===front);
      const bondOverlap=j<0?0:(r.bonds||[]).filter(k=>records[j].bonds?.includes(k)&&e.ps.bonds[k]?.active).length;
      const frontActive=j<0?0:(records[j].bonds||[]).filter(k=>e.ps.bonds[k]?.active).length;
      const coveredFriends=layout.filter((p,j)=>j!==i&&cover.has(p.key)).length;
      const roadCover=[...cover].filter(k=>model.ground.has(k)).length;
      vector.push(1,row/12,col/10,...dirs.map((_,k)=>+(k===d)),(st.atk||0)/1500,(st.maxHp||0)/8000,(st.def||0)/1000,
        (st.blockCnt||0)/4,(st.bat||0)/5,+(r.attackKind==='heal'),+(r.position==='MELEE'),+(r.canHitFly),
        roadCover/10,coveredFriends/8,+(j>=0),frontActive/3,bondOverlap/3,+(r.name==='空弦'),+(r.name==='瑕光'),
        +(r.name==='砾'),(r.garrisonIds?.length||0)/3);
    }
    assert.ok(vector.every(Number.isFinite));
    return vector;
  }finally{e.dispose();}
}
export function preview(s){return previewOf(s.wave.spawns);}

// Forecasts retain known bounty definitions without registering their enemies
// twice. Their known perfect-clear payout remains part of the SAME objective.
export function knownPerfectBountyCoins(s,leaks,perfect=true){
  if(leaks!==0||perfect===false)return 0;
  const cards=s.bountyRequirements||(s.bountyCards||[]).map(id=>data.choices.cards.bounty.find(c=>c.effectId===(id.effectId||id))).filter(Boolean);
  return cards.reduce((n,entry)=>{const c=entry.card||entry;return n+(c.payout==='perfect'?Math.max(0,Number(c.coin)||0):0);},0);
}
