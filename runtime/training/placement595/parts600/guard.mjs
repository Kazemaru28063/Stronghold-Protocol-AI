// Extension to the public proposal stage. No combat call, hidden wave, player ID or round lookup.
import {fieldDraw}from'../../placement/field-score.mjs';
const sum=a=>a.reduce((s,x)=>s+x,0);
const clip=x=>Math.max(0,Math.min(1,x));
export function guard({m,pool,rs,loc,routes,tank,dam,sac,finish,amp}){
 const {p,ep}=m.c,idx=p.recs.map((_,i)=>i);
 const flow=new Map();
 for(const r of routes)if(r.walk)for(const k of new Set(r.tiles))flow.set(k,(flow.get(k)||0)+r.w);
 function castValue(op){
  if(!rs.edges.length)return 0;
  const a=ep.analyze(op);
  const gains={};
  for(const link of rs.estimate(op).links){
   const j=link.target,grants=rs.edges.filter(e=>link.sources.includes(e.i)),seen=new Set();
   const use=rs.at(j,op[j]).uses*clip(a.units[j].survival??1);
   const amp=sum(grants.filter(e=>e.amp&&!seen.has(e.tag)&&seen.add(e.tag)).map(e=>e.amp*clip(a.units[e.i].survival??1)));
   for(const e of grants){
    if(e.amp||seen.has(e.tag))continue;
    seen.add(e.tag);
    const g=e.g,ids=g.bbStr.bond_type==='bond_self'?p.bonds[j]:String(g.bbStr.bond_id||'').split(',');
    const per=g.bb.bond_add_count||1;
    for(const id of new Set(ids))if(p.active.includes(id)){
     const add=Math.min(use,(g.bb.max_add_count_per_battle||Infinity)/per)*(per+amp);
     gains[id]=(gains[id]||0)+add;
    }
   }
  }
  return fieldDraw(m.s,{gains,bountyReward:0,talentReward:0,lpLoss:0})[1]
 }
 const candidates=pool.map((x,n)=>{
  const op=x.op,F=op.map((o,i)=>loc(i,o));
  const cast=castValue(op);
  let hold=0,depth=0,back=0,exposure=0;
  for(const [t,r]of routes.entries()){
   if(!r.walk)continue;
   // Attack and blocking are measured on the same route tiles. A station on a
   // side branch gives no cover to the other lanes, even if it is adjacent.
   const walk=r.tiles.map((k,j)=>{
    const i=op.findIndex((o,u)=>o.key===k&&F[u].block);
    const fire=sum(idx.map(b=>dam[b]*(F[b].touch[t].hits[j]+.45*(F[b].touch[t].hits[j-1]||0))));
    const heal=sum(idx.map(b=>b!==i&&F[b].heal?.has(k)?1:0));
    const worth=i<0?0:sac.has(i)?.4:Math.min(1.8,.7+tank[i]+.25*heal);
    return {k,i,fire,heal,worth,j,flow:flow.get(k)||0}
   });
   const stations=walk.filter(z=>z.i>=0&&z.j>0);
   for(const [j,v]of stations.entries()){
    if(sac.has(v.i))continue;
    const covered=v.fire/Math.max(.01,1.25+v.fire);
    const q=v.worth*(.35+.65*v.flow)*(.4+covered);
    hold+=r.w*q/(1+.5*j);back+=r.w*(j>0?covered:0)*v.flow;
    if(j===0)exposure+=r.w*dam[v.i]*(1-tank[v.i])*(1-.35*Math.min(1,v.heal));
   }
   // Redundancy at a choke is part of the component, not spare filler.
   const joint=stations.filter(v=>v.flow>.8&&!sac.has(v.i));
   depth+=r.w*Math.min(3,joint.length);
  }
  const combat=x.combat+1.25*hold+.85*depth+.75*back-1.5*exposure;
  const production=x.prep+.42*x.dyn+.55*cast;
  return {n,combat,production,depth,hold,back,exposure,cast,gap:x.gap,exit:x.exit};
 });
 const a=candidates[0];
 const score=x=>x.combat-a.combat+(x.production-a.production);
 function allowed(x){
  if(x.gap>a.gap+.001)return false;
  if(x.cast>a.cast+12&&x.combat+Math.min(6,(x.cast-a.cast)*.20)>=a.combat&&x.exit<=a.exit+.23)return true;
  if(x.depth+.5<a.depth||x.hold+.43<a.hold)return false;
  if(x.exit>a.exit+.09||x.production<a.production-.55||x.combat<a.combat-.8)return false;
  return true;
 }
 const order=candidates.filter(allowed).sort((a,b)=>score(b)-score(a));
 const head=score(order[0])>.65?order[0]:a;
 const d=finish(pool[head.n]);
 return {d,n:head.n,a,chosen:head,score:score(head),count:order.length,all:candidates}
}