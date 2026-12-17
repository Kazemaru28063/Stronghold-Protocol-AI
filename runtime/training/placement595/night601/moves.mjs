// Never delete a useful grant to resolve a hypothetical conflict. Test a full move first.
// Each contact/production group can move across the map, including reflection.
// An optional hinge may flex; newly occupied cells are filled by a small matching problem.
import {swallowingTree}from'../../placement/placement-doctrine.mjs';
import {battleGrantRelations}from'../../placement/battle-grants.mjs';
import {frontOf}from'../../placement/relations-v127.mjs';
import {DIRS,DIR_VEC}from'../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/dir.js';
import {sacrificeUnits}from'../../placement/local-anchors.mjs';
import {traits}from'./mechanics.mjs';
const xy=k=>k.split(',').map(Number);
const sign=op=>op.map(o=>o.key+o.dir).join('|');
const mag=(p,q)=>Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1]);
const trans=(r,c,i)=>[(i&1?-1:1)*(i&4?c:r),(i&2?-1:1)*(i&4?r:c)];
const dir=Array.from({length:8},(_,j)=>Object.fromEntries(DIRS.map(k=>[k,DIRS.find(t=>DIR_VEC[t].join()===trans(...DIR_VEC[k],j).join())])));
export function relationships(m,sk,op){
 const p=m.c.p,edges=[];
 const link=(i,j,type,hard)=>{if(j>=0&&!edges.some(e=>e.i===i&&e.j===j))edges.push({i,j,type,hard})};
 const tree=swallowingTree(op,m.c.ep.members);
 for(const [i,j]of tree.edges)link(i,j,'food',true);
 for(const i of sk.r.support)for(const j of sk.r.receivers)if(p.neighbor(op,i)===j)link(i,j,'copy',true);
 for(const e of battleGrantRelations(p,op))if(e.front){
  const main=/^garrison_159_[ab]$/.test(e.givenGarrisonId)&&m.s.roster[e.target].name==='玛恩纳';
  link(e.source,e.target,main?'haste':'grant',main);
 }
 for(const g of p.edgeGroups)for(const e of g)if(e.weight>0&&p.neighbor(op,e.source,e.k)===e.target)link(e.source,e.target,'trigger',false);
 return edges
}
const key=o=>o.key+o.dir;
export function mover(m,sk,ctx){
 const {ep,p}=m.c,I=p.recs.map((_,i)=>i);
 const {path,focus}=traits(m),sac=new Set(sacrificeUnits(m.c));
 const cells=p.choices.map(cs=>{const a=new Map();for(const o of cs){if(!a.has(o.key))a.set(o.key,[]);a.get(o.key).push(o)}return a});
 const opts=p.choices.map(cs=>new Map(cs.map(o=>[key(o),o])));
 const eBoss=ctx?.ep.analyze(sk.anchor.d.operators).targets.find(t=>t.boss);
 const area=new Set(eBoss?.samples.flatMap(s=>s.keys)||[]),useful=new Map(),points=new Map();
 for(const {r,w,f}of path){
  for(const [j,k]of r.tiles.entries()){
   const weight=w*(.65+.65*(1-Math.abs(j/Math.max(1,r.tiles.length-1)-.56)));
   useful.set(k,(useful.get(k)||0)+weight);
   if(f.walk)points.set(k,(points.get(k)||0)+weight*f.walk);
  }
 }
 const cache=I.map(()=>new Map());
 function prop(i,o){
  const c=cache[i],k=key(o);if(c.has(k))return c.get(k);
  const h=ep.fp.profile(i,o,false);
  let contact=0,air=0,reveal=0,goal=0,hold=(points.get(o.key)||0)*Math.min(2,h.block||0);
  for(const [t,w]of useful){
   const reach=h.initial.has(t)?1:h.active.has(t)?.65:0;
   contact+=reach*w;if(h.skillAir||h.baseAir)air+=reach*w;
   if(h.baseReveal?.has(t))reveal+=w;
  }
  if(area.size)for(const t of area)goal=Math.max(goal,+h.initial.has(t)+1.25*+h.active.has(t));
  const a=xy(o.key),value={h,xy:a,contact,hold,raw:(Math.log1p(contact)+focus.air*Math.log1p(air)+focus.INVISIBLE*Math.log1p(reveal))*(.7+.25*Math.log1p((h.dps||0)/300))+hold*.55+goal*(ctx?.primary===i?3.5:1.3)};
  c.set(k,value);return value;
 }
 function alternatives(op,{wide=false,stop=()=>false}={}){
  const edges=relationships(m,sk,op),taken=new Map(op.map((x,i)=>[x.key,i])),pos=op.map(o=>xy(o.key));
  const fixed=new Set(sk.requireKeys?[...sk.r.gravels]:[]),solid=new Set(edges.filter(x=>x.hard).map(e=>e.i));
  const main=ctx?.primary??I.slice().sort((i,j)=>prop(j,op[j]).h.dps-prop(i,op[i]).h.dps)[0];
  const seen=new Set([sign(op)]),buckets=new Map();
  const ally=I.map(i=>prop(i,op[i])),use=ally.map((u,i)=>sac.has(i)?-.6:1+.24*u.h.block+(i===main?3:0));
  const guide=(i,o,a)=>{
   const z=prop(i,o);let s=z.raw;
   if(z.h.healer>0)for(const j of I)if(i!==j&&z.h.healGrid?.has(a[j].key))s+=.53*use[j];
   return s
  };
  function put(a,kind,price=0){
   const code=sign(a);if(seen.has(code))return;seen.add(code);
   if(!sk.accepts(a)||ctx&&!ctx.ep.admissible(a))return;
   let v=0,t=0,shield=0;
   const loc=a.map(o=>xy(o.key)),score=I.map(i=>guide(i,a[i],a));
   for(const i of I){
    v+=score[i];if(prop(i,a[i]).h.healGrid?.has(a[main].key)&&i!==main)shield++;
    if(i!==main&&mag(loc[i],loc[main])<=1)t++;
   }
   let y=0;for(const e of edges)if(p.neighbor(a,e.i)===e.j)y+=e.hard?.6:.3;
   const iso=-(t*(focus.area+(ctx?.m?.boss?.bossId==='boss_7'?.25:0)));
   const x={op:a,kind,raw:v+y+.35*shield+iso,ward:score[main]+2.5*shield+y+.12*v+iso,price};
   if(!buckets.has(kind))buckets.set(kind,[]);
   buckets.get(kind).push(x)
  }
  // A comparison for people outside of all groups. Also admit soft-link breaks
  // only on completed boards with all protected assignments checked.
  const occupied=new Set(op.map(x=>x.key));
  for(const i of I){
   if(stop())break;
   const best=new Map();
   for(const o of p.choices[i]){
    if(o.key===op[i].key){if(o.dir!==op[i].dir){const a=op.slice();a[i]=o;put(a,'face')}continue}
    if(fixed.has(i)||occupied.has(o.key))continue;
    const s=guide(i,o,op),z=best.get(o.key);
    if(!z||z.s<s)best.set(o.key,{o,s});
   }
   const near=[...best.values()].sort((x,y)=>y.s-x.s);
   for(const x of near.slice(0,wide?5:3)){const a=op.slice();a[i]=x.o;put(a,'walk')}
   for(const j of I)if(j<i&&!fixed.has(i)&&!fixed.has(j)){
    const a=op.slice(),u=opts[i].get(op[j].key+op[i].dir),v=opts[j].get(op[i].key+op[j].dir);
    if(!u||!v)continue;
    a[i]=u;a[j]=v;put(a,'exchange');
   }
  }
  const shapes=new Map();
  function shape(g,type){
   if(g.length<2||g.some(i=>fixed.has(i)))return;
   const k=g.slice().sort().join();if(!shapes.has(k))shapes.set(k,{g,type})
  }
  for(const choice of [edges,edges.filter(e=>e.hard)]){
   const parts=I.map(i=>new Set([i]));
   for(const {i,j}of choice)for(const h of [...parts[j]]){parts[i].add(h);parts[h]=parts[i]}
   for(const x of new Set(parts))shape([...x],'component');
  }
  // While retaining a feeding subtree, rotate the recipient/group around its contact point.
  for(const e of edges){
   const g=new Set([e.i,e.j]);for(const x of edges)if(x.j===e.j)g.add(x.i);
   shape([...g],e.type==='food'?'hinge':'group')
  }
  shape(I,'whole');
  let attempts=0;
  function materialize(g,type,j,v){
   const root=g[0],p0=pos[root],p1=xy(v),used=new Set(),shifted=op.slice(),evicted=[];

   for(const i of g){
    const [dr,dc]=trans(pos[i][0]-p0[0],pos[i][1]-p0[1],j),k=(p1[0]+dr)+','+(p1[1]+dc);
    const o=opts[i].get(k+dir[j][op[i].dir]);if(!o)return;
    const who=taken.get(k);if(who!==undefined&&!g.includes(who)){
     if(fixed.has(who))return;evicted.push(who)
    }
    used.add(k);shifted[i]=o;
   }
   // Do not reject because an unrelated unit occupies the ideal receiving cell.
   const open=g.map(i=>op[i].key).filter(k=>!used.has(k));
   const free=[...open];
   evicted.sort((i,j)=>open.filter(k=>cells[i].has(k)).length-open.filter(k=>cells[j].has(k)).length);
   let checks=0;
   function assign(i){
    if(++checks>28)return false;
    if(i===evicted.length)return true;
    const a=evicted[i];
    for(const k of free.slice().sort((u,v)=>mag(pos[a],xy(u))-mag(pos[a],xy(v)))){
     const x=opts[a].get(k+op[a].dir);if(!x||used.has(k))continue;
     shifted[a]=x;used.add(k);
     if(assign(i+1))return true;
     used.delete(k)
    }
    return false
   }
   if(!assign(0))return;
   // A receiver can fire in a different direction after translation.
   for(const i of [...g,...evicted]){
    if(solid.has(i)||edges.some(e=>e.i===i))continue;
    const ranked=cells[i].get(shifted[i].key);
    shifted[i]=ranked.reduce((a,b)=>guide(i,b,shifted)>guide(i,a,shifted)+.03?b:a,shifted[i]);
   }
   put(shifted,type,evicted.length);
  }
  for(const {g,type}of shapes.values()){
   if(stop())break;
   const keys=[...cells[g[0]].keys()].sort((a,b)=>mag(xy(a),pos[g[0]])-mag(xy(b),pos[g[0]]));
   for(const v of keys){
    if(stop())break;
    for(let j=0;j<8;j++){attempts++;materialize(g,type,j,v)}
   }
  }
  const out=new Map();
  for(const [kind,b]of buckets){
   const n=wide?5:3;
   for(const metric of ['raw','ward'])for(const o of b.sort((x,y)=>y[metric]-x[metric]).slice(0,n))out.set(sign(o.op),o);
   // Fixed stratification avoids dropping less aggressive placements.
   for(let j=1;j<=(wide?3:2);j++){const o=b[Math.floor(b.length*j/4)];out.set(sign(o.op),o)}
  }
  return {edges,shapes:[...shapes.values()].map(z=>z.g),legal:[...buckets.values()].reduce((a,b)=>a+b.length,0),attempts,options:[...out.values()]};
 }
 return alternatives
}