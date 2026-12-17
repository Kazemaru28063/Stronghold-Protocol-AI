// Fixed roster only. All decisions here use the public preparation view.
import {signature} from '../placement/environment.mjs';
import {frontOf} from '../placement/relations-v127.mjs';
import {devourGraph} from '../placement/engagement.mjs';
import {swallowingTree} from '../placement/placement-doctrine.mjs';
import {siracusaPartnerRank} from '../operations-alliance/k1-core-roster.mjs';
import {wantsGravelLane,gravelAirThreat,pureGravelAirWave} from '../placement/kazimierz-lane.mjs';
import {ruleOptions,aligned} from './common.mjs';
const front=pos=>frontOf(...pos.key.split(',').map(Number),pos.dir).join(',');
const dist=(a,b)=>Math.max(...a.split(',').map((x,i)=>Math.abs(+x-b.split(',')[i])));
function roles(m){
 const {s,c,q}=m;
 const units=s.roster,order=units.map((_,i)=>i);
 const ids=name=>order.filter(i=>units[i].name===name);
 const gold=i=>Number(!!c.p.recs[i].isGolden);
 const yan=q.k==='duyaoye',kaz=q.k==='emperor'&&!m.boss;
 const support=yan?ids('塞雷娅'):q.k==='chiave'||kaz?ids('铃兰'):[];
 const rate=i=>{
  const n=units[i].name;
  if(yan)return n==='溯光星源'?4+gold(i)*4:n==='夕'?3+gold(i)*4:n==='小满'?1+gold(i):0;
  if(kaz)return n==='焰尾'?1+gold(i):0;
  return siracusaPartnerRank(n,gold(i));
 };
 const best=Math.max(0,...order.map(rate));
 const receivers=best?order.filter(i=>rate(i)===best):[];
 const gravels=ids('砾'),focus=wantsGravelLane(s)&&!pureGravelAirWave(s)&&!gravelAirThreat(s);
 const clem=ids('克莱门莎').sort((a,b)=>gold(b)-gold(a))[0];
 const mem=c.ep.members,graphBases=c.p.recs.map(r=>r.stats||{});
 return {support,receivers,gravels,focus,mem,inspect(op){
  const pairs=receivers.length?support.filter(i=>receivers.some(j=>front(op[i])===op[j].key)).length:0;
  const graph=swallowingTree(op,mem);
  const swallowed=mem.includes(clem)?devourGraph(op,mem,graphBases)[clem].ancestors:null;
  return {valid:m.valid(op),pairs,target:Math.min(2,receivers.length?support.length:0),
   chain:mem.length?graph.valid:null,depth:swallowed?.length??null,leaves:graph.leaves.length,
   gravel:focus?gravels.map(i=>op[i].key).join('|'):null};
 }};
}
// This guard requires the relationships actually attainable here. It never
// asks for a chain on an air wave or a partner absent from the roster.
export function skeleton(m,initial=ruleOptions(m)){
 const r=roles(m);
 const list=initial.slice();
 const add=(d,source)=>{if(m.valid(d.operators)&&!list.some(x=>signature(x.d)===signature(d)))list.push({d,source})};
 add(m.fallback,'fallback');
 if(r.support.length&&r.receivers.length)for(const v of list.slice())add(aligned(m,v.d),v.source+'+pair');
 const profiles=list.map(v=>({...v,a:r.inspect(v.d.operators)}));
 const lane=profiles.find(v=>r.focus&&v.source.startsWith('gravel-'));
 const requireKeys=lane?.a.gravel;
 // Keep stationary blockers already covering high risk landings. Do not treat
 // a mobile raider or a passing summon as a guard. Leave facing and identity free.
 const raid=m.c.p.active.includes('raidShip');
 const stable=i=>!r.gravels.includes(i)&&m.s.roster[i].name!=='瑕光'&&!(raid&&m.c.p.bonds[i].includes('raidShip'));
 const guards=lane&&raid&&m.s.roster.some(u=>u.name==='瑕光')?lane.d.operators.filter((p,i)=>
  stable(i)&&r.gravels.some(g=>dist(p.key,lane.d.operators[g].key)<=1)&&m.c.ep.fp.profile(i,p,false).block>0).map(p=>p.key):[];
 function laneOk(op){
  if(!requireKeys)return true;
  if(r.gravels.map(i=>op[i].key).join('|')!==requireKeys)return false;
  return guards.every(k=>op.some((p,i)=>p.key===k&&stable(i)));
 }
 const fitted=profiles.filter(v=>laneOk(v.d.operators));
 fitted.sort((a,b)=>b.a.pairs-a.a.pairs||(b.a.depth??0)-(a.a.depth??0));
 const anchor=fitted[0];
 if(!anchor)throw Error('No protected baseline');
 const minDepth=Math.min(1,anchor.a.depth??0);
 const accepts=op=>{
  if(!laneOk(op))return false;
  const v=r.inspect(op);
  return v.valid&&v.pairs>=anchor.a.pairs&&(v.depth??0)>=minDepth;
 };
 const valid=fitted.filter(v=>accepts(v.d.operators));
 if(!valid.length||valid[0]!==anchor)throw Error('Unstable baseline');
 function project(d,stop=()=>false){
  if(!d||stop())return null;
  if(accepts(d.operators))return d;
  if(!m.valid(d.operators))return null;
  if(requireKeys&&!laneOk(d.operators)){
   for(const x of ruleOptions(m,d,2)){
    if(stop())break;
    const z=aligned(m,x.d);
    if(accepts(z.operators))return z;
   }
   return null;
  }
  const z=aligned(m,d);
  return accepts(z.operators)?z:null;
 }
 return {r,anchor,valid,accepts,project,requireKeys,guards};
}
