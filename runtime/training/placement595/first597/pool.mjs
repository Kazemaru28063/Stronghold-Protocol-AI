import {setup,read,write,gz} from '../common.mjs';
import {skeleton} from '../skeleton.mjs';
import {roles} from './roles.mjs';
import {healthCost} from '../../value389/reprice453/health.mjs';
import {signature} from '../../placement/environment.mjs';
import {freemem}from'node:os';
import {setTimeout as sleep}from'node:timers/promises';
export function propose(m,sk,net){
 const starts=[],seen=new Set(),b=roles(m.c),t=performance.now();
 function add(d,name){
  if(!d||!sk.accepts(d.operators)||seen.has(signature(d)))return;
  const {features,links}=b.estimate(d.operators);
  starts.push({d,name,features,links});seen.add(signature(d));
 }
 const base=net.starts[0]?.d||sk.anchor.d;
 add(base,'student');add(sk.anchor.d,'anchor');
 for(const {d,source}of net.starts.slice(1))add(d,source);
 const basic=starts.length;
 for(const v of b.proposals(base.operators,sk.accepts))add(m.make(v.op,base),'joint');
 // Change a single facing to cover a route without evicting any other occupant.
 // Don't turn a transfer source away from its partner.
 for(const ref of [starts[0],...starts.filter(x=>x.name==='joint').slice(0,1)]){
  let best=null;
  const op=ref.d.operators;
  for(const [i,old]of op.entries()){
   if(m.c.ep.members.includes(i)||b.edges.some(x=>x.i===i)||sk.r.support.includes(i))continue;
   const start=b.at(i,old);if(start.heal>0)continue;
   for(const pos of m.c.p.choices[i])if(old.key===pos.key&&old.dir!==pos.dir){
    const y=b.at(i,pos),delta=y.dps*y.contact-start.dps*start.contact;
    if(delta>0&&(!best||delta>best.delta)){
     const l=op.slice();l[i]=pos;
     if(sk.accepts(l))best={l,delta};
    }
   }
  }
  if(best)add(m.make(best.l,ref.d),ref.name+'+cover');
  // One empty-cell option for covering safe output, one for a healer covering
  // useful recipients. Never evict a core, turn away a grant or break a chain.
  const occupied=new Set(op.map(x=>x.key)),lock=new Set([...sk.r.support,...sk.r.receivers,...sk.r.gravels,...m.c.ep.members,...ref.links.flatMap(e=>[e.target,...e.sources])]);
  const units=op.map((x,i)=>b.at(i,x)),power=units.reduce((v,y)=>v+y.dps,1),opt=[null,null];
  for(const [i,y]of units.entries()){
   if(lock.has(i)||y.block>0&&!y.heal)continue;
   const type=y.heal>0?1:0;
   const value=o=>{
    const v=b.at(i,o);
    if(type){
     const grid=m.c.ep.fp.profile(i,o,false).healGrid;
     return units.reduce((r,z,j)=>r+(i!==j&&grid?.has(op[j].key)?z.dps*z.contact/power+.12*+(z.block>0):0),0)-.4*v.risk-.5*v.burn;
    }
    return v.dps/power*(v.contact-.55*v.risk-.7*v.burn);
   };
   const prev=value(op[i]);
   for(const pos of m.c.p.choices[i]){
    if(occupied.has(pos.key)&&op[i].key!==pos.key)continue;
    const delta=value(pos)-prev;
    if(delta<=.02||delta<=(opt[type]?.delta??0))continue;
    const l=op.slice();l[i]=pos;
    if(sk.accepts(l))opt[type]={delta,l};
   }
  }
  for(const [i,y] of opt.entries())if(y)add(m.make(y.l,ref.d),ref.name+(i?'+heal':'+reach'));
 }
 return {starts,basic,anchor:starts.findIndex(x=>signature(x.d)===signature(sk.anchor.d)),price:healthCost(m.q.t,m.s.lp,1),hp:m.s.lp,planMs:performance.now()-t};
}
async function main(){
 const [i,n]=process.argv.slice(2).map(Number);
 for(const [j,q]of read('first597/cases.json').entries()){
  if(j%n!==i)continue;
  while(freemem()<6.35*2**30)await sleep(1000);
  const net=gz('first597/network/'+q.id+'.json.gz'),m=setup(q),sk=skeleton(m);
  const out=propose(m,sk,net);out.totalMs=net.ms+out.planMs;
  if(q.split==='train'){
   const verified=read('labels/'+q.id+'.json'),engine=roles(m.c);
   out.train=verified.choices.filter(v=>v.confirm?.length>=10).map(v=>({features:engine.estimate(v.d.operators).features,draw:v.confirm}));
  }
  write('first597/pool/'+q.id+'.json.gz',{q,...out});
 }
}
if(process.argv[1]?.endsWith('pool.mjs'))await main();
