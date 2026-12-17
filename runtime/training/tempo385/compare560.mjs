// Phase 1 uses the normal public boss planner. Phase 2 tests neighbourhoods on
// the same public battlefield, including incumbent. No access to the game RNG.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {teamWindow,damageSides} from '../operations-alliance/terminal-fit560.mjs';
import {roundBudget,timedBoss} from '../value389/tempo395-budget.mjs';
import {sidePanel589,secondSeatMenu} from './challenger589.mjs';
import {addRoles,jointRace} from './role594.mjs';
import {relayStarts,supportStarts} from '../placement/relay588.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {makeBossScenario,bossSeatScenario,evaluateBoss,prepareBossTeam} from '../placement/boss-environment.mjs';
import {legalChoices} from '../placement/environment.mjs';
import {enforceSiracusaPartner} from '../placement/siracusa-partner.mjs';
import {createHash} from 'node:crypto';

export function candidates(o,c,branch,ids){
 const w=teamWindow(o,c,branch,ids);
 if(!w)return [];
 const locked=new Set(ids);
 const normalFire=branch==='duyaoye'&&w.before.some(p=>p.n==='赤刃明霄陈')&&!w.before.some(p=>p.n==='赤刃明霄陈'&&p.g);
 const tech=normalFire?0:w.natural(w.before);
 const jobs=w.jobs, impact=jobs.count(w.before);
 const groups=new Map(),variety=[],sideChoices=[];
 for(const team of w.nearby()){
  if(team===w.before||!w.viable(team))continue;
  const drop=damageSides.filter(b=>w.count(w.before,b)>=3&&w.count(team,b)<3);
  if(drop.some(b=>(o.own.bonds.find(v=>(v.bondId??v.id)===b)?.layers??Infinity)>10))continue;
  if(branch==='duyaoye'&&w.before.some(p=>['夕','溯光星源'].includes(p.n))&&
    team.filter(p=>p.n==='塞雷娅').length<w.before.filter(p=>p.n==='塞雷娅').length)continue;
  const incoming=team.filter(p=>!locked.has(p.uid));
  if(incoming.some(p=>p.r.zone==='temp'||w.before.some(u=>u.n===p.n&&u.g&&!p.g)))continue;
  const mask=incoming.map(q=>q.n).sort().join('/');
  const gain=damageSides.some(b=>w.count(team,b)>=3&&w.count(w.before,b)<3);
  const parent=team.findIndex(x=>!locked.has(x.uid));
  const into=team[parent];
  const grade=normalFire&&!team.some(p=>p.n==='赤刃明霄陈'&&p.g)?0:w.natural(team);
  const mode=gain?0:grade>tech?1:incoming.length===1?2:3;
  const seats=team.map(u=>u.uid);
  const key=seats.slice().sort((a,b)=>a-b).join(',');
  const delta=jobs.count(team)-impact;
  const lost=w.before.filter(q=>jobs.producer(q)&&!team.some(v=>q.n===v.n));
  if(lost.length&&!gain&&grade<=tech&&team.some((q,i)=>lost.some(old=>{
   if(!jobs.improves(old,q))return false;
   const back=team.with(i,old);
   return w.viable(back)&&w.retains(team,back)&&w.natural(back)>=grade;
  })))continue;
  const row={mode,seats,mask,grade,gold:+into.g,tier:into.tier,delta};
  if(drop.length){
   // Only on an otherwise losing public boss forecast. Never break main
   // breakpoints, or give up an established secondary damage multiplier.
   if(incoming.length===1&&into.tier>=5)sideChoices.push({...row,rescueSide:true});
  }else if(!groups.has(key))groups.set(key,row);
 }
 // Spend the first probes on different incoming identities, then other swaps.
 const ordered=[...groups.values()].sort((a,b)=>Number(a.mode>1)-Number(b.mode>1)||b.grade-a.grade||
   b.delta-a.delta||a.mode-b.mode||b.gold-a.gold||b.tier-a.tier);
 const names=new Set(),tail=[];
 for(const row of ordered){
  (names.has(row.mask)?tail:variety).push(row);names.add(row.mask);
 }
 const pool=[...variety,...tail];
 // A legal extra link may require three changes from the incumbent. Expand
 // only a few viable teams, preserving producers and their actual gates.
 if(branch==='jessica'&&w.before.some(u=>u.n==='克莱门莎')){
  const stock=new Map([...w.before,...[...w.nearby(true)].flat()].map(u=>[u.uid,u]));
  const bonus=[],seen=new Set();
  const extra=[...stock.values()].filter(u=>u.bs.includes('egirShip')&&u.r.zone!=='temp');
  const rank=n=>['深巡','乌尔比安','斯卡蒂','水月','幽灵鲨'].indexOf(n);
  for(const row of pool.slice(0,6)){
   const team=row.seats.map(id=>stock.get(id));
   if(team.some(u=>!u)||!team.some(u=>u.n==='断崖')||!team.some(u=>u.n==='白面鸮'))continue;
   const out=team.findIndex(u=>!u.bs.some(b=>['egirShip','maniShip','skillfulShip'].includes(b))&&!['歌蕾蒂娅','克莱门莎'].includes(u.n));
   if(out<0)continue;
   const choices=extra.filter(u=>!team.some(v=>v.n===u.n)).sort((a,b)=>+b.g-+a.g||rank(a.n)-rank(b.n));
   for(const u of choices){
    const next=team.with(out,u);
    if(!w.viable(next)||w.natural(next)<row.grade||damageSides.some(b=>w.count(team,b)>=3&&w.count(next,b)<3))continue;
    const seats=next.map(p=>p.uid),key=[...seats].sort((a,b)=>a-b).join(',');
    if(seen.has(key))continue;
    seen.add(key);bonus.push({...row,seats,mask:next.filter(p=>!locked.has(p.uid)).map(p=>p.n).join('/'),chain:true,
     links:next.filter(p=>p.bs.includes('egirShip')||p.bs.includes('maniShip')).map(p=>p.uid)});
   }
  }
  bonus.sort((a,b)=>+b.mask.includes('乌尔比安')-+a.mask.includes('乌尔比安'));
  pool.splice(1,0,...bonus.slice(0,2));
 }
 if(Number(process.env.SP_REV560)>=20&&branch==='duyaoye'){
  // Include both a direct carry and a healer in the timed alternatives.
  const key=row=>row.mask.split('/').some(n=>['烛煌','塞雷娅','华法琳','夜莺','白面鸮'].includes(n));
  pool.sort((a,b)=>Number(key(b))-Number(key(a)));
 }
 // A second damage dealer may replace a redundant identity. Normal
 // one-slot expansion forbids both fewer unique names and a non-gold copy.
 // Keep these checks on regular candidates; only add a timed challenger.
 if(Number(process.env.SP_REV560)>=22&&branch==='duyaoye'&&w.before.some(u=>u.n==='赤刃明霄陈')&&
    w.before.filter(u=>u.n==='赤刃明霄陈').length===1){
  const carry=w.extra.find(u=>u.n==='赤刃明霄陈'&&u.r.zone!=='temp');
  if(carry){
   const spare=w.before.filter(u=>!['赤刃明霄陈','夕','溯光星源','塞雷娅','烛煌','余','小满'].includes(u.n))
    .sort((a,b)=>+a.g-+b.g||a.tier-b.tier);
   for(const p of spare){
    const team=w.before.with(w.before.indexOf(p),carry);
    if(!w.viable(team)||damageSides.some(b=>w.count(w.before,b)>=3&&w.count(team,b)<3))continue;
    // Compare on equal terms with an already-admitted filler replacing
    // the same fifth gold. The original five-gold lineup remains incumbent.
    if(w.natural(team)<tech&&!pool.some(row=>row.grade<tech&&row.seats.filter((uid,i)=>uid!==ids[i]).length===1&&!row.seats.includes(p.uid)))continue;
    // Test a second carry with a different support as well. A duplicate
    // main is valuable even though the normal one-swap diversity gate rejects it.
    if(process.env.BOSS588==='1'){
     const other=spare.find(q=>q!==p);
     const plus=w.extra.filter(q=>q.r.zone!=='temp'&&!team.some(z=>z.n===q.n))
       .sort((a,b)=>b.tier-a.tier||+b.g-+a.g);
     if(other)for(const unit of plus){
      const pair=team.with(w.before.indexOf(other),unit);
      if(!w.viable(pair)||damageSides.some(b=>w.count(w.before,b)>=3&&w.count(pair,b)<3))continue;
      pool.unshift({mode:3,seats:pair.map(u=>u.uid),mask:carry.n+'/'+unit.n,grade:w.natural(pair),gold:+carry.g,tier:carry.tier});
      break;
     }
    }
    pool.unshift({mode:2,seats:team.map(u=>u.uid),mask:carry.n,grade:w.natural(team),gold:+carry.g,tier:carry.tier});
    break;
   }
  }
 }
 // Without Bard support, keep an actual medic and try the strong incoming
 // shooter at a replaceable non-native seat before sacrificing coverage.
 if(process.env.BOSS588==='1'&&['jessica','pith'].includes(branch)&&!w.before.some(x=>x.n==='浊心斯卡蒂')){
  const medic=x=>['白面鸮','流明','录武官','华法琳','夜莺','纯烬艾雅法拉','闪灵','塞雷娅'].includes(x.n);
  const need=!w.before.some(medic);
  const priority=row=>{
   const swap=row.seats.flatMap((id,i)=>id!==ids[i]?[i]:[]);
   if(swap.length!==1)return 0;
   const j=swap[0],u=w.extra.find(p=>p.uid===row.seats[j]);
   if(!u)return 0;
   if(need)return +medic(u);
   return Number(u.tier>=5&&!w.before[j].bs.includes('egirShip')&&!medic(w.before[j]));
  };
  pool.sort((a,b)=>priority(b)-priority(a));
 }
 const menu=pool.slice(0,12);
 // Do not reduce the incumbent's planning budget or remove an ordinary proposal.
 if(sideChoices.length){
  menu.initialCount=menu.length;
  const names=new Set();
  for(const row of sideChoices.sort((a,b)=>b.tier-a.tier||b.gold-a.gold)){
   if(names.has(row.mask))continue;
   names.add(row.mask);menu.push(row);
   if(names.size===3)break;
  }
 }
 if(process.env.SP_ROLE594==='1')addRoles(o,c,branch,ids,menu);
 // Include late alternatives and duplicate-carry proposals, too.
 const stockById=new Map([...w.before,...w.extra].map(q=>[q.uid,q]));
 for(const row of menu){
  const next=row.seats.map(id=>stockById.get(id));
  const lost=w.before.filter(q=>jobs.producer(q)&&!next.some(v=>v.n===q.n));
  if(lost.length)row.sacrifices=lost.map(q=>q.n);
 }
 if(process.env.BOSS588==='1'&&['pith','jessica'].includes(branch)){
  // Both alliance variants use the same swallow mechanic. No roster change
  // is required, even when no spare can replace an incumbent.
  const links=[...w.before,...w.extra].filter(q=>q.bs.some(b=>['egirShip','maniShip'].includes(b))).map(q=>q.uid);
  if(menu.length)menu[0].relayLinks=links;
  else menu.relayLinks=links;
 }
 if(process.env.SP_BOSS589==='1')menu.reserve589=secondSeatMenu(o,c,branch,ids);
 return menu;
}
export async function compete(view,menu,start=performance.now(),propose=timedBoss){
 const budget=roundBudget(view.round,1),home=view.team[0].roster.map(u=>u.uid);
 const thread=new Worker(new URL(import.meta.url),{workerData:{challenge560:true}});
 let failure=null;
 thread.on('error',e=>{failure=e.message});
 const elapsed=()=>performance.now()-start;
 const extra=[...(menu.reserve589??[])];
 if(process.env.SP_JOINT590==='1')for(const row of menu){
  const ch=row.seats.flatMap((id,i)=>id===home[i]?[]:[i]);
  if(ch.length===1)extra.push({...row,menu590:true,name:row.mask,change:ch[0]});
 }
 const panel=process.env.SP_BOSS589==='1'?sidePanel589(view,extra,start,budget):null;
 try{
  const cut=Math.min(.39,.21+(menu.initialCount??menu.length)*.018);
  const incumbent=await propose(view,Math.max(1800,budget*(1-cut)-elapsed()),{progress:panel?.progress});
  panel?.progress(incumbent,true);
  const base={seats:home,deployment:incumbent.deployments[0],calls:0,chosen:0};
  let result=base;
  await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);resolve()};
   const timer=setTimeout(done,Math.max(1,budget-elapsed()-40));
   thread.on('message',m=>{
    if(m.error)failure=m.error;
    if(m.deployment&&elapsed()<budget){result=m;panel?.judge(result)}
    if(m.done)done();
   });
   thread.once('error',done);
   if(failure)return done();
   thread.postMessage({view,base,menu});
  });
  if(panel)result=await panel.decide(result);
  const units=[...view.team[0].roster,...view.team[0].bench];
  const plan={round:view.round,stageId:view.stageId,bossId:view.bossId,
   ids:result.seats.map(uid=>[uid,units.find(q=>q.uid===uid).id]),deployment:result.deployment};
  const {deployment,...detail}=result;
  return {plan,detail:{...detail,proposed:menu.length,base:home,reason:failure},budget,
    ms:elapsed(),samples:incumbent.simulations+result.calls,finalStock:true};
 }finally{panel?.close();void thread.terminate().catch(()=>{});}
}
function rebind(s,ids){
 const seat=s.team[0],inventory=[...seat.roster,...seat.bench];
 return {...s,team:[{...seat,roster:ids.map(uid=>inventory.find(p=>p.uid===uid)),bench:inventory.filter(p=>!ids.includes(p.uid))}]};
}
function legalize(s,op,changed){
 const e=prepareBossTeam(s);
 try{
  const used=new Set(op.filter((_,j)=>!changed.includes(j)).map(p=>p.key));
  for(const i of changed){
   const legal=legalChoices(e.own[0],i).filter(k=>!used.has(k));
   if(!legal.length)return false;
   const [r,c]=op[i].key.split(',').map(Number),dist=k=>{
    const [x,y]=k.split(',').map(Number);return Math.abs(r-x)+Math.abs(c-y);
   };
   if(!legal.includes(op[i].key))op[i].key=legal.sort((a,b)=>dist(a)-dist(b))[0];
   used.add(op[i].key);
  }
  return true;
 }finally{e.dispose();}
}
const value=(x,y)=>Number(y[0])-Number(x[0])||(x[0]?y[1]-x[1]||x[2]-y[2]:y[3]-x[3]||y[4]-x[4]);
// Compare matched public previews as a panel. One lower damage roll cannot
// disqualify a first clear when the incumbent loses every draw.
const winCount=z=>z.reduce((v,r)=>v+Number(r[0]),0);
export function panelOrder588(a,b){
 if(a.length!==b.length||!a.length)throw Error('Incomplete forecast comparison');
 return winCount(b)-winCount(a)||value([...a].sort(value).at(-1),[...b].sort(value).at(-1))||value(a[0],b[0]);
}
const admitPair=(r,other,base)=>process.env.BOSS588==='1'
 ?panelOrder588([r,other],base.slice(0,2))<0:value(other,base[1])<=0;
