// Online boundary: own visible inventory and public preview only. Never copy m.wave or RNG.
import{inferTemplateForecast}from'../training/placement/public-wave-forecast.mjs';
export function frames(m,p){return {public:m.publicView(),private:p.privateView(),publicStock:{kind:'exact-public',remainingById:{...Object.fromEntries([...m.pool.entries.keys()].map(id=>[id,m.pool.left(id)])),...(p.diyStock?.snapshot()||{})}}};}
export function scenario(m,p,uids){
 const q=p.privateView(),pieces=[...q.board,...q.hand,...q.temp].filter(x=>x?.kind==='chess'),byId=new Map(pieces.map(x=>[x.uid,x]));
 if(new Set(uids).size!==uids.length||uids.some(id=>!byId.has(id)))throw Error('名单已改变');
 if(m.round>=m.gd.bossRound)throw Error('首领局需要使用联合地图');
 const item=x=>({uid:x.uid,id:x.id,name:p.gd.chess(x.id)?.name||x.id,items:(x.items||[]).map(i=>i.id)});
 const rc=m.gd.roundCfg(m.round),tpl=m.gd.wave(rc.template),routes=tpl.routes||[],scale=m.gd.enemyScale(m.round);
 const wave={templateId:rc.template,routes,extraRoutes:tpl.extraRoutes||[],overrides:tpl.overrides||{},timeLimit:m.gd.combatTimeLimit(m.round),spawns:(q.nextEnemies||[]).map((x,i)=>{
  // Gate and motion are public. Route/interval are estimated from the static map, not the secret wave.
  let ri=routes.findIndex(r=>!!(r.motionMode==='FLY'||r.motion==='FLY'||r.fly)===!!x.fly&&((r.start?.[0]??0)>=12)===(x.gate==='upper'));
  if(ri<0)ri=routes.findIndex(r=>!!(r.motionMode==='FLY'||r.motion==='FLY'||r.fly)===!!x.fly);if(ri<0)ri=0;
  return {time:x.t||0,enemyKey:x.enemyKey,count:x.count||1,interval:1,routeIndex:ri,actionIndex:i,mods:{...scale,slot:x.fly?'NF':x.elite?'E':'N'},preview:{gate:x.gate,fly:x.fly,elite:x.elite,boss:x.boss,start:routes[ri]?.start}};
 })};
 return {id:`live-${m.roomCode}-${p.playerId}-${m.round}`,kind:'normal',family:'online-visible',modeId:m.modeId,round:m.round,stageId:m.stageId,lp:p.lp,funds:p.funds,shopLevel:p.shop.level,deployCap:p.deployCap,disabledBonds:[...m.disabledBonds],snapshotLoadout:{kind:'stronghold.loadout',v:1,count:Object.keys(p.loadout).length,entries:p.loadout,ops:p.ops},roster:uids.map(id=>item(byId.get(id))),bench:pieces.filter(x=>!uids.includes(x.uid)).map(item),layers:{...p.layers},roundStats:{...p.round},bandId:p.bandId,bountyCards:p.bounties.map(b=>b.card.effectId),humanState:{effects:structuredClone(p.effects),deviceOverrides:structuredClone(p.deviceOverrides||{}),tileOverrides:structuredClone(p.tileOverrides||{}),standIns:p.standIns,diy:p.diy},publicTeamBands:m.publicView().players.filter(x=>x.alive).map(x=>x.bandId).filter(Boolean),initialMilestonesSettled:true,wave,planningWave:structuredClone(wave),retainedOwnDeployment:uids.every(id=>q.board.some(x=>x.uid===id))?{operators:uids.map(id=>{const x=byId.get(id);return{key:x.row+','+x.col,dir:x.dir};}),summons:[]}:undefined,weights:{leak:8,layer:1},provenance:'Online public enemy preview; route and spacing estimated; no hidden RNG or future shop.'};
}

// Opt-in implementation with the SAME three arguments and request fields.
// Compile only facts already available to the old own-view snapshot. The
// default scenario export remains unchanged during the isolated pilot.
export function scenarioWithTemplatePreview(m,p,uids){
 const s=scenario(m,p,uids),visible=p.privateView().nextEnemies||[];
 // The isolated planner reconstructs its own player as "p". Keep known
 // bounty credit attached to that simulated owner, not the live seat ID.
 const {wave}=inferTemplateForecast(m.gd,m.round,visible,{bounties:p.bounties,playerId:'p'});
 return {...s,wave,planningWave:structuredClone(wave),provenance:'Own public preview plus unambiguous static-template reconstruction; no hidden wave or RNG.'};
}

