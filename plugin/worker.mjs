// One inference process per worker. A single worker never processes concurrent seats.
import {parentPort,workerData,receiveMessageOnPort} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {actorOptions} from './draft.mjs';
const spec=JSON.parse(readFileSync(new URL('../runtime.json',import.meta.url)));
for(const key of Object.keys(process.env))if(/^(SP_|STRONGHOLD_|VALUE389|TEMPO|OPENING544|SUPPLEMENT|KAZ414)/.test(key))delete process.env[key];
Object.assign(process.env,spec.env,{SP_LOCK629:spec.version,STRONGHOLD_VALUE389:'1',STRONGHOLD_VALUE390:'1',
 PYTHONDONTWRITEBYTECODE:'1',RECONSTRUCTION_PYTHON:workerData.python||'python'});
const post=(type,data={})=>parentPort.postMessage({type,...data});
globalThis.__aiChildStarted=pid=>post('child',{pid});
globalThis.__aiChildStopped=pid=>post('exited',{pid});
const load=key=>import('../training/'+key+'.mjs');
const [{openPlacer,network},{data},{loadCatalog},{withSelfSelect},{selfSelectClientData},{observeVisible},
 {createAllianceActor},{createAllianceActor:k0},{createEmergencyActor},{createDeploymentController},
 {prepPort556},{capacityAwareFillV129},{createBenchOrder},{settleConfirmedBench},{routeCatalog},{selectValueRoster},
 {roundBudget},{publicBoss378},{candidates,compete},{bindSeatPlan},{template},{completeDeployment},{bossSeatScenario},
 {memberCounts}]=await Promise.all([
 'placement595/night601/runtime','placement/environment','operations-cover/catalog','operations-alliance/selfselect-catalog-v83',
 'operations-alliance/selfselect-client-data','operations-cover/observation','operations-alliance/index-v199',
 'operations-alliance/index-v138','operations-alliance/emergency-v138','operations-alliance/deployment-controller-v26',
 'operations-alliance/gain-window556','operations-alliance/capacity-v129','operations-shared-v199/bench-order',
 'operations-shared-v199/confirmed-bench','operations-alliance/catalog','value389/roster','value389/tempo395-budget',
 'placement/public-study378','tempo385/compare560','value389/overnight455/seat-rescue455','placement595/night601/public',
 'placement/deployment','placement/boss-environment','operations-alliance/membership'].map(load));
