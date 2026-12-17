import {fileURLToPath} from 'node:url';
import {bossSnapshot} from './boss-snapshot.mjs';
import {pluginDraftOrder} from './team-draft.mjs';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {Worker,MessageChannel} from 'node:worker_threads';
import {ROUTES,validConfig,budgetFor,automaticPlacementBudget,ECONOMY_ACTIONS,MUTATIONS} from './config.mjs';
import {choosePluginBand} from './draft.mjs';
import {frames,scenarioWithTemplatePreview as scenario} from './snapshot.mjs';
import {makeExecutor} from './executor.mjs';
const OK={ok:true},fail=detail=>({error:'BAD_TARGET',detail});
export function createPluginMatch(Base,pluginDir,{validateC2S}){
 const settings=()=>JSON.parse(fs.readFileSync(path.join(pluginDir,'config.json'),'utf8'));
 let serial=0;const pools=new Map(),active=new Map();
 function log(row){const file=path.join(pluginDir,'logs','events.jsonl');fs.mkdirSync(path.dirname(file),{recursive:true});if(fs.existsSync(file)&&fs.statSync(file).size>2*1024*1024){fs.copyFileSync(file,file+'.previous');fs.truncateSync(file,0);}fs.appendFileSync(file,JSON.stringify({time:new Date().toISOString(),...row})+'\n');}
 function refs(){fs.writeFileSync(path.join(pluginDir,`active-${process.pid}.json`),JSON.stringify({pid:process.pid,releases:[...new Set(active.values())]}));}
 function kill(slot){for(const pid of slot.children){try{process.kill(pid);}catch{}}slot.children.clear();slot.worker?.terminate();slot.dead=true;slot.ready=false;}
 function pool(release){if(pools.has(release))return pools.get(release);const p={release,slots:[],queue:[],affinity:new Map(),executor:makeExecutor(release,Base)};pools.set(release,p);return p;}
 function hasRoom(cfg){
  const floor=cfg.reserveGiB??(new Date().getHours()>=22||new Date().getHours()<7?2:6);
  const live=[...pools.values()].flatMap(x=>x.slots).filter(s=>!s.dead);
  return live.length<Math.min(4,cfg.workers||2)&&os.freemem()>(floor+.65)*1024**3;
 }
 function startSlot(p,cfg){
   const ch=new MessageChannel();const slot={children:new Set(),ready:false,task:null,dead:false};p.slots.push(slot);
   slot.worker=new Worker(path.join(p.release,'plugin/worker.mjs'),{workerData:{port:ch.port2,python:cfg.python&&/[\\\\/]/.test(cfg.python)?path.resolve(pluginDir,cfg.python):cfg.python},transferList:[ch.port2],resourceLimits:{maxOldGenerationSizeMb:768}});
   slot.port=ch.port1;slot.port.on('message',r=>{let value,error;const t=slot.task;try{if(!t||t.id!==r.job||!valid(t))throw Error('任务已取消或局面已改变');value=rpc(t,r.method,r.arg);}catch(e){error=e.message;}slot.port.postMessage({id:r.id,value,error});});
   slot.worker.on('message',r=>{if(r.type==='child')slot.children.add(r.pid);if(r.type==='exited')slot.children.delete(r.pid);if(r.type==='ready'){slot.ready=true;log({event:'ready',model:r.model});pump(p);}if(r.type==='candidate'&&slot.task?.id===r.job)slot.task.candidate=r;if(r.type==='done'&&slot.task?.id===r.job){const t=slot.task;slot.task=null;complete(t,r).finally(()=>pump(p));}if(r.type==='progress'&&slot.task?.id===r.job)status(slot.task,r.status);});
   slot.worker.on('error',e=>{if(slot.task)finish(slot.task,'失败',{error:e.message});slot.task=null;kill(slot);for(const t of p.queue)finish(t,'失败',{error:e.message});p.queue=[];log({event:'worker-error',error:e.message});});
   slot.worker.on('exit',code=>{if(!slot.dead){if(slot.task)finish(slot.task,'失败',{error:`worker exit ${code}`});slot.task=null;kill(slot);}});
 }
 function pump(p){
  p.queue=p.queue.filter(t=>!t.cancelled);
  if(!p.queue.length)return;
  const key=t=>t.m.aiMatchId+':'+t.p.playerId;
  let index=-1,slot=p.slots.find(s=>!s.dead&&s.ready&&!s.task&&((index=p.queue.findIndex(t=>!p.affinity.get(key(t))||p.affinity.get(key(t)).dead||p.affinity.get(key(t))===s))>=0));
  if(!slot){if(!p.queue.some(t=>!p.affinity.get(key(t))||p.affinity.get(key(t)).dead))return;const cfg=settings();
   if(p.slots.filter(s=>!s.dead&&!s.ready).length>=p.queue.length)return;
   if(!hasRoom(cfg)){
    if(p.slots.every(s=>s.dead)){
     const pending=p.queue.splice(0);
     for(const t of pending)finish(t,'内存余量不足',{error:'内存余量不足，未启动模型'});
    }
    return;
   }
   startSlot(p,cfg);
   return;
  }
  const t=p.queue.splice(index,1)[0];if(!valid(t)){finish(t,'已过期');return pump(p);}p.affinity.set(key(t),slot);slot.task=t;t.slot=slot;t.started=Date.now();status(t,'计算中');
  const ms=budgetFor(t.m.deadline,t.m.sched.now(),t.requestMs);if(ms<=0){finish(t,'已过期');slot.task=null;return pump(p);}
  t.timer=setTimeout(()=>{if(t.cancelled||slot.task!==t)return;slot.task=null;kill(slot);complete(t,{error:t.candidate?null:'计算超时，保留当前合法布局',summary:{budgetCutoff:true}}).finally(()=>pump(p));},ms+150);
  slot.worker.postMessage({type:'run',id:t.id,match:t.m.aiMatchId,playerId:t.p.playerId,kind:t.kind,config:t.p.aiPlugin,branch:t.p.aiPlugin?.branch||ROUTES[t.p.aiPlugin?.route]?.branch,budgetMs:t.budgetMs,totalTimeMs:ms,operationsMs:t.kind==='human'?0:Math.min(17500,Math.max(500,ms-(t.round>=14?16000:9000))),bias:t.bias});
 }
 function status(t,state){t.state=state;if(!t.p.isBot)t.m.sendTo(t.p.playerId,{t:'m.aiStatus',state,taskId:t.id,release:t.m.aiReleaseName});}
 function stamp(p){return JSON.stringify({board:[...p.board],hand:p.hand,temp:p.temp,layers:p.layers,effects:p.effects,loadout:p.loadout,ops:p.ops});}
 async function complete(t,result){clearTimeout(t.timer);if(t.cancelled)return;try{if(!valid(t))return finish(t,'已过期');if(!result.error&&t.candidate){const execute=await pool(t.m.aiRelease).executor;if(!valid(t))return finish(t,'已过期');status(t,'执行中');const c=t.candidate;if(t.kind==='human'&&(new Set(c.uids).size!==t.roster.size||c.uids.length!==t.roster.size||c.uids.some(id=>!t.roster.has(id))))throw Error('固定名单被改变');execute(t.m,t.p,c.uids,c.deployment,a=>rpc(t,'act',{action:a}).result);}finish(t,result.error?'失败':'已重布',result);}catch(e){finish(t,'执行失败',{error:e.stack});}}
 function partnerStamp(m,p){const group=m.bossGroupOf(p);return JSON.stringify((group?.players||[]).filter(id=>id!==p.playerId).map(id=>{const q=m.players.get(id);return{id,layers:q.layers,units:m._prepBoardUnits(q).map(u=>[u.uid,u.defId,u.x,u.y,u.dir,u.items])};}));}
 function valid(t){return !t.cancelled&&!t.m.ended&&!t.m.disposed&&t.m.phase==='PREP'&&t.m.round===t.round&&t.p.alive&&!t.p.left&&!t.p.ready&&(t.kind!=='human'||t.expected===stamp(t.p)&&(!t.bossPartnerStamp||t.bossPartnerStamp===partnerStamp(t.m,t.p)))&&Date.now()-t.queuedAt<120000&&(!(t.m.deadline>0)||t.m.deadline-t.m.sched.now()>5000);}
 function finish(t,state,detail={}){if(t.cancelled)return;t.cancelled=true;clearTimeout(t.timer);t.m.aiTasks.delete(t.p.playerId);status(t,state);log({event:'task',match:t.m.aiMatchId,player:t.p.playerId,kind:t.kind,bias:t.bias,round:t.round,release:t.m.aiReleaseName,state,ms:t.started?Date.now()-t.started:0,queueMs:(t.started??Date.now())-t.queuedAt,error:detail.error?.slice(0,1800),summary:detail.summary});
  if(t.kind!=='human'&&t.m.phase==='PREP'&&t.m.round===t.round&&!t.p.ready&&!t.m.ended){if(detail.error)t.m.broadcast({t:'m.toast',text:`${t.p.name} AI插件本轮未完成：${detail.error.split('\n')[0]}`});if(detail.error&&t.p.personalChoice)t.m.autoPickPersonalChoice(t.p,'random');t.p.resolveTemp();t.p.setReady(true);t.m.flush();}
 }
 function cancel(t,why='已取消'){if(t.cancelled)return;finish(t,why);if(t.slot?.task===t){t.slot.task=null;kill(t.slot);}for(const p of pools.values())pump(p);}
 function rpc(t,method,arg){
  if(method==='observe')return frames(t.m,t.p);
  if(method==='placementBudget'){const left=t.m.deadline>0?t.m.deadline-t.m.sched.now():Infinity;return Math.min(t.budgetMs,t.kind==='human'?Math.max(0,left-5000):automaticPlacementBudget(left));}
  if(method==='bossScenario')return bossSnapshot(t.m,t.p);
  if(method==='scenario')return scenario(t.m,t.p,arg.uids);
  if(method==='applying'){status(t,'执行中');return true;}
  if(method!=='act')throw Error('未知插件请求');
  const a=arg.action,err=validateC2S(a);if(err)throw Error('非法游戏操作');
  if(t.kind==='human'&&a.t!=='g.move')throw Error('真人重布只能移动');
  if(!ECONOMY_ACTIONS.has(a.t))throw Error('插件操作越界');
  if(t.kind==='human'){
   const loc=t.p.find(a.uid),piece=loc?.piece||loc?.p;
   if(!piece||!((piece.kind==='chess'&&t.roster.has(piece.uid))||(piece.kind==='token'&&t.roster.has(piece.ownerUid))))throw Error('真人重布不得更换名单');
  }
  t.m.aiApplying=true;let result;try{result=t.m._handle(t.p,a);t.m.flush();}finally{t.m.aiApplying=false;}
  if(t.kind==='human')t.expected=stamp(t.p);return{result,frames:t.state==='执行中'?null:frames(t.m,t.p)};
 }
 const ticker=setInterval(()=>{for(const p of pools.values()){for(const t of [...p.queue,...p.slots.map(s=>s.task)].filter(Boolean)){if(!t.cancelled&&!valid(t))cancel(t,'已过期');}pump(p);}},300);ticker.unref();
 process.once('exit',()=>{for(const p of pools.values())for(const slot of p.slots)kill(slot);try{fs.unlinkSync(path.join(pluginDir,`active-${process.pid}.json`));}catch{}});
 return class PluginMatch extends Base{
  constructor(opts){
   // Pin the same release as the server, even if the next launch is updated.
   const release=path.resolve(fileURLToPath(new URL('../',import.meta.url))),pointer={release:path.basename(release)};
   const fixedDir=path.join(release,'training/config');
   const fixed=JSON.parse(fs.readFileSync(path.join(fixedDir,'default-loadout.json'),'utf8'));
   const squad=JSON.parse(fs.readFileSync(path.join(release,'research/self-select-squad-2026-12-11.json'),'utf8')).entries,diy=Object.fromEntries(squad.map((x,i)=>[`chess_char_${x.shopTier}_diy${x.slot}_a`,{charId:x.charId,skillIndex:x.skillIndex,uniEquipId:x.moduleId}]));
   const seats=opts.seats.map(s=>s.isBot&&validConfig(s.aiPlugin)?{...s,aiPlugin:{route:s.aiPlugin.route},loadout:fixed.entries,ops:fixed.ops,diy}:s);
   super({...opts,seats});this.aiRelease=release;this.aiReleaseName=pointer.release;this.aiMatchId=`${opts.roomCode}-${opts.matchNo||0}-${++serial}`;this.aiTasks=new Map();active.set(this.aiMatchId,pointer.release);refs();
   const current=pool(release),cfg=settings();
   if(current.slots.every(s=>s.dead)&&hasRoom(cfg))startSlot(current,cfg);
  }
  humansFirst(order){return pluginDraftOrder(this,super.humansFirst(order));}
  startDraftTurn(){if(this.draft){const d=this.draft;d.order=[...d.order.slice(0,d.idx),...pluginDraftOrder(this,d.order.slice(d.idx))];}return super.startDraftTurn();}
  skipBand(ps){const mark=!ps.isBot&&this.phase==='BAND_DRAFT'&&this.draftTurn()===ps.playerId&&(this.draft?.skipsLeft?.[ps.playerId]||0)>0;if(mark){this.aiHumanPassed??=new Set();this.aiHumanPassed.add(ps.playerId);}const out=super.skipBand(ps);if(out?.error&&mark)this.aiHumanPassed.delete(ps.playerId);return out;}
  scheduleBandBot(){
   const ps=this.players.get(this.draftTurn());if(!validConfig(ps?.aiPlugin))return super.scheduleBandBot();
   const token=this._turnToken;this.later(0,()=>{
    if(this.phase!=='BAND_DRAFT'||token!==this._turnToken||this.draftTurn()!==ps.playerId)return;
    const choice=choosePluginBand(this,ps);
    const requested={...ps.aiPlugin},decision={event:'draft',match:this.aiMatchId,player:ps.playerId,requested,setupRevision:this.setupRevision,bannedChess:[...this.bannedChess],reasons:choice?.reasons,availability:choice?.availability};
    if(!choice?.band){
     ps.aiPlugin={requestedRoute:requested.route,route:'mixed',branch:'warfarin',cover:true,emergency:true};
     this.markPublic();log({...decision,effective:ps.aiPlugin,lastResortDraft:true});this._applyBand(ps,this.defaultBand(ps.playerId),{dedupe:true});ps.aiPlugin.bandId=ps.bandId;return;
    }
    ps.aiPlugin=choice.config;
    const label=choice.emergency?'应急战力':choice.config.cover?'坚守助力':ROUTES[choice.config.branch].name;
    ps.name='AI·'+label;
    this.markPublic();
    if(requested.route==='auto'||requested.route!==choice.config.branch||choice.config.cover)
     this.broadcast({t:'m.toast',text:(requested.route==='auto'?'看着办选了':'原玩法不可用，改选')+label});
    log({...decision,effective:choice.config,band:choice.band});
    this._applyBand(ps,choice.band,{dedupe:true});
   });
  }
  scheduleBotPrep(ps,index){if(!validConfig(ps.aiPlugin))return super.scheduleBotPrep(ps,index);if(this.aiTasks.has(ps.playerId))return;this.aiEnqueue(ps,this.round>=this.gd.bossRound?'boss':'bot',20000);}
  aiEnqueue(ps,kind,budgetMs,bias=3){
   if(this.phase!=='PREP'||!ps.alive||ps.ready||ps.left)return fail('只能在未准备的休整阶段重布');
   if(kind==='human'&&(![2000,10000].includes(budgetMs)||!Number.isInteger(bias)||bias<0||bias>6||!ps.privateView().board.some(p=>p.kind==='chess')))return fail('请先上场干员并选择合法档位');
   if(this.aiTasks.has(ps.playerId))return fail('已有请求，先取消');
   if(budgetFor(this.deadline,this.sched.now(),budgetMs)<=0)return fail('距离战斗不足安全时间，忽略请求');
   if([...pools.values()].reduce((n,p)=>n+p.queue.length,0)>=16)return fail('AI服务繁忙，请稍后再试');
   const t={id:++serial,m:this,p:ps,kind,bias,round:this.round,budgetMs,requestMs:kind==='human'?budgetMs+450:45000,queuedAt:Date.now(),expected:stamp(ps),bossPartnerStamp:kind==='human'&&this.round>=this.gd.bossRound?partnerStamp(this,ps):null,roster:new Set(ps.privateView().board.filter(p=>p.kind==='chess').map(p=>p.uid)),cancelled:false};this.aiTasks.set(ps.playerId,t);status(t,'排队中');pool(this.aiRelease).queue.push(t);pump(pool(this.aiRelease));return OK;
  }
  _handle(ps,msg){
   if(msg.t==='g.aiReposition')return this.aiEnqueue(ps,'human',msg.budgetMs,msg.bias);
   if(msg.t==='g.aiCancel'){const t=this.aiTasks.get(ps.playerId);if(t)cancel(t);return OK;}
   if(msg.t==='g.aiStatus'){const t=this.aiTasks.get(ps.playerId);this.sendTo(ps.playerId,{t:'m.aiStatus',state:t?.state||'就绪',taskId:t?.id||null,release:this.aiReleaseName});return OK;}
   if(!this.aiApplying&&MUTATIONS.has(msg.t)){const t=this.aiTasks.get(ps.playerId);if(t)cancel(t,'手动操作，已取消');}
   return super._handle(ps,msg);
  }
  dispose(){for(const t of this.aiTasks?.values()||[])cancel(t,'对局结束');if(this.aiMatchId){active.delete(this.aiMatchId);refs();for(const p of pools.values()){for(const key of p.affinity.keys())if(key.startsWith(this.aiMatchId+':'))p.affinity.delete(key);for(const s of p.slots)if(!s.dead)s.worker.postMessage({type:'forget',match:this.aiMatchId});if(![...active.values()].some(id=>path.join(pluginDir,'releases',id)===p.release)&&!p.queue.some(t=>!t.cancelled)&&!p.slots.some(s=>s.task)){for(const s of p.slots)if(!s.dead)kill(s);pools.delete(p.release);}}}return super.dispose();}
 };
}

