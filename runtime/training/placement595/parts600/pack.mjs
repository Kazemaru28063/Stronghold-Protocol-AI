// All inference is confined to public planning geometry, actual roster and prep effects.
// No RNG, trial simulator, opponent waves from settlement, or battle labels.
import {frontOf} from '../../placement/relations-v127.mjs';
import {swallowingTree} from '../../placement/placement-doctrine.mjs';
import {battleGrantRelations} from '../../placement/battle-grants.mjs';
import {sacrificeUnits} from '../../placement/local-anchors.mjs';
import {fieldDraw} from '../../placement/field-score.mjs';
import {roles} from '../first597/roles.mjs';
const sum=a=>a.reduce((u,v)=>u+v,0), xy=k=>k.split(',').map(Number);
const at=(o,k=1)=>frontOf(...xy(o.key),o.dir,k).join(',');
const key=o=>o.key+o.dir,hash=op=>op.map(key).join('|');
const pos=(z,i)=>z.find(x=>x.i===i)?.o;
const clamp=x=>Math.min(1,Math.max(0,x));
function put(a,k,v){if(!a.has(k))a.set(k,[]);a.get(k).push(v)}
// One name can have a contact, cover and production role on the same cell.
export function pack(m,sk,initial,hooks=null){
 const start=performance.now();
 const {s,c}=m,{p,ep}=c,rs=roles(c),base=initial.operators;
 const idx=base.map((_,i)=>i),paths=p.model.routes.filter(r=>r.tiles.length),N=base.length;
 const total=sum(paths.map(r=>r.n))||1,sac=new Set(sacrificeUnits(c)),egir=new Set(ep.members);
 const hard=new Set(sk.requireKeys?[...sk.r.gravels,...sk.guards.map(t=>base.findIndex(x=>x.key===t))]:[]);
 const options=p.choices.map(cc=>new Map(cc.map(o=>[key(o),o])));
 const byCell=p.choices.map(cc=>{const a=new Map();for(const o of cc)put(a,o.key,o);return a});
 const powers=idx.map(i=>ep.fp.profile(i,base[i],false)),station=idx.map(i=>powers[i].stats);
 const tank=idx.map(i=>clamp(((station[i]?.maxHp||1000)/2750+.65*(station[i]?.def||0)/520+.18*(powers[i].block||0)-.7)/1.35));
 const main=idx.map(i=>(powers[i].dps||0)*(1+.22*+p.recs[i].isGolden));
 const scale=Math.max(1,...main),dam=main.map(x=>x/scale);
 const prep=op=>{const a=p.staticGrowth(op);return fieldDraw(s,{gains:a.gains,talentReward:0,bountyReward:0})[1]+(a.talentReward||0)};
 const oldPrep=prep(base);
 const forced=sk.r.support.flatMap(i=>sk.r.receivers.filter(j=>p.neighbor(base,i)===j).map(j=>({i,j,k:1,tag:'duo'})));
 const tree=swallowingTree(base,ep.members);
 const swallow=tree.edges.map(([i,j])=>({i,j,k:1,tag:'feed'}));
 const list=p.edgeGroups.map(g=>g.filter(e=>e.type!=='battle').sort((a,b)=>b.weight-a.weight)).filter(g=>g.length);
 const pinned=idx.map(i=>hard.has(i)?base[i].key:null);
 // Optimize directed prep grants as a whole. A emits to B who may in turn refer back to A.
 const onBoard=base.map((o,i)=>byCell[i].get(o.key).filter(v=>list.some(g=>g.some(e=>e.source===i&&at(v,e.k)===base[e.target].key))&&v.dir!==o.dir));
 let twist=base,twistVal=oldPrep;
 let checked=0;
 function point(i,o){
  if(checked>=80)return;
  if(i===N){
   if(o===base||!sk.accepts(o))return;
   checked++;const v=prep(o);
   if(v>twistVal+1e-5){twist=o;twistVal=v}
   return;
  }
  point(i+1,o);
  if(!egir.has(i))for(const v of onBoard[i]){const a=o.slice();a[i]=v;point(i+1,a)}
 }
 if(onBoard.some(a=>a.length))point(0,base);
 const grants=battleGrantRelations(p,twist).filter(e=>e.front).map(e=>({i:e.source,j:e.target,k:1,tag:'grant'}));
 const edges=[...forced,...swallow,...grants],busy=new Set(edges.map(e=>e.i));
 const bySource=new Map();
 for(const e of list.flat())if(e.weight>0&&!busy.has(e.source)&&!egir.has(e.source)){
  const same=p.neighbor(twist,e.source,e.k)===e.target;
  const u=e.weight*(same?1.06:1);
  if(!bySource.has(e.source)||bySource.get(e.source).w<u)bySource.set(e.source,{i:e.source,j:e.target,k:e.k,w:u,tag:e.type});
 }
 // Distinct cast grants can share a recipient, identical IDs cannot.
 for(const e of rs.edges)if(!busy.has(e.i)&&!bySource.has(e.i)){
  const j=p.neighbor(twist,e.i);if(j>=0&&rs.estimate(twist).links.some(x=>x.target===j&&x.sources.includes(e.i)))bySource.set(e.i,{i:e.i,j,k:1,tag:'cast'});
 }
 edges.push(...bySource.values());
 // Enumerate translations of a skeleton. Only preserve the hinge positions of the tree.
 const treeParents=new Set(swallow.map(e=>e.j));
 const treeHinge=new Set([...treeParents,...ep.members.filter(i=>main[i]>=.8*scale)]);
 const leaf=e=>e.tag==='feed'&&!treeHinge.has(e.i);
 const shapes=[];
 const groups=idx.map(i=>new Set([i]));
 for(const e of edges){
  const a=groups[e.i],b=groups[e.j];
  if(a!==b)for(const i of b){a.add(i);groups[i]=a}
 }
 for(const g of new Set(groups)){
  const es=edges.filter(e=>g.has(e.i));
  const root=[...g].sort((a,b)=>+treeParents.has(b)-+treeParents.has(a)||es.filter(e=>e.j===b).length-es.filter(e=>e.j===a).length||dam[b]-dam[a])[0];
  const all=[];
  const incoming=es.map(e=>{const inv=new Map();for(const o of p.choices[e.i])put(inv,at(o,e.k),o);return inv});
  const placed=new Map(),occupied=new Set();
  function enumerate(){
   if(all.length>=1800)return;
   if(placed.size===g.size){all.push([...placed].map(([i,o])=>({i,o,free:!es.some(e=>e.i===i)})));return}
   // Fit mandatory cells before flexible leaves. Multiple links must name a single legal square.
   const missing=[...g].filter(i=>!placed.has(i));
   const i=!placed.size?root:missing.filter(u=>es.some(e=>e.i===u&&placed.has(e.j)||e.j===u&&placed.has(e.i))).sort((a,b)=>+treeHinge.has(b)-+treeHinge.has(a))[0];
   if(i==null)return;
   const req=es.find(e=>e.j===i&&placed.has(e.i));
   const out=es.find(e=>e.i===i&&placed.has(e.j));
   const fixed=req?at(placed.get(req.i),req.k):pinned[i];
   let opts=out?(incoming[es.indexOf(out)].get(placed.get(out.j).key)||[]):fixed?byCell[i].get(fixed)||[]:p.choices[i];
   const used=new Set();
   for(const o of opts){
    if(occupied.has(o.key)||fixed&&fixed!==o.key||pinned[i]&&pinned[i]!==o.key)continue;
    if(es.some(e=>e.i===i&&placed.has(e.j)&&at(o,e.k)!==placed.get(e.j).key||e.j===i&&placed.has(e.i)&&at(placed.get(e.i),e.k)!==o.key))continue;
    // Preserve relative offsets among the core tree nodes, loosen the ends.
    if(es.some(e=>!leaf(e)&&e.tag==='feed'&&(e.i===i&&o.dir!==base[i].dir)))continue;
    if(!es.some(e=>e.i===i)&&used.has(o.key))continue;
    used.add(o.key);placed.set(i,o);occupied.add(o.key);enumerate();placed.delete(i);occupied.delete(o.key);
   }
  }
  enumerate();
  // When a board has no complete shape, preserve the legal prior; never invent space.
  shapes.push({root,ids:[...g],es,all,priority:g.size*4+Math.max(...[...g].map(i=>dam[i]+tank[i]+ +hard.has(i)*36))});
 }
 shapes.sort((a,b)=>b.priority-a.priority);
 // Find both common chokepoints and viable individual interception points.
 const routes=paths.map(r=>({...r,w:r.n/total,walk:!r.fly&&!r.enemies?.every(e=>e.unblockable&&e.n>0)}));
 const open=new Set(p.choices.flat().map(o=>o.key));
 const pointSet=[...new Set(routes.flatMap(r=>r.tiles))].filter(k=>open.has(k));
 function distance(a,b){const [y,x]=xy(a),[j,l]=xy(b);return Math.abs(y-j)+Math.abs(x-l)}
 const distCache=new Map();
 function dist(a,b){let id=a+'~'+b; if(!distCache.has(id))distCache.set(id,distance(a,b));return distCache.get(id)}
 function zone(center){
  const target=routes.map(r=>{
   const weights=r.tiles.map((k,i)=> (open.has(k)||!r.walk?0:3)+dist(k,center)+.7*Math.abs(i/(r.tiles.length||1)-.59)+(i===r.tiles.length-1?.8:0));
   const j=weights.indexOf(Math.min(...weights));return {k:r.tiles[j],j}
  });
  const reach=sum(routes.map((r,t)=>r.w*(1/(1+dist(target[t].k,center))-.55*Math.abs(target[t].j/r.tiles.length-.6))));
  return {center,target,reach};
 }
 const ranked=pointSet.map(zone).sort((a,b)=>b.reach-a.reach);
 const zones=[];
 for(const z of ranked)if(zones.length<3&&zones.every(h=>dist(h.center,z.center)>=2))zones.push(z);
 for(const r of routes)if(r.w>.2&&zones.length<4){const k=r.tiles.filter(x=>open.has(x));if(k.length){let c=k[Math.floor(.5*k.length)];if(zones.every(x=>dist(x.center,c)>=2))zones.push(zone(c))}}
 const srcs=new Set(rs.edges.map(e=>e.i)),amp=new Set(rs.edges.filter(e=>e.amp).map(e=>e.i));
 const caches=idx.map(()=>new Map());
 function loc(i,o){
  const a=caches[i],h=key(o);if(a.has(h))return a.get(h);
  const f=ep.fp.profile(i,o,false),dps=Math.max(0,f.dps||0);
  const touch=routes.map(r=>{
   const hits=r.fly&&!f.baseAir&&!f.skillAir?r.tiles.map(()=>0):r.tiles.map(k=>clamp((f.coverage.get(k)||0)/Math.max(1,.7*dps)));
   return {hits,sum:sum(hits),j:r.walk?r.tiles.indexOf(o.key):-1}
  });
  const v={touch,dps,heal:f.healer>0?f.healGrid:null,block:f.block>0,burn:+(f.terrainDamage>0),survive:tank[i],p:dam[i]};a.set(h,v);return v;
 }
 const candidate=new Map();
 function add(op,kind,area,score=0,d=null){
  const id=hash(op);if(candidate.has(id)||!sk.accepts(op))return false;
  const a=prep(op);
  if(a+.001<oldPrep&&kind!=='cast')return false;
  candidate.set(id,{op,kind,area,score,d,prep:a});return true
 }
 add(base,'prior',null,0,initial);add(twist,'turn',null);
 // At each possible battle area, place whole components. A covered square is shared by all
 // duties of its owner. Two owners never reserve the same square.
 for(const z of zones){
  const views=idx.map(()=>new Map()),bestAt=idx.map(()=>new Map());
  function value(i,o){
   const a=views[i],h=key(o);if(a.has(h))return a.get(h);
   const f=loc(i,o);
   let v=0,cover=[],heal=0,risk=0;
   for(const [t,r]of routes.entries()){
    const x=f.touch[t],y=z.target[t],j=y.j,hits=x.hits;
    let atZone=.48*hits[j]+.24*(hits[j-1]||0)+.16*(hits[j+1]||0)+.12*(hits[j-2]||0);
    const hit=x.sum/Math.max(4,hits.length),near=x.j>=0?1/(1+Math.abs(x.j-j)):0;
    const safety=x.j<0?0:(x.j<j?1:.6);
    const hand=near>0&&f.block?1:0;
    const blocking=hand*(.12+.4*near+.26*+(x.j>=j&&x.j<=j+2));
    const care=f.heal?.has(y.k)?1:0;
    const reach=f.p*(1.6*hit+.92*atZone+.08*Math.min(x.sum,4));
    const targets=clamp(.5*hit+atZone);
    v+=r.w*(reach+(.26+f.survive)*blocking-(1.05-f.survive)*safety*(sac.has(i)?0:amp.has(i)?2:1.15)+.5*care);
    heal+=r.w*care;risk+=r.w*safety;
    cover.push({t,guard:hand*(.15+.85*near)*(.4+.6*f.survive),fire:f.p*targets,atZone});
   }
   if(sac.has(i))v+=2*risk+.5*f.burn;else v-=.72*f.burn;
   if(egir.has(i)&&tree.leaves.includes(i))v*=1.45;
   if(amp.has(i))v-=risk;
   const a1={o,i,v,cover,heal,risk,f};a.set(h,a1);return a1;
  }
  function best(i,k){
   const a=bestAt[i];if(!a.has(k))a.set(k,byCell[i].get(k).map(o=>value(i,o)).sort((x,y)=>y.v-x.v)[0]);return a.get(k)
  }
  let beam=[{a:[],cells:new Set(),v:0,fire:routes.map(()=>0),guard:routes.map(()=>0)}];
  for(const g of shapes){
   if(!beam.length)break;
   const ranked=g.all.map(b=>{
    const a=b.map(({i,o,free})=>free?best(i,o.key):value(i,o));
    return {a,v:sum(a.map(x=>x.v))};
   }).sort((a,b)=>b.v-a.v);
   const next=[];
   for(const b of beam){
    let take=0;
    for(const u of ranked){
     if(u.a.some(x=>b.cells.has(x.o.key)))continue;
     const fire=b.fire.slice(),guard=b.guard.slice();let v=b.v+u.v;
     for(const x of u.a){
      for(const y of x.cover){
       const t=y.t;fire[t]+=y.fire;guard[t]+=y.guard;
      }
      if(x.f.heal)for(const h of [...b.a,...u.a])if(x!==h&&x.f.heal.has(h.o.key)&&!sac.has(h.i))v+=.11*h.f.p+.38*h.risk;
      if(!sac.has(x.i))for(const h of b.a)if(h.f.heal?.has(x.o.key))v+=.11*x.f.p+.38*x.risk;
     }
     for(const [t,r]of routes.entries()){
      v+=r.w*(.92*(Math.sqrt(fire[t])-Math.sqrt(b.fire[t]))+2.1*(Math.min(1,guard[t])-Math.min(1,b.guard[t])));
     }
     next.push({b,u,v,fire,guard});
     if(++take>=14)break;
    }
   }
   beam=next.sort((a,b)=>b.v-a.v).slice(0,10).map(({b,u,v,fire,guard})=>({a:[...b.a,...u.a],cells:new Set([...b.cells,...u.a.map(x=>x.o.key)]),v,fire,guard}));
  }
  for(const b of beam)if(b.a.length===N){
   const op=idx.map(i=>pos(b.a,i));if(add(op,'zone',z.center,b.v))break
  }
  // Also move only the combat role near that zone. A production component stays whole.
  let op=twist.slice(),used=new Set(op.map(x=>x.key));
  for(const g of shapes){
   for(const i of g.ids)used.delete(op[i].key);
   let pick=null,score=sum(g.ids.map(i=>value(i,op[i]).v))+.05;
   for(const chunk of g.all){
    if(chunk.some(x=>used.has(x.o.key)))continue;
    const opts=chunk.map(({i,o,free})=>free?best(i,o.key):value(i,o));
    const u=sum(opts.map(a=>a.v));if(u>score){pick=opts;score=u}
   }
   if(pick){const trial=op.slice();for(const x of pick)trial[x.i]=x.o;if(sk.accepts(trial)&&prep(trial)+.001>=oldPrep)op=trial}
   for(const i of g.ids)used.add(op[i].key);
  }
  add(op,'shift',z.center);
 }
 if(rs.edges.some(e=>!e.amp))for(const a of rs.proposals(twist,sk.accepts))add(a.op,'cast',a.cell,a.v);
 // Every complete placement is judged without a fight. Evaluate the same coverage,
 // granted traits, fragility and route support budget for every proposal, including the prior.
 function metric(x){
  const op=x.op,a=ep.analyze(op),f=rs.estimate(op).features,live=i=>clamp(a.units[i].survival??1);
  let contact=0,guard=0,safe=0,fire=0,anchor=0,gap=0;
  for(const [t,r]of routes.entries()){
   const g=op.map((o,i)=>loc(i,o)),holes=r.tiles.map(()=>0),stops=r.tiles.map(()=>0);
   for(const [i,z]of g.entries()){
    const b=z.touch[t];
    const amp=1+(egir.has(i)&&tree.leaves.includes(i)?.55:0);
    for(let k=0;k<holes.length;k++)holes[k]+=amp*b.hits[k]*(.25+.75*live(i))*z.p;
    if(b.j>=0&&z.block)stops[b.j]+=(sac.has(i)?.8:.25+.5*tank[i]+.25*live(i));
    contact+=r.w*amp*z.p*(.35+.65*live(i))*Math.min(1,b.sum/4);
    if(!sac.has(i)&&b.j>=0)safe-=r.w*(1-tank[i])*(.75*z.p+.6*+srcs.has(i));
   }
   const local=holes.map((x,i)=>x+.6*(holes[i-1]||0)+.35*(holes[i+1]||0));
   const front=stops.findIndex(x=>x>0),last=stops.findLastIndex(x=>x>0);
   if(r.walk){
    guard+=r.w*Math.min(1.6,sum(stops));
    gap+=r.w*+(front===-1);
    anchor+=r.w*(.6*Math.log1p(local[front]||0)+.4*Math.log1p(local[last]||0));
   }
   fire+=r.w*sum(holes.map(h=>Math.sqrt(h)))/Math.max(1,holes.length);
  }
  for(const i of idx)if(!sac.has(i))safe+=live(i)*(.55*dam[i]+.4*+srcs.has(i));
  const dyn=fieldDraw(s,{gains:a.dynamicByBond||{},bountyReward:0,talentReward:0})[1];
  const prep=x.prep;
  const growth=prep+.42*dyn+1.65*Math.log1p(f.castGain);
  const combat=1.42*contact+3.6*fire+safe+.85*guard+1.6*anchor-3.5*gap+3*f.covered+3*f.effective-8*f.exitRate-1.2*f.lost;
  const u=growth+combat;
  if(!Number.isFinite(u))throw Error('nonfinite plan');
  return {...x,growth,combat,u,dyn,cast:f.castGain,exit:f.exitRate,contact,anchor,gap};
 }
 const pool=[...candidate.values()].map(metric),a=pool[0];
 const first=pool.filter(x=>x.kind==='prior'||x.gap<=a.gap+.001&&x.exit<=a.exit+.095&&x.growth+.55>=a.growth&&x.combat+.85>=a.combat).sort((x,y)=>y.u-x.u)[0];
 const pick=first.u>=a.u+.48?first:a;
 const best=pool.filter(x=>x.kind==='turn'||x.kind==='prior').at(-1);
 const finish=x=>x.d??=m.make(x.op,initial);
 const combat=pool.filter(z=>z.gap<=a.gap+.001).sort((x,y)=>y.combat-x.combat)[0];
 const rich=pool.filter(z=>z.gap<=a.gap+.001).sort((x,y)=>y.growth-x.growth)[0];
 const data=x=>{const {op,d,...rest}=x;return rest};
 const result={d:finish(pick),only:finish(best),combat:finish(combat),rich:finish(rich),detail:{index:pool.indexOf(pick),turn:pool.indexOf(best),combat:pool.indexOf(combat),rich:pool.indexOf(rich),pool:pool.map(data),areas:zones.map(x=>x.center),components:shapes.filter(g=>g.ids.length>1).map(g=>({units:g.ids,num:g.all.length,links:g.es})),checked}};
 if(hooks)result.ext=hooks({m,sk,initial,pool,pick,rs,loc,routes,tank,dam,sac,finish,amp});
 result.ms=performance.now()-start;return result;
}