const {combinedDemand,humanProfile}=await import('./preference.mjs');
const base=loadCatalog(),actors=new Map(),channel=workerData.port,wait=new Int32Array(new SharedArrayBuffer(4));
const placer=await openPlacer({python:workerData.python});
if(network!==spec.weights)throw Error('布阵权重版本不一致');
let serial=0;
// Only a worker thread may wait synchronously. Never expose a Match or RNG to policy code.
function request(job,method,arg={}){
 const id=++serial,until=Date.now()+10000;channel.postMessage({job,id,method,arg});
 do{
  const reply=receiveMessageOnPort(channel)?.message;
  if(reply?.id===id){if(reply.error)throw Error(reply.error);return reply.value}
  Atomics.wait(wait,0,0,1);
 }while(Date.now()<until);
 throw Error('游戏接口超时');
}
function rebind(s,uids){
 const all=[...s.roster,...s.bench],lookup=new Map(all.map(p=>[p.uid,p]));
 if(uids.some(uid=>!lookup.has(uid)))throw Error('选人后名单已变化');
 return {...s,roster:uids.map(uid=>lookup.get(uid)),bench:all.filter(p=>!uids.includes(p.uid)),retainedOwnDeployment:undefined};
}
function joint(snapshot,uids,route){
 const {args,seat:i}=snapshot,team=args.team.slice();
 team[i]={...rebind(team[i],uids),route};
 const view=publicBoss378({...args,team});
 const fixedBoards=team.map((q,j)=>{
  if(j===i)return null;
  const dep=completeDeployment(bossSeatScenario(view,j),q.publicDeployment.operators,{mode:'none'});
  const used=new Set();
  for(const t of q.publicSummons||[]){
   const k=dep.summons.findIndex((v,n)=>!used.has(n)&&v.tokenId===t.tokenId);
   if(k>=0){used.add(k);Object.assign(dep.summons[k],{key:t.key,dir:t.dir})}
  }
  return dep;
 });
 return {...view,focusSeat:i,fixedBoards};
}
async function run(msg){
 const started=performance.now(),job=msg.id,rpc=(k,arg)=>request(job,k,arg),manual=msg.kind==='human';
 const left=()=>Math.max(0,msg.totalTimeMs-(performance.now()-started)-200);
 let latest=rpc('observe');
 const visibleOwn=()=>({...latest.private,layers:Object.fromEntries((latest.private.bonds||[]).map(b=>[b.id||b.bondId,b.layers||0]))});
 const pub=latest.public,t=pub.round,boss=t>=(pub.bossRound??14),hidden=t===(pub.hiddenRound??15);
 const report={model:network,v1:spec.version,round:t,manual,actions:0};
 const c=withSelfSelect(base,data,latest.private.diy||{}),observe=()=>observeVisible(latest,c,{playerId:msg.playerId});
 const send=a=>{const r=rpc('act',{action:a});latest=r.frames;report.actions++;return r.result};
 let actor,demand,race,profile=msg.config?.cover||manual?humanProfile(visibleOwn()):msg.config;
 let uids=latest.private.board.filter(x=>x.kind==='chess').map(x=>x.uid);
 const candidate=deployment=>post('candidate',{job,uids,deployment});
 const inputs=seat=>({seat,profile,preview:latest.private.nextEnemies,factions:boss?pub.factions:null});
 const configure=()=>{
  process.env.STRONGHOLD_KAZ549=profile.branch==='emperor'?'1':'0';
  process.env.STRONGHOLD_YAN550=profile.branch==='duyaoye'?'1':'0';
 };
 configure();
 if(!manual){
  const key=msg.match+':'+msg.playerId;
  actor=actors.get(key);
  if(!actor){
   const create=msg.config.emergency?createEmergencyActor:msg.config.cover?k0:createAllianceActor;
   actor=create({...actorOptions(msg.config),rng:Math.random});actors.set(key,actor);
  }
  const clientData=selfSelectClientData(data,c),observeFrames=()=>latest;
  const dc=createDeploymentController({observeFrames,send,clientData,rng:Math.random});
  const port={observe,async act(a,{observationId}={}){
   const before=observe();if(before.observationId!==observationId)throw Error('运营观察过期');
   const r=send(a),after=observe();
   return {before,after,nativeResult:r?.error?{ok:false,code:r.error,detail:r.detail}:{ok:true}}
  }};
  const prep=prepPort556(port,c,a=>!send(a)?.error);
  const benchOrder=createBenchOrder(c,observe,send);
  async function clearTemp(park=false){
   for(let n=0;n<80;n++){
    const o=observe(),piece=o.own.temp.find(Boolean);if(!piece)return;
    const idx=o.own.hand.findIndex(x=>!x);
    if(idx>=0){if(send({t:'g.move',uid:piece.uid,to:{area:'hand',idx}})?.error)throw Error('临时区移动失败');continue}
    if(park&&dc.releaseBenchSummons())continue;
    if(o.own.temp.filter(Boolean).every(x=>x.kind==='token'))return;
    const decision=await actor.capacityAction?.(o,c);
    if(!decision)throw Error('无获批的腾位操作');
    const result=await port.act(decision.action??decision,{observationId:o.observationId});
    if(!result.nativeResult.ok)throw Error('无法腾出位置');
   }
   throw Error('腾位超出步数限制');
  }
  const op=await actor.runPrep({port:prep,catalog:c,benchOrder,timeLimitMs:msg.operationsMs,originalTimeLimitMs:3500,
   rng:Math.random,fillBoard:capacityAwareFillV129({controller:dc,observeFrames,clientData}),
   resolveCapacity:()=>clearTemp(true),releaseBenchSummons:options=>dc.releaseBenchSummons(options),onTrace:()=>{}});
  Object.assign(report,{policy:actor.version,stop:op.stopReason||op.reason,prepMs:op.elapsedMs});
  dc.retireSummons();await clearTemp();dc.fillBoard();
  const o=observe();
  demand=op.placementRequest?.demand;
  let ids=await actor.selectLineup?.(o,c,demand)??op.selectedUids;
  if(!ids?.length)ids=dc.selectLineup().uids;
  if(!ids.length)return {...report,empty:true};
  if(!boss&&demand?.weights?.value389){
    const live=latest.private,snapshot=rpc('scenario',{uids:ids});
    const visible={round:t,stageId:pub.stageId,publicView:()=>pub,studyRosterSurvivalGate:true,preview:us=>rebind(snapshot,us)};
    const ps={...live,layers:snapshot.layers,board:new Map(live.board.map(p=>[p.row+','+p.col,p])),privateView:()=>live};
    ids=selectValueRoster(visible,ps,c,ids,demand,op.assessment?.components?.foundation196?.alternatives);
    report.rosterScreen=true;
  }
  if(boss&&!msg.config.cover){
   const cc=routeCatalog(c),menu=candidates(o,cc,profile.branch,ids);
   const carry=o.own.board.concat(o.own.hand).some(u=>u&&ids.includes(u.uid)&&['赤刃明霄陈','克莱门莎','玛恩纳'].includes(cc.chess[u.id]?.canonicalFullName));
   const snap=rpc('bossScenario');
   // V1's substitution tournament is single-seat only. In a joint fight keep partners fixed.
   if(snap.args.team.length===1&&(menu.length||carry||menu.reserve589?.length)&&left()>roundBudget(t,1)+500){
    const start=performance.now(),view=joint(snap,ids,profile.route);
    const wave=template({modeId:pub.modeId,round:t,bossId:view.bossId,factions:pub.factions,preview:o.own.nextEnemies});
    race=await compete(wave?{...view,waves:[wave],public601:true}:view,menu,start,async(v,budget)=>{
     const p=await placer.plan(inputs(v),{budget});
     return {deployments:[p.deployment],simulations:p.stats.calls};
    });
    ids=race.detail.seats;
    report.contest={proposed:race.detail.proposed,chosen:race.detail.chosen,samples:race.samples,reason:race.detail.reason};
   }
  }
  const selection=dc.selectLineup(ids);uids=selection.uids;
  const deadline=performance.now()+Math.min(left(),Math.max(0,msg.operationsMs-(op.elapsedMs||0)));
  if(op.settleFinalBench&&hidden&&uids.length&&uids.length===new Set(ids).size&&!op.pending&&!op.degradation&&performance.now()<deadline){
   report.finalSpend=await settleConfirmedBench({port:prep,catalog:routeCatalog(c),field:uids,deadline,maxActions:64,
      realizeField:()=>dc.applyOperators(selection.initial),onStep:()=>{}});
  }
  if(demand?.route==='kazimierz'&&demand.weights?.value389){
   const indom=memberCounts(observe(),c,uids).indomShip;
   demand={...demand,gravelSacrifice:!boss&&!!indom?.active&&demand.weights.bonds.indomShip>0};
  }
  dc.retireSummons();dc.applyOperators(selection.initial);
  benchOrder.finish(deadline);
  if(msg.config.cover){profile=humanProfile(visibleOwn());configure()}
 }
 if(!uids.length)throw Error('没有可重布的干员');
 let scene;
 if(boss){
  scene=joint(rpc('bossScenario'),uids,profile.route);
  if(race){
   const plans=bindSeatPlan(scene,race.plan);
   if(!plans)throw Error('首领名单变更，拒绝套用旧阵');
   candidate(plans[0]);return report;
  }
 }else{
  scene=rpc('scenario',{uids});
  if(manual||!demand?.weights?.value389)demand=combinedDemand({own:visibleOwn(),public:latest.public},profile,msg.bias);
  scene.midCoverDemand=demand;scene.weights=demand.weights;
  report.healthFactor=demand.healthFactor??1;
 }
 const budget=Math.floor(Math.min(left(),rpc('placementBudget'),manual?msg.budgetMs:roundBudget(t,1)));
 if(budget<50)throw Error('休整时间不足');
 const result=await placer.plan(inputs(scene),{budget,opts:{manual,initial:candidate}});
 candidate(result.deployment);report.placement=result.stats;
 return report;
}
post('ready',{model:network});
parentPort.on('message',async msg=>{
 if(msg.type==='forget'){for(const k of actors.keys())if(k.startsWith(msg.match+':'))actors.delete(k);return}
 if(msg.type!=='run')return;
 try{post('done',{job:msg.id,summary:await run(msg)})}
 catch(e){post('done',{job:msg.id,error:e.stack||e.message})}
});
