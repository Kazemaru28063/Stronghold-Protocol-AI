// Additional solo contenders on the original clock. Every candidate gets the
// same independent public confirmation panel. The incumbent wins all ties.
import {Worker,workerData,parentPort} from 'node:worker_threads';
import {freemem} from 'node:os';
import {createHash} from 'node:crypto';
import {teamWindow,damageSides} from '../operations-alliance/terminal-fit560.mjs';
import {makeBossScenario,bossSeatScenario,evaluateBoss,prepareBossTeam} from '../placement/boss-environment.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {legalChoices} from '../placement/environment.mjs';
import {enforceSiracusaPartner} from '../placement/siracusa-partner.mjs';

export function secondSeatMenu(o,c,branch,ids){
 if(branch!=='duyaoye')return [];
 const w=teamWindow(o,c,branch,ids,undefined,1);
 if(!w||w.before.filter(u=>u.n==='塞雷娅').length!==2)return [];
 const out=[],seen=new Set();
 for(const team of w.nearby(true)){
  const i=team.findIndex((u,j)=>u.uid!==ids[j]);
  if(i<0||w.before[i].n!=='塞雷娅'||team[i].r.zone==='temp'||!w.viable(team)||
     damageSides.some(b=>w.count(w.before,b)>=3&&w.count(team,b)<3))continue;
  const p=team[i],key=p.uid+':'+w.before[i].uid;
  if(seen.has(key))continue;
  seen.add(key);
  const grade=damageSides.some(b=>w.count(team,b)>=3&&w.count(w.before,b)<3)?3:
   w.natural(team)>w.natural(w.before)?2:Number(team.filter(u=>u.n===p.n).length===1);
  out.push({seats:team.map(u=>u.uid),priority:grade*20+p.tier+Number(p.g)*4,change:i,name:p.n});
 }
 return out.sort((a,b)=>b.priority-a.priority||a.change-b.change);
}
const sig=p=>JSON.stringify([p.seats,p.deployment.operators,p.deployment.summons]);
function teamFor(v,seats){
 const a=v.team[0],all=[...a.roster,...a.bench];
 return {...v,team:[{...a,roster:seats.map(id=>all.find(u=>u.uid===id)),bench:all.filter(u=>!seats.includes(u.uid))}]};
}
function choices(v){
 const e=prepareBossTeam(v);try{return v.team[0].roster.map((_,i)=>new Set(legalChoices(e.own[0],i)))}finally{e.dispose()}
}
function* alternatives(view,base,reserve,lane){
 const u=view.team[0].roster,raw=base.deployment.operators,allowed=choices(view);
 const sc=bossSeatScenario(view,0),swaps=[],turn=[];
 const priority=i=>['夕','赤刃明霄陈','玛恩纳','远牙','凛御银灰','烛煌','克莱门莎'].includes(u[i].name)?2:Number(u[i].id.endsWith('_b'));
 for(let i=0;i<u.length;i++){
  for(let j=i+1;j<u.length;j++)if(allowed[i].has(raw[j].key)&&allowed[j].has(raw[i].key))swaps.push([i,j]);
  for(const dir of ['LEFT','RIGHT','UP','DOWN'])if(dir!==raw[i].dir)turn.push([i,dir]);
 }
 swaps.sort(([a,b],[c,d])=>priority(c)+priority(d)-priority(a)-priority(b));
 turn.sort(([a],[b])=>priority(b)-priority(a));
 if(lane===1)for(const q of reserve.slice(0,10)){
  const s=teamFor(view,q.seats),j=q.change,op=structuredClone(raw);
  const used=new Set(op.filter((_,k)=>k!==j).map(x=>x.key));
  const here=raw[j].key.split(',').map(Number);
  const cost=a=>a.split(',').reduce((r,x,i)=>r+Math.abs(+x-here[i]),0);
  const free=[...choices(s)[j]].filter(k=>!used.has(k)).sort((a,b)=>cost(a)-cost(b));
  if(!free.length)continue;
  op[j]={key:free[0],dir:'RIGHT'};
  const scene=bossSeatScenario(s,0),p=completeDeployment(scene,op,{mode:'repair',previous:base.deployment});
  yield {seats:q.seats,chosen:-1,geometry:['reserve',q.name,j],deployment:q.menu590?p:enforceSiracusaPartner(scene,p,'yan').deployment};
 }
 for(let k=0;k<Math.max(turn.length,swaps.length);k++){
  const [i,j]=(lane===1?turn:swaps)[k]??[];
  if(i==null)continue;
  const op=structuredClone(raw);
  if(lane===1)op[i].dir=j;else [op[i].key,op[j].key]=[op[j].key,op[i].key];
  yield {seats:base.seats,chosen:0,geometry:[lane===1?'face':'switch',i,j],deployment:completeDeployment(sc,op,{mode:'repair',previous:base.deployment})};
 }
}
const wins=a=>a.filter(q=>q[0]).length;
function sample(view){
 const seed=createHash('sha256').update(JSON.stringify([view.stageId,view.bossId,view.round,view.team[0].layers,'extra589'])).digest().readUInt32LE();
 let calls=0;
 const draw=(q,i)=>{
  const s=teamFor(view,q.seats);
  const scene=makeBossScenario({...s,waveSeed:(seed^Math.imul(981233,i+1))>>>0});
  const r=evaluateBoss(scene,[q.deployment],(seed+Math.imul(913181,i+1))>>>0);
  calls++;return [r.victory&&r.lpRemaining>0,r.lpRemaining,r.time,r.damageFraction,r.bossDps];
 };
 const confirm=q=>[2,3,4,5].map(i=>draw(q,i));
 return {draw,confirm,count:()=>calls};
}
const order=(a,b)=>wins(b.screen)-wins(a.screen)||b.screen[0][1]-a.screen[0][1]||b.screen[0][4]-a.screen[0][4];
// Trial 590. Keep two parents even when both are losing. A station
// that buys time can become useful after another operator moves.
function jointScout({view,base,reserve},lane){
 const c=sample(view),seen=new Set(),rules=new Map(),confirmed=new Set();
 const seed=createHash('sha256').update(JSON.stringify([view.stageId,view.bossId,base.seats,lane])).digest().readUInt32LE();
 let state=seed,record=0;
 const pick=a=>a[Math.floor(((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)*a.length)];
 const dirs=['LEFT','DOWN','RIGHT','UP'];
 const total=(q,k)=>q.screen.reduce((s,v)=>s+v[k],0)/q.screen.length;
 const compare=(a,b)=>wins(b.screen)/b.screen.length-wins(a.screen)/a.screen.length||
  total(b,1)-total(a,1)||total(b,3)-total(a,3)||total(b,4)-total(a,4);
 function draft(parent,type){
  const k=parent.seats.join(',');
  if(!rules.has(k)){
   const v=teamFor(view,parent.seats);
   rules.set(k,{allow:choices(v).map(x=>[...x]),scene:bossSeatScenario(v,0)});
  }
  const {allow,scene}=rules.get(k),op=structuredClone(parent.deployment.operators);
  const i=pick(op.map((_,j)=>j)),m=op[i],key=m.key;
  if(type===0){
   const other=op.map((_,j)=>j).filter(j=>i!==j&&allow[j].includes(key)&&allow[i].includes(op[j].key));
   if(!other.length)return;
   const j=pick(other);m.key=op[j].key;op[j].key=key;
  }else{
   if(type!==1){
    const empty=allow[i].filter(q=>!op.some(z=>z.key===q));
    if(!empty.length)return;
    m.key=pick(empty);
   }
   if(type!==2)m.dir=pick(dirs.filter(z=>z!==m.dir));
  }
  const id=k+JSON.stringify(op);if(seen.has(id))return;
  seen.add(id);
  return {seats:parent.seats,chosen:parent.chosen,geometry:['joint',...(parent.geometry??[]).slice(-9),i,m.key,m.dir],
   deployment:completeDeployment(scene,op,{mode:'repair',previous:parent.deployment})};
 }
 const parents=[{...base,screen:[c.draw(base,0),c.draw(base,1)]}];
 const opening=alternatives(view,base,reserve,lane);
 for(let generation=0;generation<18;generation++){
  const next=[];
  for(let i=0;i<48&&next.length<7;i++){
   const ready=generation<3&&i<3?opening.next().value:null;
   const proposal=ready??draft(parents[i%parents.length],(i+generation+lane)%4);
   if(proposal)next.push({...proposal,screen:[c.draw(proposal,0)]});
  }
  next.sort(compare);const top=next.slice(0,3);
  for(const q of top)q.screen.push(c.draw(q,1));
  const pool=parents.concat(top).sort(compare);
  parents.splice(0,parents.length,...pool.slice(0,3));
  for(const q of parents){
   const id=sig(q);if(!wins(q.screen)||confirmed.has(id)||id===sig(base))continue;
   confirmed.add(id);const score=c.confirm(q);
   if(wins(score)>record){record=wins(score);parentPort.postMessage({best:{...q,score},calls:c.count()})}
   break;
  }
  if(record===4)break;
 }
 parentPort.postMessage({done:true,calls:c.count()});
}
function scout({view,base,reserve},lane){
 if(process.env.SP_JOINT590==='1')return jointScout({view,base,reserve},lane);
 const c=sample(view);
 let batch=[],best=0;
 const test=()=>{
  if(!batch.length)return;
  const top=batch.sort(order).slice(0,2);
  for(const p of top)p.screen.push(c.draw(p,1));
  const q=top.sort(order)[0];batch=[];
  if(!wins(q.screen))return;
  const score=c.confirm(q);
  if(wins(score)>best){best=wins(score);parentPort.postMessage({best:{...q,score},calls:c.count()})}
 };
 for(const p of alternatives(view,base,reserve,lane)){
  batch.push({...p,screen:[c.draw(p,0)]});
  if(batch.length===6)test();
  if(best===4)break;
 }
 if(best<4)test();
 parentPort.postMessage({done:true,calls:c.count()});
}
if(workerData?.review589){
 let ctx;
 parentPort.on('message',m=>{
  try{
   if(workerData.review589==='judge'){
    ctx??=sample(m.view);
    const score=ctx.confirm(m.incumbent);
    parentPort.postMessage({ref:m.key,score,calls:ctx.count()});
   }else scout(m,workerData.lane);
  }catch(e){parentPort.postMessage({error:e.stack,done:true})}
 });
}
export function eligible589(score,other){
 return score?.length===4&&other?.length===4&&wins(other)>=3&&wins(other)>=wins(score)+2;
}
export function sidePanel589(view,reserve,start,budget){
 if(view.team.length!==1||freemem()<4.6*2**30)return;
 const pool=[],deadline=start+budget-70,marks=new Map(),calls=[0,0,0],errors=[];
 let baseSent=false,scouted=0,best,last=null,next=null,waiter=null;
 const open=(lane)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{review589:lane===2?'judge':'scout',lane}});
  pool.push(w);
  w.on('error',e=>{errors.push(e.message)});
  w.on('message',m=>{
   calls[lane]=m.calls??calls[lane];
   if(m.error)errors.push(m.error);
   if(m.ref){marks.set(m.ref,m.score);last=null;if(next)judge(next)}
   if(m.done&&lane!==2)scouted++;
   if(m.best&&(!best||wins(m.best.score)>wins(best.score)))best=m.best;
   waiter?.();
  });
 };
 function judge(incumbent){
  const key=sig(incumbent);
  next=null;if(marks.has(key)||last===key)return;
  if(last){next=incumbent;return}
  last=key;pool[2].postMessage({view,key,incumbent});
 }
 function progress(m,force=false){
  if(baseSent||!m.deployments?.length||(!force&&performance.now()-start<budget*.31))return;
  baseSent=true;
  const base={seats:view.team[0].roster.map(u=>u.uid),deployment:m.deployments[0]};
  for(const w of pool.slice(0,2))w.postMessage({view,base,reserve});
  judge(base);
 }
 async function decide(result){
  judge(result);
  const id=sig(result);
  const till=Math.max(0,deadline-performance.now());
  if(till>2)await new Promise(resolve=>{
   const timer=setTimeout(resolve,till);
   waiter=()=>{if(marks.has(id)&&(wins(marks.get(id))>=3||scouted===2||best&&wins(best.score)===4)){clearTimeout(timer);resolve()}};
   waiter();
  });
  const reference=marks.get(id),accepted=eligible589(reference,best?.score);
  const review589={prior:accepted?{seats:result.seats,deployment:result.deployment}:undefined,reference,challenger:best?.score,geometry:best?.geometry,calls,errors,accepted:Boolean(accepted)};
  return {...result,...(accepted?best:null),review589};
 }
 try{for(let i=0;i<3;i++)open(i)}
 catch(e){for(const w of pool)void w.terminate();return}
 return {progress,judge,decide,close:()=>{for(const w of pool)void w.terminate()}};
}
