// All calls in this module use public combat previews. True settlement is elsewhere.
import {makeBossScenario,evaluateBoss}from'../../placement/boss-environment.mjs';
import {evaluate,signature}from'../../placement/environment.mjs';
import {diversePublicForecast378}from'../../placement/public-study378.mjs';
import {fieldDraw}from'../../placement/field-score.mjs';
import {seed,rank}from'../common.mjs';
import {unique}from'./foundation.mjs';
import {by}from'./draft.mjs';
import {score}from'./rank.mjs';
import {preferLinked}from'./core-links.mjs';
const avg=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);

function draw(m,d,n,tag){
 const sd=seed(m.q,tag+'/fight',n),w=seed(m.q,tag+'/world',n);
 const count=m.s.roster.length,heroes=m.s.roster.map(u=>u.uid);
 const trace=Array.from({length:count},()=>({death:null,shots:0,blocked:0}));
 function observe(b){
  if(m.boss)for(const u of b.allyUnits.filter(v=>v.kind==='op')){
   const j=d.operators.findIndex(p=>p.key===(u.homeR+7)+','+(m.boss.focusSeat===1?20-u.homeC:u.homeC));
   if(j>=0)heroes[j]=u.uid
  }
  const item=u=>u?.side==='ally'&&u.kind==='op'?trace[heroes.indexOf(u.uid)]:null;
  b.on('death',({unit,reason})=>{const y=item(unit);if(y&&reason==='killed')y.death??=Math.round(b.time*10)/10});
  b.on('attack',({attacker})=>{const y=item(attacker);if(y)y.shots++});
  b.on('blocked',({blocker})=>{const y=item(blocker);if(y)y.blocked++})
 }
 if(m.boss){
  const pub=m.template?m.boss:makeBossScenario({...m.boss,waveSeed:w}),r=evaluateBoss(pub,m.boss.fixedBoards?.map((fixed,i)=>i===m.boss.focusSeat?d:fixed)??[d],sd,{observe});
  return {row:[+(r.victory&&r.lpRemaining>0),r.lpRemaining,r.time,r.damageFraction,r.bossDps],trace,leaks:r.leaks}
 }
 const wave=m.template?m.fight:diversePublicForecast378(m.fight,w);
 const r=evaluate(wave,d,sd,{onBattle:observe});
 return {row:fieldDraw(m.s,r),trace,leaks:r.leaks}
}
export function respond(z,fit,elite,log,tried,stop){
 const {m,base,pool}=z,boss=!!m.boss;
 const fail=log.some(a=>boss?!a.row[0]:a.row[0]>0),early=log.some(a=>a.trace.some(t=>t.death!=null&&t.death<(boss?55:22)));
 const h=base.ctx?.primary;
 const mainLost=boss&&log.some(a=>a.trace[h]?.death!=null||a.trace[h]?.shots<=2);
 const mLeak=avg(log.map(a=>a.leaks));
 const key=mainLost?'cover':mLeak?'escort':fail?'attack':boss?'balanced':'response';
 if(stop())return {suggestions:[],reason:'limit'};
 const choices=pool.editor.edit(elite.d,{wide:true,stop});
 const all=[...pool.editor.cache.values()].filter(v=>!tried.has(signature(v.d)));
 const better=by(all,v=>v.mtr[key]);
 const next=pool.editor.list(choices.pool.filter(v=>!tried.has(signature(v.d))),8);
 const context=unique([pool.editor.evalOne(elite),...pool.rows.slice(0,6),...better.slice(0,6),...next]);
 pool.extend(context);
 const top=by(score(fit,context).filter(v=>!tried.has(signature(v.d))),v=>v.score);
 const specific=all.filter(x=>x.name?.startsWith('contact-'));
 // Getting killed early can be different from not covering the patrol. Prioritize a
 // changed footprint, not just a new facing, when the public feedback indicates this.
 const rescue=by(specific.filter(x=>h==null||x.d.operators[h].key!==elite.d.operators[h].key),v=>v.mtr[key])[0];
 return {suggestions:unique([better[0],top[0],rescue,...top,...next,...better.slice(1,5)]),reason:key,mainLost,early,mLeak}
}
export function race(z,fit,opts={}){
 const {m,pool,limit,elapsed}=z,t=m.q.t,boss=!!m.boss;
 const quota=opts.calls??(boss?t===15?116:88:t<=3?14:t<=6?28:t<=9?42:56);
 const scan=opts.width??(boss?13:t<=3?3:t<=6?6:t<=9?8:10),batch=2;
 const candidates=[],tried=new Map(),costs=[],tag=opts.tag||'rehearsal-v1',budget=limit*.975;
 const tape=[],partial=[],caps=[];
 let calls=0,slow=boss?140:50,best=0,noTime=false;
 const time=()=>elapsed()+Math.max(boss?160:50,slow*1.22)<budget;
 function sample(i,count){
  const x=candidates[i];
  while(x.draws.length<count){
   if(calls>=quota||!time()){noTime=true;return false}
   const a=performance.now(),v=draw(m,x.d,x.draws.length,tag),dt=performance.now()-a;
   slow=Math.max(slow*.988,dt);costs.push(dt);
   x.draws.push(v);calls++;
   if(elapsed()>=limit){noTime=true;return false}
  }
  return true
 }
 const comparison=(ids,lo,hi)=>{
  const choose=list=>list[rank(m,list.map(i=>candidates[i].draws.slice(lo,hi).map(x=>x.row)))];
  return preferLinked(pool.haste,candidates,ids,choose(ids),lo,hi,choose);
 };
 const top=(ids,n,lo=0)=>{const out=[],rest=ids.slice();while(rest.length){let i=comparison(rest,lo,n);out.push(i);rest.splice(rest.indexOf(i),1)}return out};
 const pad=(rows,count)=>rows.filter(i=>sample(i,count));
 function admit(v,n){
  const key=signature(v.d);if(tried.has(key))return;
  const i=candidates.length;tried.set(key,i);
  candidates.push({d:v.d,name:v.name,draws:[]});
  if(!sample(i,n)){partial.push(i);return}
  tape.push(i)
 }
 for(const v of pool.queue.slice(0,scan)){
  if(calls+batch>quota*.62&&tape.length>=3||noTime)break;
  admit(v,batch)
 }
 let active=tape.slice();
 if(active.length>1)best=comparison(active,0,batch);
 const early=best,startCalls=calls,afterScreen=elapsed();
 let feedback=null;
 if(!noTime&&active.length&&t>2&&calls+6<quota&&time()){
  const p=candidates[best],r=respond(z,fit,p,p.draws,tried,()=>!time()||elapsed()>limit*.73);
  feedback={reason:r.reason,failedCore:r.mainLost,early:r.early,leaks:r.mLeak};
  for(const v of r.suggestions.slice(0,boss?6:t<=6?2:4)){
   if(calls+batch>quota*.77||noTime||!time())break;
   admit(v,batch)
  }
  active=tape.slice()
 }
 // Compare the strongest unassisted layout with its own minimal repair.
 // A different formation with the same buff cannot answer that question.
 if(pool.haste&&active.length&&calls+batch<=quota&&!noTime&&time()){
  const leader=active[rank(m,active.map(i=>candidates[i].draws.slice(0,batch).map(x=>x.row)))];
  const raw=candidates[leader].d;
  if(!pool.haste.linked(raw)){
   const options=pool.haste.options(raw,z.base.sk).filter(x=>m.valid(x.d.operators));
   const bestEdit=by(options,x=>-pool.haste.distance(raw,x.d))[0];
   if(bestEdit&&!tried.has(signature(bestEdit.d))){
    admit({...bestEdit,name:'haste-leader'},batch);
    active=tape.slice();
   }
  }
 }
 const screened=active.length?comparison(active,0,batch):0;
 best=screened;

 let count=active.length?batch:0;
 // Use the same fight draws for every member of a comparison. A partial challenge
 // cannot replace an incumbent with more measurements.
 if(!noTime&&active.length>1){
  let survivors=top(active,batch);
  for(const [n,extra]of (boss?[[5,3],[3,4],[2,6],[2,7]]:t<=3?[[2,2]]:t<=6?[[3,2],[2,2]]:[[4,3],[2,3],[2,3]])){
   const total=count+extra;
   if(!time()||noTime||calls+extra*2>quota)break;
   const room=Math.min(n,survivors.length,Math.floor((quota-calls)/extra));
   if(room<2)break;
   const probe=pad(survivors.slice(0,room),total);
   if(probe.length<2||!probe.includes(best))break;
   const order=top(probe,total),pick=order[0];
   const confirm=comparison([best,pick],count,total);
   if(pick!==best&&(pick===confirm||boss&&avg(candidates[pick].draws.map(a=>a.row[0]))>avg(candidates[best].draws.map(a=>a.row[0]))))best=pick;
   caps.push({total,probe,pick,confirm,chosen:best});
   survivors=[best,...order.filter(i=>i!==best)];count=total;
   if(!boss&&t<=6&&survivors.every(i=>candidates[i].draws.every(a=>a.row[0]===0)))break
  }
 }
 const d=best===0?pool.choose:candidates[best].d;
 return {d,best,early,screened,calls,quota,limit,elapsed:elapsed(),afterScreen,feedback,startCalls,tied:count,partial,caps,
  shortlist:candidates.map((u,i)=>({d:u.d,name:u.name,rows:u.draws.map(w=>w.row),trace:i===0||i===best?u.draws[0]?.trace:undefined})),
  ms:{max:Math.max(0,...costs),sum:costs.reduce((a,b)=>a+b,0)}}
}

