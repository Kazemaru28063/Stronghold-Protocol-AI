import {bossSkillOpportunities} from './boss-skill-opportunity-v138.mjs';
import {extraDamage} from './selfselect-kits.mjs';
import {data,prepare,applyLayout,defaultLayout,dirs} from './environment.mjs';
import {bossSeatScenario} from './boss-environment.mjs';
import {nativeProfileBattle} from './boss-preview.mjs';
import {bodyKeys} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/body.js';
import {problem} from './relations.mjs';
import {frontlineProblem} from './frontline.mjs';
import {devourGraph} from './engagement.mjs';
import {swallowingTree,terminalRanking} from './placement-doctrine.mjs';
import {bardContexts,inspirePlan} from './bard-support.mjs';
import {bossSpatialRisk} from './boss-mechanics.mjs';
import {siracusaAddition} from './covenant-guidance.mjs';
import {bountySpawns} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
const xy=k=>k.split(',').map(Number),distance=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const own=k=>{const [r,c]=xy(k);return r>=9&&r<=12&&c>=2&&c<=10;};
export const bossEscortFire=(r,key,flying)=>((!flying||r.baseAir)&&r.initial.has(key)?r.offDps*(1-r.uptime):0)+((!flying||r.skillAir)&&r.active.has(key)?r.onDps*r.uptime:0)+extraDamage(r,key,{fly:flying})*(1-r.uptime)+extraDamage(r,key,{skill:true,fly:flying})*r.uptime;

export function projectBossSeat(s,i){
 const x=bossSeatScenario(s,i),right=i%2===1,map=([r,c])=>[r+7,right?20-c:c],stage=data.stages[s.stageId];
 const wave=structuredClone(x.bossWave);wave.timeLimit=240;
 if(s.team.slice(Math.floor(i/2)*2,Math.floor(i/2)*2+2).some(p=>p.bountyCards?.length)){
  const e=prepare(x);try{
   for(let j=Math.floor(i/2)*2;j<Math.min(s.team.length,Math.floor(i/2)*2+2);j++){
    const bs=(s.team[j].bountyCards||[]).map((id,k)=>({id:'planning:'+j+':'+k,card:data.choices.cards.bounty.find(c=>c.effectId===(id.effectId||id)),roundsLeft:99}));
    wave.spawns.push(...bountySpawns(e.m.gd,s.round,x.bossWave,bs,'p'+j,{side:j%2?'R':'L',solo:e.m.isSolo}));
   }
  }finally{e.dispose();}
 }
 wave.routes=wave.routes.map(rt=>({...rt,start:map(rt.start),end:map(rt.end),checkpoints:(rt.checkpoints||[]).map(map)}));
 const paths={};for(const [key,path] of Object.entries(stage.groundPathsWithDevices||stage.groundPaths||{})){
  const [a,b]=key.split('->').map(k=>k.split(',').map(Number));paths[map(a).join(',')+'->'+map(b).join(',')]=path.map(map);
 }
 return {...x,wave,planningStage:{...stage,groundPaths:paths,groundPathsWithDevices:paths}};
}