// Rescue a failed public forecast with legal moves of the main carry.
// Compare positions near the operator, the centre and both flanks first.
export function* terminalMoves(s,dep){
 const units=s.team[0].roster,op=dep.operators;
 const i=units.findIndex(p=>['赤刃明霄陈','克莱门莎','玛恩纳'].includes(p.name));
 if(i<0)return;
 const e=prepareBossTeam(s);
 let legal;
 try{legal=units.map((p,j)=>new Set(legalChoices(e.own[0],j)));}
 finally{e.dispose()}
 const start=op[i].key,dir=op[i].dir,xy=k=>k.split(',').map(Number);
 const keys=[...legal[i]].filter(key=>{
  const j=op.findIndex(p=>p.key===key);
  return j<0||legal[j].has(start);
 });
 if(!keys.length)return;
 const centre=[0,1].map(u=>keys.reduce((a,k)=>a+xy(k)[u],0)/keys.length);
 const dist=(k,r)=>xy(k).reduce((a,v,b)=>a+Math.abs(v-r[b]),0);
 const byDistance=r=>keys.filter(k=>k!==start).sort((a,b)=>dist(a,r)-dist(b,r));
 const near=byDistance(xy(start)),middle=byDistance(centre);
 const line=middle.filter(k=>xy(k)[0]<=centre[0]).sort((a,b)=>xy(b)[1]-xy(a)[1]);
 const order=[...new Set([near[0],middle[0],line[0],near[1],middle[1],line.at(-1),...near])].filter(Boolean).slice(0,6);
 const shift=(tile,d)=>{
  const q=structuredClone(op),j=q.findIndex(p=>p.key===tile);
  if(j>=0&&j!==i)q[j].key=start;
  q[i]={key:tile,dir:d};
  return {deployment:completeDeployment(bossSeatScenario(s,0),q,{mode:'repair',previous:dep}),key:tile,dir:d};
 };
 const directions=['UP','DOWN','RIGHT','LEFT'].filter(d=>d!==dir);
 const fire=Number(process.env.SP_REV560)>=20&&units[i].name==='赤刃明霄陈';
 if(fire&&process.env.BOSS588==='1'){
  // Include both sides of the centre line. The main carry often inherits a flank
  // from a support. Reach the centre before spending every probe on roster swaps.
  const centreLane=middle.filter(k=>xy(k)[0]<=centre[0]&&k!==start);
  // A centre tile can be too close for the whole attack window. Include
  // the rear firing line without binding this to any map or enemy ID.
  const rear=middle.filter(k=>xy(k)[1]<centre[1]-.9);
  const otherRow=rear.find(k=>xy(k)[0]!==xy(rear[0])[0]);
  const points=[...new Set([rear[0],otherRow,centreLane[0],middle[0],near[0]])].filter(Boolean);
  if(process.env.PANEL588==='1'){
   // Crossfire can keep flying escorts in range for longer than a rear support spot.
   // Include the front of the legal band under the same five-probe limit.
   const front=middle.filter(k=>xy(k)[1]>=centre[1]+1);
   const low=front.find(k=>xy(k)[0]<=centre[0]-.5),high=front.find(k=>xy(k)[0]>centre[0]);
   if(low)yield shift(low,'UP');
   if(points[0])yield shift(points[0],'RIGHT');
   if(high)yield shift(high,'DOWN');
   if(low)yield shift(low,'RIGHT');
   if(centreLane[0])yield shift(centreLane[0],'RIGHT');
  }else for(const tile of points.slice(0,4))yield shift(tile,'RIGHT');
 }
 if(fire)for(const d of directions)yield shift(start,d);
 for(const key of order)yield shift(key,dir);
 if(!fire)for(const d of directions)yield shift(start,d);
 for(const key of order)for(const d of directions)yield shift(key,d);
}
// Trace legal neighbouring cells, starting from the carry's attack position.
// A non-member can end a chain but can never relay it. Keep
// 断崖 adjacent to the carry and place Ptilopsis beside the head.
export function chainCandidate(s,op,links){
 const roster=s.team[0].roster, find=n=>roster.findIndex(p=>p.name===n);
 const head=find('深巡'),carry=find('克莱门莎'),end=find('断崖'),owl=find('白面鸮');
 if([head,carry,end,owl].some(i=>i<0))return;
 const order=['歌蕾蒂娅','斯卡蒂','水月','幽灵鲨','乌尔比安','海霓'];
 const rest=roster.map((_,i)=>i).filter(i=>i!==carry&&i!==head&&links.includes(roster[i].uid));
 rest.sort((a,b)=>order.indexOf(roster[a].name)-order.indexOf(roster[b].name));
 const path=[head,carry,...rest,end];
 if(new Set([...path,owl]).size!==roster.length||path.length+1!==roster.length)return;
 const e=prepareBossTeam(s);
 let legal;
 try{legal=roster.map((_,i)=>new Set(legalChoices(e.own[0],i)))}finally{e.dispose()}
 const xy=k=>k.split(',').map(Number), dirs=[['UP',1,0],['DOWN',-1,0],['LEFT',0,-1],['RIGHT',0,1]];
 const around=k=>{const [r,c]=xy(k);return dirs.map(([dir,y,x])=>({key:(r+y)+','+(c+x),dir}))};
 const slots=op.map(p=>({...p})),used=new Set(),best=[];
 const start=op[carry].key;
 const adjacent=k=>xy(k).every((a,i)=>Math.abs(a-xy(start)[i])<=1);
 function step(j){
  const prev=path[j-1],i=path[j];
  for(const {key,dir} of around(slots[prev].key)){
   if(used.has(key)||!legal[i].has(key)||i===end&&!adjacent(key))continue;
   slots[prev].dir=dir;
   slots[i]={key,dir:op[i].dir};used.add(key);
   if(i!==end)step(j+1);
   else for(const a of around(slots[head].key)){
    if(used.has(a.key)||!legal[owl].has(a.key))continue;
    slots[owl]={key:a.key,dir:around(a.key).find(v=>v.key===slots[head].key).dir};
    const cost=slots.reduce((sum,p,k)=>sum+Number(p.key!==op[k].key),0)+
      8*Number(slots[carry].dir!==op[carry].dir)+2*Number(slots[owl].dir!=='RIGHT')+
      2*Number(slots[head].dir!==slots[carry].dir);
    if(!best.length||cost<best[0])best.splice(0,2,cost,structuredClone(slots));
   }
   used.delete(key);
  }
 }
 for(const {key} of around(start)){
  if(!legal[head].has(key))continue;
  slots[head]={key,dir:around(key).find(a=>a.key===start).dir};
  used.add(key);used.add(start);step(2);used.clear();
 }
 return best[1];
}
function race({view,base,menu}){
 const seed=createHash('sha256').update(JSON.stringify([view.stageId,view.bossId,view.round,base.seats,view.team[0].layers])).digest().readUInt32LE();
 let calls=0,skipped=0;const trials=[];
 function probe(s,deployment,k){
  // Change the public escort draw on confirmations. Varying combat RNG alone
  // can repeat the same deterministic path even for two different seeds.
  const scene=!view.public601&&process.env.BOSS588==='1'&&k>0?makeBossScenario({...s,waveSeed:(seed^Math.imul(285337,k))>>>0}):s;
  const r=evaluateBoss(scene,[deployment],(seed+Math.imul(131719,k))>>>0);
  calls++;
  return [r.victory&&r.lpRemaining>0,r.lpRemaining,r.time,r.damageFraction,r.bossDps];
 }
 // Compare against the unmodified search result too. Accept preparation repairs
  // on equal surviving HP, never replace a clear with a loss for extra layers.
  const home={...base,s:view,samples:[probe(view,base.deployment,0)]};
 const challengers=[];let leader=home;
 // The clock may stop this worker between any two probes. A sacrifice
 // must produce at least two extra wins on three matched public forecasts.
 const confirmations=new WeakMap();
 function panel(q){
  if(q.samples.length>=3)return q.samples.slice(0,3);
  if(!confirmations.has(q.deployment)){
   const results=q.samples.slice();
   while(results.length<3)results.push(probe(q.s,q.deployment,results.length));
   confirmations.set(q.deployment,results);
  }
  return confirmations.get(q.deployment);
 }
 let verified=home;
 function send(done=false){
  const risk=menu[leader.chosen-1]?.sacrifices;
  if(!risk)verified=leader;
  else if(leader.samples.length>=2&&winCount(leader.samples.slice(0,2))>winCount(home.samples.slice(0,2))&&
          winCount(panel(leader))>=winCount(panel(home))+2)verified=leader;
  const use=verified,checked=menu[use.chosen-1]?.sacrifices;
  parentPort.postMessage({deployment:use.deployment,seats:use.seats,chosen:use.chosen,
   geometry:use.geometry??null,baseline:checked?panel(home):home.samples,score:checked?panel(use):use.samples,
   screened:challengers.length,skipped,calls,done,trials});
 }
 function screen(row,dir,body=null,shift=null){
  const s=body??rebind(view,row.seats),op=structuredClone(base.deployment.operators);
  const changed=row.seats.flatMap((uid,i)=>uid!==base.seats[i]?[i]:[]);
  if(Array.isArray(shift)){
   const [i,j]=shift;
   [op[i],op[j]]=[op[j],op[i]];
   if(!changed.includes(j))changed.push(j);
  }else if(shift!=null&&changed.length===1){
   const j=changed[0];
   [op[j],op[shift]]=[op[shift],op[j]];
   changed.push(shift);
  }
  const chain=row.chain&&chainCandidate(s,op,row.links);
  if(chain)op.splice(0,op.length,...chain);
  else if(!legalize(s,op,changed)){skipped++;return;}
  if(dir&&changed.length===1){
   if(op[changed[0]].dir===dir)return;
   op[changed[0]].dir=dir;
  }
  // A new owner can add summons or remove them. Rebind the slots after the move.
  const scene=bossSeatScenario(s,0);
  const raw=completeDeployment(scene,op,{mode:'repair',previous:base.deployment});
  const deployment=view.team[0].route==='yan'?enforceSiracusaPartner(scene,raw,'yan').deployment:raw;
  const sample=probe(s,deployment,0);
  const option={seats:row.seats,s,deployment,chosen:row.chosen,samples:[sample]};
  trials.push([row.chosen,Array.isArray(shift)?'retarget':shift!=null?'cover-swap':chain?'chain':dir??'keep',sample]);
  challengers.push(option);
  // A pre-empted worker must not throw away a verified clear just because
  // less promising candidates are still in the queue.
  if(process.env.BOSS588==='1'&&sample[0]&&!home.samples[0][0]){
   if(home.samples.length===1)home.samples.push(probe(view,home.deployment,1));
   if(!home.samples[1][0]){
    option.samples.push(probe(s,deployment,1));
    const side=menu[row.chosen-1]?.rescueSide;
    if((!side||option.samples[1][0])&&panelOrder588(option.samples,leader.samples)<0)leader=option;
   }
  }
  send();
 }
 send();
 if(process.env.SP_ROLE594==='1'&&view.team[0].route==='yan'&&view.team[0].roster.some(p=>p.name==='赤刃明霄陈')){
  return jointRace({home,menu,probe,rebind,legalize,trials,publish(q,done){leader=q;challengers.length=trials.length;send(done)}});
 }
 if(view.team[0].route==='yan'){
   const paired=enforceSiracusaPartner(bossSeatScenario(view,0),base.deployment,'yan');
   if(paired.status==='repaired'){
    const r=probe(view,paired.deployment,0);
    if(r[0]&&(!home.samples[0][0]||r[1]>=home.samples[0][1])||!r[0]&&value(r,home.samples[0])<0){
     const again=probe(view,paired.deployment,1),original=probe(view,base.deployment,1);
     if(again[0]&&(!original[0]||again[1]>=original[1])||value(again,original)<=0){
      home.deployment=paired.deployment;home.samples=[r,again];home.aligned=paired.aligned;send();
     }
    }
   }
  }
  const links=menu[0]?.relayLinks??menu.relayLinks;
  // Compete within the existing clock, before generic one-seat repairs.
  if(!home.samples[0][0]||home.samples[0][1]<view.team[0].lp){
   for(const option of supportStarts(view,home.deployment,links)){
    const sample=probe(view,option.deployment,0);
    trials.push([0,'support '+option.anchor,sample]);
    if(value(sample,home.samples[0])>=0)continue;
    if(home.samples.length<2)home.samples.push(probe(view,home.deployment,1));
    const other=probe(view,option.deployment,1);
    if(!admitPair(sample,other,home.samples))continue;
    home.samples=[sample,other];home.deployment=option.deployment;home.geometry=['support',option.anchor];send();
   }
   base.deployment=home.deployment;
  }
  if(links&&(!home.samples[0][0]||home.samples[0][1]<view.team[0].lp)){
   const initial=home.deployment;
   if(home.samples.length<2)home.samples.push(probe(view,initial,1));
   for(const option of relayStarts(view,initial,links).slice(0,6)){
    const r=probe(view,option.deployment,0);
    trials.push([0,'relay '+option.first+' '+option.dir,r]);
    if(value(r,home.samples[0])>=0)continue;
    const other=probe(view,option.deployment,1);
    if(!admitPair(r,other,home.samples))continue;
    home.samples=[r,other];home.deployment=option.deployment;home.geometry=['relay',option.first,option.dir];send();
    if(r[0]&&other[0]&&Math.min(r[1],other[1])>=view.team[0].lp-1)break;
   }
   base.deployment=home.deployment;
  }
  const fire=process.env.BOSS588==='1'&&view.team[0].route==='yan'&&view.team[0].roster.some(p=>p.name==='赤刃明霄陈');
  if(fire&&process.env.PANEL588==='1'&&home.samples.length<2)home.samples.push(probe(view,home.deployment,1));
  if(fire&&home.samples.some(z=>!z[0]||z[1]<view.team[0].lp)){
   // A partial win in one forecast merits position checks too. Send the incumbent
   // immediately after each independent confirmation, before moving to new rosters.
   const original=home.deployment,scene=bossSeatScenario(view,0);
   if(home.samples.length<2)home.samples.push(probe(view,original,1));
   let count=0;
   for(const item of terminalMoves(view,original)){
    if(count++>=5)break;
    const dep=enforceSiracusaPartner(scene,item.deployment,'yan').deployment;
    const r=probe(view,dep,0);
    trials.push([0,'centre '+item.key+' '+item.dir,r]);
    if(value(r,home.samples[0])>=0&&!(process.env.PANEL588==='1'&&r[0]&&!home.samples[1][0]))continue;
    const other=probe(view,dep,1);
    if(!admitPair(r,other,home.samples))continue;
    home.deployment=dep;home.samples=[r,other];home.geometry=[item.key,item.dir];send();
    if(r[0]&&other[0]&&Math.min(r[1],other[1])>=view.team[0].lp-1)break;
   }
   base.deployment=home.deployment;
  }
  // When both public draws fail, give one viable spare damage dealer a
  // chance before testing secondary filler swaps. Preserve the original indices.
  const ordered=[...menu.entries()];
  if(home.samples.length===2&&home.samples.every(x=>!x[0])){
   const spare=ordered.findIndex(([,row])=>row.rescueSide);
   if(spare>0)ordered.unshift(...ordered.splice(spare,1));
  }
  for(const [i,row]of ordered){
   if(row.rescueSide&&home.samples.some(x=>x[0]))continue;
   const size=challengers.length;
   screen({...row,chosen:i+1});
   // A high-tier replacement in a medic slot can spend the fight out of
   // range. In a losing Yan forecast offer one exchange with an unbound
   // lower-tier seat, leaving the carry and production links in place.
   if(fire&&!leader.samples.some(x=>x[0])&&challengers.length>size&&row.mode===3){
    const alt=challengers.at(-1),team=alt.s.team[0].roster,was=view.team[0].roster;
    const medic=p=>['华法琳','白面鸮','录武官','夜莺','纯烬艾雅法拉','流明'].includes(p.name);
    const tier=p=>Number(p.id.split('_')[2]);
    const incoming=team.findIndex((p,j)=>p.uid!==was[j].uid&&tier(p)>=5&&!medic(p)&&medic(was[j]));
    const spare=team.findIndex((p,j)=>p.uid===was[j].uid&&tier(p)<=3&&!medic(p)&&p.name!=='塞雷娅');
    if(incoming>=0&&spare>=0&&!alt.samples[0][0]&&value(alt.samples[0],home.samples[0])<0)
     screen({...row,chosen:i+1},null,alt.s,[incoming,spare]);
   }
   if(row.rescueSide&&challengers.length>size&&!leader.samples.some(x=>x[0])){
    const alt=challengers.at(-1);
    const pos=row.seats.findIndex((v,j)=>v!==base.seats[j]);
    // The vacated slot often faced a support target. Try facing the boss.
    if(pos>=0&&alt.deployment.operators[pos].dir!=='RIGHT')screen({...row,chosen:i+1},'RIGHT',alt.s);
   }
   // A replacement may need the medic's tile. Offer the reciprocal seat
   // arrangement, preserving all other positions including the Aegir chain.
   if(!home.samples[0][0]&&view.team[0].route==='aegir'&&row.tier>=5&&row.mode===2&&
      !view.team[0].roster.some(x=>x.name==='浊心斯卡蒂')){
    const healer=view.team[0].roster.findIndex(x=>x.name==='白面鸮');
    if(healer>=0&&row.seats[healer]===base.seats[healer])screen({...row,chosen:i+1},null,null,healer);
   }
   if(!fire||home.samples[0][0]||i>=2||size===challengers.length||!row.mask?.includes('赤刃明霄陈'))continue;
   const alt=challengers.at(-1),roster=alt.s.team[0].roster;
   const extra=roster.findIndex(p=>p.name==='赤刃明霄陈'&&!base.seats.includes(p.uid));
   if(extra<0)continue;
   // A rear support tile inherited by the second carry can suppress its entire
   // attack window. Try the forward flank without moving the first carry.
   const op=structuredClone(alt.deployment.operators),num=(p,i)=>Number(p.key.split(',')[i]);
   const far=op.map((p,j)=>j).filter(j=>roster[j].name!=='赤刃明霄陈').sort((a,b)=>num(op[b],1)-num(op[a],1)||num(op[b],0)-num(op[a],0))[0];
   if(far==null)continue;
   [op[extra].key,op[far].key]=[op[far].key,op[extra].key];
   op[extra].dir='RIGHT';
   if(!legalize(alt.s,op,[extra,far]))continue;
   const sc=bossSeatScenario(alt.s,0);
   const deployment=enforceSiracusaPartner(sc,completeDeployment(sc,op,{mode:'repair',previous:alt.deployment}),'yan').deployment;
   const a=probe(alt.s,deployment,0);trials.push([i+1,'forward-second',a]);
   if(value(a,home.samples[0])>=0)continue;
   const b=probe(alt.s,deployment,1);
   const second={...alt,deployment,geometry:['forward-second',op[extra].key],samples:[a,b]};
   challengers.push(second);
   if(a[0]&&b[0]&&value(b,home.samples[1])<=0&&(leader===home||panelOrder588(second.samples,leader.samples)<0)){leader=second;send();}
  }
 const top=()=>challengers.sort((a,b)=>value(a.samples[0],b.samples[0]));
 const slate=top().slice(0,4);
 function check(){
  if(home.samples.length===1)home.samples.push(probe(view,home.deployment,1));
  const scored=leader!==home&&leader.samples.length===2?[home,leader]:[home];
  for(const q of top()){
   if(scored.includes(q))continue;
   if(value(q.samples[0],home.samples[0])>=0)continue;
   if(q.samples.length===1)q.samples.push(probe(q.s,q.deployment,1));
   if(menu[q.chosen-1]?.rescueSide&&(home.samples.some(x=>x[0])||!q.samples.every(x=>x[0])))continue;
   if(process.env.BOSS588==='1'?panelOrder588(q.samples,home.samples)<0:q.samples.every((x,j)=>value(x,home.samples[j])<=0))scored.push(q);
   scored.sort((a,b)=>process.env.BOSS588==='1'?panelOrder588(a.samples,b.samples):value([...a.samples].sort(value).at(-1),[...b.samples].sort(value).at(-1))||value(a.samples[0],b.samples[0]));
   leader=scored[0];send();if(scored.length>=4)break;
  }
 }
 check();
 // Do not eliminate an extra carry on one unlucky seed, or let an
 // unrelated support win a two-seed tie solely on one surviving HP.
 // Reuse all earlier trials. Report only complete matched panels.
 const double=Number(process.env.SP_REV560)>=22&&view.team[0].route==='yan'&&
    challengers.find(q=>q.s.team[0].roster.filter(p=>p.name==='赤刃明霄陈').length===2);
 if(double&&leader.samples.every(x=>x[0])){
  const finalists=[...new Set([home,leader,double])];
  const rank=q=>{
   const ok=q.samples.filter(x=>x[0]).length,dps=q.samples.reduce((n,x)=>n+x[4],0);
   return {ok,dps};
  };
  for(let n=2;n<=5;n++){
   for(const q of finalists)if(q.samples.length<n)q.samples.push(probe(q.s,q.deployment,n-1));
   finalists.sort((a,b)=>rank(b).ok-rank(a).ok||rank(b).dps-rank(a).dps);
   leader=finalists[0];send();
  }
  // Do not let a later two-seed direction test undo the five-seed decision.
  send(true);return;
 }
 if(Number(process.env.SP_REV560)>=8&&leader.samples.some(x=>!x[0])){
  const from=leader;
  // The wall clock can cut the worker. Only confirmed changes are emitted.
  for(const item of terminalMoves(from.s,from.deployment)){
   if(Number(process.env.SP_REV560)>=20&&from.s.team[0].route==='yan'){
    const scene=bossSeatScenario(from.s,0);
    item.deployment=enforceSiracusaPartner(scene,item.deployment,'yan').deployment;
   }
   const test=probe(from.s,item.deployment,0);
   trials.push([from.chosen,'carry '+item.key+' '+item.dir,test]);
   if(value(test,leader.samples[0])>=0)continue;
   const other=probe(from.s,item.deployment,1);
   if(!admitPair(test,other,leader.samples))continue;
   leader={...from,deployment:item.deployment,samples:[test,other],geometry:[item.key,item.dir]};
   send();
   if(test[0]&&other[0])break;
  }
  if(leader.geometry){send(true);return}
 }
 for(const dir of ['LEFT','RIGHT','UP','DOWN'])for(const option of slate)if(option.seats.filter((v,i)=>v!==base.seats[i]).length===1)screen(option,dir,option.s);
 check();send(true);
}
if(!isMainThread&&workerData?.challenge560)parentPort.once('message',m=>{
 try{race(m)}catch(e){parentPort.postMessage({error:e.stack,done:true})}
});
