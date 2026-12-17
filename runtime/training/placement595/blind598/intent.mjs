// Inference only. Public route estimates and legal preparation actions, no battle.
import {signature} from '../../placement/environment.mjs';
import {sacrificeUnits}from'../../placement/local-anchors.mjs';
import {devourGraph}from'../../placement/engagement.mjs';
import {battleGrantRelations}from'../../placement/battle-grants.mjs';
import {roles}from'../first597/roles.mjs';
import {propose}from'../first597/pool.mjs';
import {fieldDraw}from'../../placement/field-score.mjs';
const add=a=>a.reduce((s,x)=>s+x,0),clamp=x=>Math.max(0,Math.min(1,x)),log=x=>Math.log1p(Math.max(0,x));
const avg=(a,f)=>a.length?add(a.map(f))/a.length:0;
const key=op=>op.map(x=>x.key+x.dir).join('|');
const side=o=>o.key.split(',').map(Number);
export function perception(m,sk){
 const {p,ep}=m.c,b=roles(m.c),memo=new Map(),indices=p.recs.map((_,i)=>i),paths=p.model.routes;
 const wants=new Set(sacrificeUnits(m.c));
 const unitStats=ep.fp.sources.map(x=>x.base);
 const demand=add(paths.map(r=>r.n))||1;
 const frozen=new Set([...sk.r.gravels,...sk.r.support,...sk.r.receivers,...ep.members,...b.edges.map(x=>x.i)]);
 const profiles=indices.map(()=>new Map());
 function unit(i,o){
  const id=o.key+o.dir,store=profiles[i];if(store.has(id))return store.get(id);
  const f=ep.fp.profile(i,o,false),r=b.at(i,o),sac=wants.has(i);
  const contact=paths.map(rte=>{
   const tiles=rte.tiles,layer=!rte.fly||f.baseAir||f.skillAir;
   const cover=tiles.map(k=>layer?Math.max(0,f.coverage.get(k)||0):0);
   const block=(!rte.fly||f.baseBlockFly||f.skillBlockFly)&&r.block?tiles.indexOf(o.key):-1;
   const n=cover.filter(v=>v>0).length;return{n,cover,block,span:tiles.length};
  });
  const val={...r,f,sac,reach:r.contact,contact,healGrid:f.healGrid,area:ep.fp.sources[i].pr.splashRadius>0||ep.fp.sources[i].pr.maxTargets>1||ep.fp.sources[i].pr.allInRange};
  store.set(id,val);return val;
 }
 function analyze(op){
  const id=key(op);if(memo.has(id))return memo.get(id);
  const a=ep.analyze(op),z=b.estimate(op),states=op.map((o,i)=>unit(i,o)),live=i=>clamp(a.units[i].survival??1);
  const tree=devourGraph(op,ep.members,unitStats);
  const output=states.map((x,i)=>x.dps*(1+tree[i].atkFinal/Math.max(1,unitStats[i].atk||1)));
  const core=output.indexOf(Math.max(...output)),D=add(output)||1;
  const food=tree.map(x=>x.atkFinal),absorbed=add(food);
  const support=i=>Math.min(1,add(states.map((h,j)=>i!==j&&h.heal>0&&h.healGrid?.has(op[i].key)?live(j):0)));
  const f={...z.features};
  const base=Object.assign(f,{
   usefulHeal:add(indices.map(i=>!states[i].sac?support(i)*output[i]/D:0)),
   undesiredHeal:add(indices.map(i=>states[i].sac?support(i):0)),
   coreContact:states[core].reach,coreAlive:live(core),coreAliveContact:live(core)*states[core].reach,coreCare:support(core),
   coreAggro:states[core].risk,coreRange:states[core].reach*output[core]/D,
   sourceLoss:add(indices.map(i=>!states[i].sac?(1-live(i))*(states[i].heal+output[i])/D:0)),
   sacrifice:avg([...wants],i=>states[i].risk),sacrificeExposure:avg([...wants],i=>log(a.units[i].pressure||0)+states[i].burn),
   eat:absorbed/1000,fedDamage:add(indices.map(i=>food[i]*states[i].reach*live(i)))/1000,
   eatMax:Math.max(0,...food)/1000,depth:Math.max(0,...tree.map(x=>x.ancestors.length)),feedBlock:add(tree.map(x=>x.blockCnt)),
   activeStatic:0,activeDynamic:0,activations:0,grants:0,grantDiversity:0,layerSupport:0,damageZone:0,
   hold:0,early:0,late:0,contactBuff:0,nearPower:0,uncovered:0,emptyRoad:0,sacFirst:0,backup:0,stall:0,
   antiAir:0,firstImpact:0,killSlack:0,hpLeft:0,disabled:0,frontCare:0,blockHit:0,airRisk:0,
   economy:a.talentReward||0,skillLinks:z.links.length,unitLoss:add(indices.map(i=>states[i].sac?0:1-live(i))),
   triggerLifetime:add(indices.map(i=>states[i].uses*live(i))),triggerUse:add(indices.map(i=>states[i].uses)),
   comboScore:0,frontCounter:0,minPower:Infinity,minHealth:Infinity
  });
  const native=gains=>m.boss?0:fieldDraw(m.s,{gains,bountyReward:0,talentReward:0})[1];
  f.activeStatic=native(a.gains||{});f.activeDynamic=native(a.dynamicByBond||{});
  for(const link of z.links)f.comboScore+=link.gain*live(link.target);
  const rel=battleGrantRelations(p,op);
  f.grants=rel.length;f.grantDiversity=new Set(rel.map(v=>v.target+'-'+v.givenGarrisonId)).size;
  for(const g of rel){
   const j=g.target,v=states[j];
   if(!v)continue;
   f.activations+=v.uses*live(j);
   f.layerSupport+=(v.sac?1+v.risk:v.reach*live(j));
  }
  for(const [j,r] of paths.entries()){
   const w=r.n/demand,len=r.tiles.length,cap=r.hp||1,mid=Math.floor(len/2);
   const blockers=indices.filter(i=>states[i].contact[j].block>=0).sort((a,b)=>states[a].contact[j].block-states[b].contact[j].block);
   const i0=blockers[0],first=i0===undefined?Math.max(0,len-2):states[i0].contact[j].block;
   const heat=r.tiles.map((k,t)=>add(indices.map(i=>states[i].contact[j].cover[t]*live(i)*(states[i].area?1.55:1)*(1+food[i]/Math.max(1,unitStats[i].atk||1)))));
   const pressure=add(heat)*(r.tileTime||1)/cap;
   const alive=add(blockers.map(i=>states[i].block*live(i)));
   const station=add(heat.slice(Math.max(0,first-1),first+2))/(D*3);
   f.early+=w*add(heat.slice(0,mid))/D;f.late+=w*add(heat.slice(mid))/D;
   f.hold+=w*alive;f.nearPower+=w*station;f.firstImpact+=w*(1-first/len);
   f.sacFirst+=w*+wants.has(i0);f.damageZone+=w*log(pressure);
   f.uncovered+=w*heat.filter(v=>v===0).length/len;f.emptyRoad+=w*+(!r.fly&&i0===undefined);
   f.antiAir+=r.fly?w*log(pressure):0;f.airRisk+=r.fly?w*+(!add(heat)):0;
   f.contactBuff+=w*add(indices.map(i=>support(i)*states[i].contact[j].n*output[i]/(len*D)));
   f.frontCare+=w*add(blockers.map(i=>states[i].sac?0:support(i)*live(i)));
   f.hpLeft+=w*Math.exp(-Math.min(10,pressure));
   f.killSlack+=w*clamp(pressure);
   f.minPower=Math.min(f.minPower,log(pressure));f.minHealth=Math.min(f.minHealth,alive);
   f.backup+=w*+blockers.some(i=>states[i].contact[j].block>first&&!states[i].sac);
   f.blockHit+=w*+blockers.some(i=>states[i].contact[j].cover[states[i].contact[j].block]>0);
   f.frontCounter+=w*+(!r.fly&&i0!==undefined&&live(i0)<.4&&!wants.has(i0));
  }
  for(const row of a.blockFlow||[])for(const st of row.stations||[])f.stall+=(st.unsupportedSeconds||0)/demand;
  if(!paths.length)f.minPower=f.minHealth=0;
  for(const [k,v] of Object.entries(f))if(!Number.isFinite(v))throw Error('field feature '+k+' invalid '+v);
  const value={features:f,links:z.links,states};memo.set(id,value);return value;
 }
 return {unit,analyze,frozen,indices,paths};
}
export function candidates(m,sk,net){
 const out=propose(m,sk,net),{unit,analyze,frozen,indices,paths}=perception(m,sk);
 const {starts}=out,seen=new Set(starts.map(x=>signature(x.d)));
 function offer(op,name){
  if(!op||!sk.accepts(op))return;
  const d=m.make(op,starts[0].d);if(seen.has(signature(d)))return;
  seen.add(signature(d));starts.push({d,name});
 }
 const original=starts[0].d.operators;
 const blockLoss=(o,j)=>!paths[j].fly&&!o.some((x,i)=>unit(i,x).contact[j].block>=0);
 const locked=new Set([...frozen,...battleGrantRelations(m.c.p,original).flatMap(e=>[e.source,e.target])]);
 // Strengthen the least covered route and the exposure of the highest-output unit.
 // Only use an empty tile or the unit's own tile. Leave chains and grant recipients alone.
 const opts=[],active=original.map((o,i)=>unit(i,o)),taken=new Set(original.map(x=>x.key));
 const volume=paths.map((r,j)=>add(active.map(u=>u.contact[j].n*u.dps/(1+r.hp))));
 const totalPower=1+add(active.map(x=>x.dps));
 for(const i of indices){
  if(locked.has(i)||active[i].sac)continue;
  const y=active[i],canMove=y.contact.every(v=>v.block<0);
  const score=x=>{
   let s=0;
   for(const [j,r]of paths.entries()){
    const c=x.contact[j],weak=1/(1+volume[j]);
    s+=(x.dps/totalPower)*(Math.min(6,c.n)+.2*c.n)*weak;
    if(c.block>=0)s+=weak*(.2+(.9*+blockLoss(original,j)))*(x.block||0);
   }
   if(!x.block)s-=x.risk*x.dps/totalPower;
   if(x.heal)s+=add(indices.map(j=>x.healGrid.has(original[j].key)&&!active[j].sac&&j!==i?(active[j].dps/totalPower+.1*active[j].block):0));
   return s;
  };
  const prior=score(y);
  let best=null;
  for(const o of m.c.p.choices[i]){
   if(o.key!==original[i].key&&(!canMove||taken.has(o.key)))continue;
   const v=unit(i,o),delta=score(v)-prior;
   if(delta<.005||best&&best.delta>=delta)continue;
   const op=original.slice();op[i]=o;
   if(sk.accepts(op))best={i,o,delta,op};
  }
  if(best)opts.push(best);
 }
 opts.sort((a,b)=>b.delta-a.delta);
 if(opts.length)offer(opts[0].op,'lane');
 if(opts.length>1){
  const op=opts[0].op.slice(),used=new Set(op.map(x=>x.key));
  for(const x of opts.slice(1,3))if(!used.has(x.o.key)||op[x.i].key===x.o.key){op[x.i]=x.o;used.add(x.o.key)}
  offer(op,'lane+cover');
 }
 for(const x of starts){
  const a=analyze(x.d.operators);x.features=a.features;x.links=a.links;
 }
 return out;
}
