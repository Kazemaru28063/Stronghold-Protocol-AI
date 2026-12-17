// Choose a second line of fire together with the main unit, first defenders
// and healing cone. Rigid groups are not dismantled to manufacture a new front.
import {relationships}from'./moves.mjs';
import {unique}from'./foundation.mjs';
const order=(a,f)=>a.slice().sort((x,y)=>f(y)-f(x));
const sum=a=>a.reduce((s,x)=>s+x,0);
const xy=k=>k.split(',').map(Number);
function buckets(options){
 const result=new Map();
 for(const o of options){if(!result.has(o.key))result.set(o.key,[]);result.get(o.key).push(o)}
 return result
}
export function ward(m,base,focus){
 const {ctx,sk}=base,{ep,primary:C}=ctx,p=ep.p,raw=ep.analyze(base.root.operators),u=raw.units;
 const boss=raw.targets.find(t=>t.boss),kind=(+m.boss.bossId.split('_')[1]-1)%7+1;
 const N=u.length,I=u.map((_,i)=>i),slots=p.choices.map(buckets);
 const prob=sum(boss.samples.map(t=>t.weight));
 const lane=new Set(p.model.routes.flatMap(t=>t.tiles));
 const prof=(i,o)=>ep.fp.profile(i,o,false),seen=I.map(()=>new Map());
 function info(i,o){
  const k=o.key+o.dir;if(seen[i].has(k))return seen[i].get(k);
  const h=prof(i,o),[r,c]=xy(o.key);
  const reach=cells=>sum(boss.samples.map(t=>t.keys.some(k=>cells?.has(k))?t.weight:0))/prob;
  const alpha=reach(h.initial),beta=reach(h.active),z=reach(h.triggerRange||h.initial);
  const escort=sum([...h.active].map(t=>+lane.has(t)));
  const atk=.53*alpha+.98*beta+.35*z+.045*Math.min(5,escort);
  const y={r,c,h,atk,key:o.key};seen[i].set(k,y);return y
 }
 const force=I.map(i=>Math.log1p(Math.max(u[i].onDps,u[i].bossDps)/2000)+.1);
 const roles=order(I,i=>force[i]);
 const B=roles.find(i=>i!==C&&force[i]>.62&&!ep.members.includes(i));
 const guns=new Set([C,B].filter(i=>i!==undefined)),medics=order(I,i=>prof(i,base.root.operators[i]).healer).filter(i=>prof(i,base.root.operators[i]).healer>0);
 if(B===undefined||ep.members.length>=3)return ()=>[];
 const health=I.map(i=>1+u[i].stats.maxHp/2700+u[i].stats.def/320);
 const byArmor=order(I,i=>u[i].stats.def);
 const byAttack=order(I,i=>u[i].stats.atk);
 const protect=(i,a)=>sum(medics.map(j=>j!==i&&a[j].h.healGrid?.has(a[i].key)?Math.log1p(a[j].h.healer/100):0));
 const dist=(a,i,j)=>Math.hypot(a[i].r-a[j].r,a[i].c-a[j].c);
 const signature=op=>op.map(o=>o.key+o.dir).join('/');
 function quality(op){
  const a=op.map((o,i)=>info(i,o)),h=I.map(i=>protect(i,a));
  const value=I.map(i=>force[i]*(guns.has(i)?1:.55)+.2*(medics.includes(i)?1:0));
  const p=focus.projection(op);
  const burst=sum(I.map(i=>a[i].atk*value[i]))+1.5*p.quality;
  const pair=Math.min(a[B].atk,a[C].atk)+.45*p.quality;
  const care=sum([B,C].map(i=>Math.min(h[i],2.5)));
  const danger=I.map(i=>0),pressure=I.slice().filter(i=>!u[i].stats.flags?.untargetable&&!u[i].stats.flags?.stealth)
   .sort((i,j)=>(u[j].stats.taunt||0)-(u[i].stats.taunt||0)||a[j].c-a[i].c||a[i].r-a[j].r);
  if(kind===7){
   const cols=[...new Set(pressure.map(i=>a[i].c))];
   for(const [j,i]of pressure.entries()){
    const col=cols.indexOf(a[i].c);
    danger[i]=(col===0?2.6:col===1?1.65:col===2?.54:0)+(j===0?1.35:j===1?.87:0);
   }
  }else if(kind===1){
   for(const target of [byAttack[0],...(m.boss.bossId==='boss_8'?[byAttack.at(-1)]:[])]){
    for(const i of I)if(dist(a,i,target)<1.45)danger[i]+=2;
   }
  }else if(kind===2||kind===4){
   byArmor.forEach((i,j)=>{danger[i]=j<2?1.8:.22});
  }else if(kind===3){
   for(const i of I)if(lane.has(a[i].key))for(const j of I)if(dist(a,i,j)<1.61)danger[j]+=.77;
  }else if(kind===6){
   for(const i of I)for(const j of I)if(i!==j&&dist(a,i,j)<=1)danger[i]+=.62;
  }else if(kind===5){
   for(const i of I)if(lane.has(a[i].key))for(const j of I)if(dist(a,i,j)<=2)danger[j]+=.45;
  }
  const risk=sum(I.map(i=>danger[i]*(.65+value[i])/(health[i]+.55*h[i])));
  const anchor=sum(I.map(i=>lane.has(a[i].key)&&a[i].h.block>0?Math.min(3,health[i]+h[i]):0));
  const defense=care*.66-risk+.1*anchor;
  const sustain=burst+.72*defense+pair*1.25;
  return {sustain,burst,defense,pair,risk}
 }
 return (root,{stop=()=>false,emergency=false}={})=>{
  const locked=new Set(relationships(m,sk,root.operators).filter(e=>e.hard).flatMap(e=>[e.i,e.j]));
  const cache=new Map(),first={op:root.operators,...quality(root.operators)};
  const score=x=>x.sustain+(emergency?.35:0)*x.defense;
  let pool=[first];
  const priority=order(I.filter(i=>!guns.has(i)&&!locked.has(i)),i=>health[i]/(.7+force[i]))[0];
  const work=[B,C,priority,medics[0],B];
  for(const i of work){
   if(i===undefined||locked.has(i)||stop())continue;
   const now=[];
   for(const parent of pool){
    const op=parent.op,occupied=new Map(op.map((v,j)=>[v.key,j]));
    for(const [k,os]of slots[i]){
     const j=occupied.get(k);
     if(j!==undefined&&j!==i&&locked.has(j))continue;
     const moves=op.slice();
     if(j!==undefined&&j!==i){
      const choices=slots[j].get(op[i].key);
      if(!choices)continue;
      moves[j]=order(choices,a=>info(j,a).atk+.04*(a.dir===op[j].dir))[0]
     }
     const aim=o=>{
      const a=info(i,o);return a.atk+sum([C,B].map(y=>y!==i&&a.h.healGrid?.has(moves[y].key)?1.9:0));
     };
     const candidates=order(os,aim);
     for(const o of candidates.slice(0,i===C?4:1)){
      const seq=moves.slice();seq[i]=o;
      const sig=signature(seq);
      if(cache.has(sig)||!sk.accepts(seq)||!ep.admissible(seq))continue;
      const rec={op:seq,...quality(seq)};
      if(!Number.isFinite(score(rec)))continue;
      cache.set(sig,rec);now.push(rec);
     }
     if(stop())break
    }
    if(stop())break
   }
   const all=[...pool,...now];
   pool=[...new Set([order(all,score)[0],order(all,v=>v.sustain+.95*v.defense)[0],order(all,v=>v.burst+.35*v.pair)[0]])];
  }
  const bag=[...cache.values()];
  const group=[order(bag,score)[0],order(bag,v=>v.burst+v.pair+1.9*v.defense)[0],order(bag,v=>v.burst+.12*v.defense)[0],order(bag,v=>v.sustain+.65*v.pair)[0]];
  return unique(group.filter(Boolean).map(x=>({d:m.make(x.op,root),name:'cross-cover'})))
 }
}