// Boss and part hit rectangles are read from the native spawn, not reduced to a
// centre tile. Mobile leaders keep their actual path; fixed leaders add dwell.
export function bossProblem(s,seat,base=null,{runtimeHarmony=process.env.STRONGHOLD_OPS558==='1',neutralHaste=false}={}){
 const x=projectBossSeat(s,seat);base=base||defaultLayout(x);const p=problem(x,base),e=prepare(x);
 let targets=[],nativeBonds=null;
 try{
  applyLayout(e,base);nativeBonds=structuredClone(e.ps.bonds);const b=nativeProfileBattle(e);b.start();
  // Some native leaders enter at 0.1 or 1 s. Sampling only the first tick
  // silently erased their whole hit area and made every boss-DPS prior zero.
  // Later timed parts are reinforcements, not initial deployment. Waiting for
  // all of them could sample at 110 s, after a fast roster already killed the
  // leader, or replace its initial profile with a later combat state.
  const firstBossSpawn=Math.min(...x.bossWave.spawns.filter(sp=>sp.tag==='boss').map(sp=>sp.time||0));
  if(!Number.isFinite(firstBossSpawn))throw Error('Native wave has no scheduled leader: '+s.bossId);
  while(b.time<=firstBossSpawn+b.dt&&!b.finished)b.step();
  if(!b.enemies.some(t=>t.isBoss))throw Error('Native leader profile was not spawned: '+s.bossId);
  targets=b.enemies.filter(t=>t.isBoss||t.tag==='part').map(t=>{
   const toOwn=([r,c])=>[r+7,seat%2?20-c:c].join(','),initial=bodyKeys(t).map(k=>toOwn([Math.floor(k/21),k%21])),samples=[];
   if(t.s.flags.noMove)samples.push({keys:initial,weight:1});
   else{
    let from=[Math.round(t.y),Math.round(t.x)];
    for(const leg of t.route?.legs||[]){
     if(leg.t==='move'){
      const path=b.grid.findPath(...from,leg.r,leg.c)||[from,[leg.r,leg.c]];
      for(const p of path)samples.push({keys:[toOwn(p)],weight:1/Math.max(.05,t.s.moveSpeed*.5)});from=[leg.r,leg.c];
     }else if(leg.t==='wait')samples.push({keys:[toOwn(from)],weight:Math.min(240,leg.s||0)});
    }
    if(!samples.length)samples.push({keys:initial,weight:1});
   }
   return {name:t.name,id:t.defId,boss:!!t.isBoss,profileTime:b.time,stationary:!!t.s.flags.noMove,samples,
   keys:bodyKeys(t).map(k=>{const r=Math.floor(k/21),c=k%21;return [r+7,seat%2?20-c:c].join(',');}),
   center:[t.y+7,seat%2?20-t.x:t.x],stats:{...t.s},flying:t.isFlying};});
 }finally{e.dispose();}
 const nativeModel=p.model,escort=nativeModel.routes.filter(rt=>!rt.enemies?.every(e=>data.bosses[s.bossId]?.enemyKey===e.key||s.waves[Math.floor(seat/2)].spawns.some(sp=>sp.tag==='part'&&sp.enemyKey===e.key)));
 const leader=targets.find(t=>t.boss),body=leader?.keys.filter(own)||[];
 // A stationary hit rectangle is one real leader, not ten fictional 40k-HP
 // enemies. This occupancy descriptor only guides construction; it never adds
 // a spawn or changes the native shared pool/escort wave.
 const routes=leader?.stationary&&body.length?[...escort,{id:'native-leader-hit-area',n:1,hp:Math.max(1,leader.stats.maxHp),fly:!!leader.flying,tiles:body,tileTime:1,dwell:x.bossWave.timeLimit||240,boss:true,occupancyOnly:true,peak6:1,enemies:[]}]:nativeModel.routes;
 p.model={...nativeModel,routes,armor:leader?[{def:leader.stats.def,res:leader.stats.res,w:.8},...nativeModel.armor.map(a=>({...a,w:a.w*.2}))]:nativeModel.armor};
 // PREP_FIN can still add layers before a boss fight. PREP_START belongs to a
 // possible later round, and IN_BATTLE gains are disabled on the boss field.
 for(const gs of p.gs)for(let i=gs.length-1;i>=0;i--)if(gs[i].eventType==='SERVER_PREP_START')gs.splice(i,1);
 p.summary=layout=>{const st=p.staticGrowth(layout);return {static:st.value,combat:0,battleProxy:0,unknown:st.unknown,relations:st.relations,gains:st.gains};};
 // Opt-in for the workspace runtime. Existing teachers retain their old inputs.
 if(runtimeHarmony&&p.active.includes('egirShip')&&p.active.includes('maniShip'))p.bonds=p.bonds.map(b=>b.includes('maniShip')&&!b.includes('egirShip')?[...b,'egirShip']:b);
 const fp=frontlineProblem(p,{corrected:true,routeMechanics:true,cohesion:true,doctrine:true}),members=p.active.includes('egirShip')?p.bonds.flatMap((b,i)=>b.includes('egirShip')?[i]:[]):[],cache=new Map();
 const rawBases=fp.sources.map(u=>u.base);
 function profilesAt(layout){
  const devour=devourGraph(layout,members,rawBases),availability=layout.map(()=>1);
  let rr=layout.map((pos,i)=>fp.profile(i,pos,fp.auraAt(layout,i),devour[i]));
  const contexts=bardContexts(fp.sources,layout,rr,availability,p,devour);
  // The frozen geometric prior establishes contact before allocating a directional buff.
  if(neutralHaste)for(const ctx of contexts)delete ctx.aspd;
  rr=rr.map((_,i)=>fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],undefined,contexts[i]));
  const support=inspirePlan(fp.sources,layout,rr,availability);
  rr=rr.map((_,i)=>fp.profile(i,layout[i],fp.auraAt(layout,i),devour[i],support.additions[i],contexts[i]));
  // Combat layer gains are disabled in BOSS fights; the active six-member
  // covenant's ordinary-hit true-damage effect is still installed natively.
  rr=siracusaAddition(p,fp.sources,rr);
  if(runtimeHarmony)rr=bossSkillOpportunities(p,rr,layout,targets);
  return {profiles:rr,devour,support};
 }
 function analyze(layout){
  const sig=layout.map(v=>v.key+v.dir).join('|');if(cache.has(sig))return cache.get(sig);
  const {profiles:rr,devour,support}=profilesAt(layout);
  const grid=new Map(),at=k=>{if(!grid.has(k))grid.set(k,{key:k,base:0,skill:0,intensity:0,boss:0,escort:0});return grid.get(k);};
  let bossDps=0,escortFire=0,healing=0,stranded=0,contactRisk=0,spacing=0;
  const unitValues=rr.map((r,i)=>{
   const hit=(range,air)=>targets.filter(t=>(!t.flying||air)&&t.keys.some(k=>range.has(k))),off=hit(r.initial,r.baseAir),on=hit(r.active,r.skillAir);
   const anyBoss=targets.some(t=>t.boss),offBoss=off.some(t=>t.boss),onBoss=on.some(t=>t.boss);
   // Target multiplicity in frontline is useful against escorts; the same boss
   // occupies many cells but is still ONE target and must not be counted 15×.
   const pr=fp.sources[i].pr,multi=pr.allInRange?2.5:pr.hitAllBlocked?Math.min(2.5,Math.max(1,r.block)):Math.max(1,pr.maxTargets||1,pr.splashRadius>0?1.7:1,pr.chain?1.7:1);
   const leaderSamples=targets.filter(t=>t.boss).flatMap(t=>t.samples.map(p=>({...p,flying:t.flying}))),totalWeight=leaderSamples.reduce((n,p)=>n+p.weight,0)||1;
   const fraction=(range,air)=>leaderSamples.reduce((n,p)=>n+((!p.flying||air)&&p.keys.some(k=>range.has(k))?p.weight:0),0)/totalWeight;
   const offFraction=fraction(r.initial,r.baseAir),onFraction=fraction(r.active,r.skillAir);
   const direct=r.offDps*(1-r.uptime)*offFraction+r.onDps*r.uptime*onFraction,bossValue=direct/multi+leaderSamples.reduce((v,t)=>v+t.weight*Math.max(0,...t.keys.map(k=>extraDamage(r,k,{fly:t.flying})*(1-r.uptime)+extraDamage(r,k,{skill:true,fly:t.flying})*r.uptime)),0)/totalWeight;
   bossDps+=bossValue;
   let coverage=0,road=false;
   for(const rt of escort)for(const [j,key] of rt.tiles.entries()){
    const f=bossEscortFire(r,key,rt.fly);
    coverage+=f*Math.min(5,rt.n)/Math.max(1,rt.tiles.length);const g=at(key);g.intensity+=f;g.escort+=f;
    if(!rt.fly&&key===layout[i].key&&r.block>0){road=true;contactRisk+=rt.n*Math.min(2,r.incoming*3/Math.max(1,r.stats.maxHp));}
   }
   escortFire+=coverage;
   for(const k of r.initial){const g=at(k);g.base+=r.offDps;}
   for(const k of r.active){const g=at(k);g.skill+=r.onDps;}
   for(const t of targets)if(t.boss)for(const k of t.keys){const g=at(k);g.boss+=bossValue/Math.max(1,t.keys.length);g.intensity+=bossValue/Math.max(1,t.keys.length);}
   return {name:r.name,key:layout[i].key,dir:layout[i].dir,offDps:r.offDps,onDps:r.onDps,bossDps:bossValue,escortValue:coverage,firstReady:r.firstReady,uptime:r.uptime,bossTrigger:r.bossTrigger,triggerOpportunity:r.triggerOpportunity,
    baseRange:[...r.initial],skillRange:[...r.active],baseAir:r.baseAir,skillAir:r.skillAir,block:r.block,skillBlock:r.skillBlock,noHeal:r.noHeal,devour:devour[i],road,procDps:r.procDps,procWindow:r.procWindow,
    unreachableBoss:anyBoss&&r.dps>200&&!offFraction&&!onFraction,stats:r.stats,skillId:r.skillId,selfSelect:r.selfSelect,extraOff:r.extraOff?{ground:[...r.extraOff.ground],air:[...r.extraOff.air]}:null,extraOn:r.extraOn?{ground:[...r.extraOn.ground],air:[...r.extraOn.air]}:null,callbackControlRange:[...r.callbackControlRange||[]],};
  });
  const links=[];
  for(let j=0;j<rr.length;j++){
   let covered=0;for(let i=0;i<rr.length;i++)if(i!==j){
    const r=rr[j],target=rr[i],weight=1+Math.min(4,unitValues[i].bossDps/1000)+(unitValues[i].road?2:0);
    for(const phase of r.healPhases||[])if((phase.global||phase.grid.has(layout[i].key))&&(phase.kind==='regen'||!target.noHeal)){
     const rate=phase.rate*phase.weight;healing+=Math.min(1500,rate)*weight;covered+=rate;links.push({source:j,target:i,kind:phase.kind,amount:rate,valueSign:1});
    }
   }
   if((rr[j].healer||rr[j].regen)>0&&covered<1)stranded++;
  }
  for(let i=0;i<rr.length;i++)for(let j=i+1;j<rr.length;j++)if(distance(layout[i].key,layout[j].key)<=1.5)spacing+=1+Math.min(2,(unitValues[i].bossDps+unitValues[j].bossDps)/2000);
  const tree=swallowingTree(layout,members),warnings=[],bossRisk=bossSpatialRisk(s.bossId,layout,rr,unitValues,targets,links);
  warnings.push(...bossRisk.warnings);
  if(stranded)warnings.push('存在缺少实际队友覆盖的医疗／回复位置');
  if(unitValues.some(u=>u.unreachableBoss))warnings.push('有输出干员常态及技能范围均未覆盖初始领袖受击区；可能在处理护航怪，请核对实测');
  const prep=p.staticGrowth(layout),prepValue=Object.entries(prep.gains).reduce((n,[id,v])=>n+v*(x.weights.bonds?.[id]??1),0);
  const value=8*Math.log1p(bossDps)+3*Math.log1p(escortFire)+2*Math.log1p(healing)+prepValue*.1-stranded*8-contactRisk*.5-bossRisk.penalty*.8;
  const out={calculationVersion:'boss-fields-4',routeGeometry:p.model.routes.map(r=>({id:r.id,start:r.start,end:r.end,fly:r.fly,routeIndices:r.routeIndices,polyline:r.polyline,tiles:r.tiles})),value,bossDps,escortFire,healing:{links,useful:healing,harmful:0,coverage:[]},stranded,spacing,contactRisk,
   grid:[...grid.values()].filter(g=>own(g.key)),units:unitValues,targets,tree,warnings,support,bossRisk,
   relations:[...prep.relations,...tree.edges.map(([source,target])=>({source,target,type:'devour',gain:0}))],gains:prep.gains,static:prep.value,lanePressure:p.model.lanePressure,
   bossContext:{bossId:s.bossId,kind:s.kind,seat,side:seat%2?'R':'L',targeting:'Native leader/part mechanics determine damage and aggro; these fields are proposal estimates.',layerGainsEnabled:false},
   limitation:'Boss proposal estimate, actual body hit rectangles and native full fight. No in-battle layer reward. Initial boss coverage is not a guarantee of late-phase coverage.'};
  cache.set(sig,out);if(cache.size>3000)cache.clear();return out;
 }
 // Single connected tree is invariant. For a single-target leader, the most
 // efficient receiver can differ from an ordinary crowd terminal.
 const ep={p,fp,members,nativeBonds,doctrine:true,cohesion:true,profilesAt:l=>profilesAt(l).profiles,analyze,score:l=>swallowingTree(l,members).valid?analyze(l).value:-Infinity};
 ep.admissible=l=>swallowingTree(l,members).valid;ep.contract=l=>({...swallowingTree(l,members),terminalOkay:ep.admissible(l),ranking:terminalRanking(ep,l)});
 return ep;
}
