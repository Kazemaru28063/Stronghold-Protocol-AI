// Occupancy around the terminal and an actual healing target. This pass uses terrain,
// public opponent geometry and kit ranges only. It is never handed an archived layout.
import {prepare,applyLayout}from'../../placement/environment.mjs';
import {nativeProfileBattle}from'../../placement/boss-preview.mjs';
import {DIR_VEC}from'../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/dir.js';
import {relationships}from'./moves.mjs';
import {unique}from'./foundation.mjs';
const xy=k=>k.split(',').map(Number),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const sum=a=>a.reduce((s,x)=>s+x,0);
const order=(a,f)=>a.slice().sort((x,y)=>f(y)-f(x));
function terrain(p){
 const e=prepare(p.s,91571),cells=new Set();
 try{
  applyLayout(e,p.base);
  const b=nativeProfileBattle(e);
  for(let r=0;r<21;r++)for(let c=0;c<21;c++)if(b.grid.inRect(r,c)){
   const t=b.grid.tile(r,c);if(t.height!=='HIGH'&&t.special!=='start'&&t.special!=='end')cells.add((r+7)*30+c)
  }
  return {cells,dt:b.dt||1/30}
 }finally{e.dispose()}
}
// Unlike a per-cell sum, a straight pass over several parts of the same leader is one hit.
function rebounds(land,o,keys,dur){
 let [r,c]=xy(o.key),[dr,dc]=DIR_VEC[o.dir],hit=false,score=0;
 const ok=()=>land.cells.has(Math.round(r+dr*.25)*30+Math.round(c+dc*.25));
 for(let t=0;t<dur;t+=land.dt){
  for(let j=0;j<4&&!ok();j++){[dr,dc]=[-dc,dr];hit=false}
  if(ok()){r+=1.5*dr*land.dt;c+=1.5*dc*land.dt}
  if(!hit&&keys.some(([y,x])=>(r-y)**2+(c-x)**2<=1.690001)){
   hit=true;score+=1
  }
 }
 return score
}
export function focusStudy(m,base){
 const {ctx,sk}=base,{ep,primary:main}=ctx,{p}=ep;
 const k=m.boss.bossId;
 const u=ep.analyze(base.root.operators),b=u.targets.find(x=>x.boss);
 const keys=b.keys.map(xy);
 const target=b.samples,interval=sum(target.map(t=>t.weight))||1;
 const profile=(i,o)=>ep.fp.profile(i,o,false),I=p.recs.map((_,i)=>i);
 const C=main,chosen=u.units[C].skillId;
 const land=chosen==='skchr_chen3_3'?terrain(p):null;
 const slots=p.choices.map(a=>new Map(a.map(o=>[o.key+o.dir,o])));
 const byCell=p.choices.map(a=>{const r=new Map();for(const o of a){if(!r.has(o.key))r.set(o.key,[]);r.get(o.key).push(o)}return r});
 const option=(i,key,dir)=>slots[i].get(key+dir);
 const hands=I.filter(i=>i!==C&&profile(i,base.root.operators[i]).healer>0&&!ep.members.includes(i));
 const maps=ep.p.model.routes.filter(x=>x.n>1);
 const drive=ep.p.model.routes.flatMap(r=>r.tiles),path=new Set(drive);
 const care=I.map(i=>profile(i,base.root.operators[i]).healer||0);
 const direct=I.map(()=>new Map());
 function sight(i,o){
  const z=direct[i],key=o.key+o.dir;if(z.has(key))return z.get(key);
  const h=profile(i,o);const mark=grid=>sum(target.map(t=>t.keys.some(k=>grid?.has(k))?t.weight/interval:0));
  const usual=mark(h.initial),burst=mark(h.active),trigger=mark(h.triggerRange||h.active);
  const vortex=mark(h.callbackControlRange||h.extraOn?.ground);
  const line=i===C&&land&&b.stationary?rebounds(land,o,keys,h.duration):0;
  const route=sum(maps.map(r=>Math.min(4,r.tiles.filter(t=>h.active.has(t)||h.initial.has(t)).length)));
  const away=dist(xy(o.key),b.center),on=path.has(o.key);
  const hit=usual*(1-h.uptime)+burst*h.uptime;
  const value=1.45*usual+2.2*burst+1.36*trigger+vortex*2+Math.log1p(line)*2.3+.07*route;
  const v={o,h,burst,usual,line,trigger,vortex,hit,value,on,away,route};
  z.set(key,v);return v
 }
 const lineups=p.choices[C].map(o=>sight(C,o));
 function projection(op){
  const x=sight(C,op[C]);
  const firing=(x.trigger>0||x.route>0);
  const charge=(firing?1:.23)*(1.3*Math.log1p(x.line)+1.1*x.vortex)+.4*x.trigger;
  return {passes:x.line,contact:x.trigger,wide:x.vortex,quality:charge}
 }
 function plans(seed,{stop=()=>false}={}){
  const op=seed.operators;
  const locked=new Set(relationships(m,sk,op).filter(e=>e.hard).flatMap(e=>[e.i,e.j]));
  const seen=new Set(),whole=[];
  function offer(a,kind){
   if(!a||!sk.accepts(a)||!ep.admissible(a))return;
   const code=a.map(z=>z.key+z.dir).join('|');if(seen.has(code))return;
   const w=sight(C,a[C]),med=sum(hands.map(i=>{
    const h=profile(i,a[i]);
    return h.healGrid?.has(a[C].key)?Math.log1p(care[i]/100):0
   }));
   const row=xy(a[C].key),edge=I.filter(i=>i!==C&&dist(row,xy(a[i].key))<1.6);
   const threshold=sum(I.map(i=>+(i!==C&&xy(a[i].key)[1]>row[1])));
   const avoid=(k==='boss_7'&&threshold<2?1:0)+(['boss_1','boss_8','boss_3','boss_10'].includes(k)?edge.length*.13:0);
   const q=w.value+Math.min(2,med*.9)-.28*+w.on-avoid;
   whole.push({a,kind,q,care:med,away:w.away,vortex:w.vortex,route:w.route,trigger:w.trigger,line:w.line});
   seen.add(code)
  }
  function change(a,i,o){
   if(!o)return;
   const v=a.slice(),j=a.findIndex(x=>x.key===o.key);
   if(j>=0&&j!==i){
    if(locked.has(j))return;
    v[j]=option(j,a[i].key,v[j].dir);if(!v[j])return
   }
   v[i]=o;return v;
  }
  function pair(a){
   if(stop()||!a)return;
   const aim=a[C],r=xy(aim.key);
   for(const i of order(hands,x=>care[x]).slice(0,3)){
    if(locked.has(i))continue;
    const points=[];
    for(const [k,os]of byCell[i]){
     if(k===aim.key)continue;
     const occ=a.findIndex(y=>y.key===k);if(occ>=0&&locked.has(occ)&&occ!==i)continue;
     const legal=os.filter(o=>profile(i,o).healGrid?.has(aim.key));
     if(!legal.length)continue;
     const o=order(legal,x=>sight(i,x).value)[0];
     const spacing=dist(r,xy(k)),exposed=xy(k)[1]-r[1];
     points.push({o,v:sight(i,o).value-.27*+path.has(k)+.1*spacing-.13*+(occ>=0),exposed})
    }
    if(!points.length)continue;
    const best=order(points,x=>x.v);
    for(const x of [best[0],...best.filter(z=>z.exposed>0).slice(0,1),...best.filter(z=>z.exposed<=0).slice(0,1)]){
     offer(change(a,i,x.o),'cover-main')
    }
   }
  }
  if(!locked.has(C)){
   const preferred=[...order(lineups,x=>x.value),...order(lineups,x=>x.line+x.trigger).slice(0,4)];
   const used=new Set();let rows=0;
   for(const x of preferred){
    if(stop()||rows>=13)break;
    if(used.has(x.o.key)&&rows>=4)continue;
    const z=change(op,C,x.o);if(!z)continue;
    used.add(x.o.key);rows++;offer(z,'firing-line');pair(z)
   }
  }else{
   // Try exchanging the terminal with a different feeding leaf/branch without
   // disconnecting the tree. Test the body and vortex, not just the end cell.
   for(const j of ep.members){
    if(stop())break;
    for(const o of byCell[C].get(op[j].key)||[]){
     const v=op.slice();v[C]=o;
     if(C!==j){
      v[j]=option(j,op[C].key,op[C].dir);if(!v[j])continue
     }
     offer(v,'feed-focus')
    }
   }
  }
  pair(op);
  const raw=[...order(whole,x=>x.q).slice(0,4),...order(whole,x=>x.line+x.vortex*3+x.q*.12).slice(0,3),
   ...order(whole,x=>x.care+x.q*.36).slice(0,3),...order(whole,x=>x.q+.3*x.away+.18*x.route).slice(0,2)];
  const positions=new Set();
  const v=order(whole,x=>x.q).filter(x=>!positions.has(x.a[C].key)&&positions.add(x.a[C].key)).slice(0,5);
  const options=unique([...raw,...v].map(x=>({d:m.make(x.a,seed),name:x.kind})));
  return {options,count:whole.length}
 }
 return {plans,projection,skill:chosen}
}