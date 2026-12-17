// From a public view to one legal deployment. No combat queries.
// The low latency interface also accepts a precalculated set of four network heads.
import {contextFor}from'../local596/local.mjs';
import {hastePair,finisher,offerBossHaste}from'./core-links.mjs';
import {focusStudy}from'./focus.mjs';
import {ward}from'./ward.mjs';
import {extendGeometry}from'./geometry.mjs';
import {model}from'./public.mjs';
import {foundation,unique}from'./foundation.mjs';
import {drafter,by}from'./draft.mjs';
import {score,coldOrder}from'./rank.mjs';
import {skeleton}from'../skeleton.mjs';
import {openings}from'../trial.mjs';
import {roundBudget}from'../../value389/tempo395-budget.mjs';
import {signature}from'../../placement/environment.mjs';
import assert from'node:assert/strict';
export function arrange(m,base,fit,{mode='stable',limit=Infinity,now=()=>0,wide=false,stop=()=>now()>limit,second=true}={}){
 const d=drafter(m,base),o=base.options.map(d.evalOne),raw=[],meta=[];
 const append=root=>{
  if(!root||stop())return;
  const v=d.edit(root.d,{stop,wide});meta.push(v.z);
  raw.push(...d.list(v.pool,wide?9:6))
 };
 let directed=[],target,cross=[];
 if(m.boss&&!stop()){
  target=focusStudy(m,base);const r=target.plans(base.root,{stop});
  directed=r.options.map(d.evalOne);
  raw.push(...directed);
  meta.push({role:'firing',skill:target.skill,legal:r.count,submitted:directed.length});
 }
 append(o[0]);
 if(second&&(m.boss||m.q.t>3)){
  const another=m.boss?o.find(x=>x.name==='physics'&&x!==o[0])||o[1]:o.find(x=>x.name==='production'&&x!==o[0])||o.find(x=>x.name==='network'&&x!==o[0]);
  append(another)
 }
 const extended=!!m.boss&&fit.norm.columns.includes('antiBlast');
 const braces=!!m.boss&&!!fit.dual;
 if(braces&&!stop()){
  target??=focusStudy(m,base);
  const assess=ward(m,base,target);
  const alt=by(unique([...o,...raw]),x=>x.mtr.attack).find(x=>x.d!==base.root);
  for(const first of [base.root,alt?.d]){
   if(!first||stop())continue;
   cross.push(...assess(first,{stop}).map(d.evalOne))
  }
  raw.push(...cross);
 }
 const list=unique([...o,...raw]);
 const extend=rows=>{if(extended)extendGeometry(m,base,rows,target??=focusStudy(m,base))};
 extend(list);
 const a=score(fit,list),roots=score(fit,o),order=coldOrder(a,fit,mode);
 const byName=x=>a.find(i=>signature(i.d)===signature(x.d));
 const basis=coldOrder(roots,fit,mode);
 let cold=mode==='prior'?a[0]:mode==='baseNet'?byName(basis.top):order.first;
 const protectedD=byName(basis.top);
 const fallback=cold,haste=hastePair(m);
 let proposal;
 if(mode==='stable'&&!stop()){
  const finish=finisher(m,base.sk,cold.d);
  const extra=unique([...(haste&&!haste.linked(cold.d)?haste.options(cold.d,base.sk):[]),finish]).map(d.evalOne);
  if(extra.length){
   extend(extra);
   const more=score(fit,extra);
   // Recompute actual buffs for the few legal links, after neutral contact selection.
   if(m.boss&&haste){
    const live=contextFor(m).ep;
    proposal=by(more,x=>live.analyze(x.d.operators).value)[0];
   }else proposal=by(more,x=>x.score)[0];
   a.push(...more);
  }
  if(haste&&!haste.linked(cold.d)){
   proposal??=by(a.filter(x=>haste.linked(x.d)),x=>x.score)[0];
   // Do not move the main damage dealer to force a link. Keep the
   // unmodified formation as a competitor, including its original raid.
   if(proposal?.name==='haste-carry'&&(!m.boss||
     proposal.f.coreAlive>=cold.f.coreAlive&&proposal.f.focus>=cold.f.focus&&proposal.f.coreRisk<=cold.f.coreRisk))cold=proposal;
  }
 }
 const warm=unique([cold,fallback,proposal,order.base,protectedD,order.con,order.top,order.mp,order.v]);
 const human=[...a.filter(x=>x.name==='production'),...a.filter(x=>x.name==='rule'||x.name==='physics'||x.name==='network')];
 const roles=['attack','response','cover','escort'];
 const focus=roles.map(k=>by(a,x=>x.mtr[k])[0]);
 // Keep strong production and combat alternatives. Order determines only who
 // gets a public trial first. No hard dismissal of a link before placement.
 const opp=by(directed.map(byName),x=>x.score);
 const alt=unique([opp[0],...['cover-main','firing-line','feed-focus'].map(name=>opp.find(x=>x.name===name))]);
 const queue=unique([...warm,...cross.slice(0,1).map(byName),...alt,...human.slice(0,2),...focus,...cross.slice(1).map(byName),...by(a,x=>x.score)]);
 const coldSet={base:o[0],learned:protectedD,net:order.top,balanced:order.mp,stable:order.con,script:order.v,cold};
 const picks=Object.fromEntries(Object.entries(coldSet).map(([k,v])=>[k,queue.indexOf(byName(v))]));
 for(const x of queue)assert(base.sk.accepts(x.d.operators));
 return {queue,picks,meta,extend,rows:a,choose:cold.d,editor:d}
}
export async function prepare(input,fit,{worker,net,mode='stable',budget,wide=true,msBase=0,visible=true,second=true}={}){
 const t=performance.now(),elapsed=()=>performance.now()-t+msBase;
 const limit=budget??roundBudget(input.view.round,1);
 const m=model(input,{visible}),sk=skeleton(m);
 if(!net){
  assert(worker,'need live model for proposals');
  const z=await openings({m,sk},worker,Math.max(50,limit*.27-elapsed()));
  net={starts:z.protectedHeads}
 }
 const startNet=elapsed(),base=foundation(m,net,undefined,sk),startMove=elapsed();
 const pool=arrange(m,base,fit,{mode,wide:wide&&(m.boss||m.q.t>=5),now:elapsed,limit:limit*.62,second});
 offerBossHaste(m,base,pool);
 const ms=elapsed();assert.equal(signature(pool.queue[0].d),signature(pool.choose));
 return {m,base,pool,elapsed,limit,ms,startMove,startNet}
}


