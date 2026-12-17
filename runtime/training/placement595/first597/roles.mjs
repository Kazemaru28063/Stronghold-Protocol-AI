// Fixed roster. Only static public geometry, active bonds and native grant records enter here.
import {data} from '../../placement/environment.mjs';
import {frontOf} from '../../placement/relations-v127.mjs';
import {relocateMany} from '../../placement/strategy-repair.mjs';
const sum=a=>a.reduce((s,x)=>s+x,0), clamp=x=>Math.max(0,Math.min(1,x));
const front=o=>frontOf(...o.key.split(',').map(Number),o.dir).join(',');
const cast=g=>g?.bbStr?.key==='act1autochess_gar_event_useskill';
export function roles(c){
 const {p,ep}=c,idx=p.recs.map((_,i)=>i),paths=p.model.routes,active=new Set(p.active);
 const edges=p.gs.flatMap((gs,i)=>gs.flatMap(g=>{
  const amp=g.effectKey==='act1autochess_gar_event_addition_cnt';
  const grant=data.garrisons[g.bbStr?.give_garrison_id];
  if(!amp&&!(g.battleRuneKey==='give_garrison_to_front'&&cast(grant)))return [];
  return [{i,amp:amp?(g.bb.extra_cnt||1):0,g:amp?g:grant,tag:amp?g.garrisonId:grant.garrisonId}];
 }));
 const on=(g,i)=>[...new Set(g.bbStr.bond_type==='bond_self'?p.bonds[i]:(g.bbStr.bond_id||'').split(','))].filter(k=>active.has(k));
 const caches=idx.map(()=>new Map());
 function at(i,o){
  const cache=caches[i],id=o.key+o.dir;if(cache.has(id))return cache.get(id);
  const f=ep.fp.profile(i,o,false);
  let n=0,hits=0,danger=0;
  for(const r of paths){
   n+=r.n;
   if(!r.fly&&r.tiles.includes(o.key))danger+=r.n;
   if(!r.fly||f.baseAir||f.skillAir)hits+=r.n*Math.min(1,r.tiles.filter(t=>f.coverage.has(t)).length/4);
  }
  const contact=hits/Math.max(1,n),risk=danger/Math.max(1,n);
  const cycle=Math.max(1,f.cooldown||p.recs[i].skill?.spCost||Infinity);
  const uses=!p.recs[i].skill||!Number.isFinite(cycle)?0:Math.max(0,1+(65-f.firstReady)/cycle)*contact;
  const q={contact,risk,uses,dps:f.dps||0,heal:f.healer||0,block:f.block||0,burn:f.terrainDamage>0?1:0};
  cache.set(id,q);return q;
 }
 function castBenefit(i,members,uses,alive){
  const gs=[...p.gs[i].filter(cast),...members.filter(e=>!e.amp).map(e=>e.g)];
  const boost=sum(members.filter(e=>e.amp).map(e=>e.amp*alive(e.i)));
  const seen=new Set();let value=0;
  for(const g of gs){
   if(seen.has(g.garrisonId))continue;seen.add(g.garrisonId);
   const per=g.bb.bond_add_count||1,limit=g.bb.max_add_count_per_battle||Infinity;
   value+=on(g,i).length*Math.min(uses,limit/per)*(per+boost);
  }
  return value;
 }
 function estimate(op){
  const a=ep.analyze(op),live=i=>clamp(a.units[i].survival??1),stats=op.map((o,i)=>at(i,o));
  const flow=a.blockFlow||[],n=sum(flow.map(x=>x.n))||1,exits=sum(flow.map(x=>x.exit));
  const dps=stats.map(x=>x.dps),power=sum(dps)||1;
  const useful=idx.map(i=>dps[i]*stats[i].contact/power);
  let castGain=0,enabled=0,boostSafe=0,covered=0;
  const links=[];
  for(const j of idx){
   const seen=new Set(),members=edges.filter(e=>p.neighbor(op,e.i)===j&&!seen.has(e.tag)&&seen.add(e.tag));
   const gain=castBenefit(j,members,stats[j].uses*live(j),live);
   if(gain>0&&members.length){
    castGain+=gain;enabled+=members.length;
    boostSafe+=sum(members.filter(e=>e.amp).map(e=>live(e.i)));
    links.push({target:j,sources:members.map(e=>e.i),gain});
   }
   const healing=(a.healing?.heal?.[j]||0)+(a.healing?.regen?.[j]||0);
   if(healing>0)covered+=useful[j];
  }
  const effective=sum(idx.map(i=>useful[i]*live(i))),lost=sum(useful)-effective;
  const vulnerable=sum(idx.map(i=>stats[i].risk*useful[i]*(stats[i].block?0:1)));
  const lanes=paths.filter(x=>!x.fly),road=lanes.length?sum(lanes.map(r=>+op.some((o,i)=>stats[i].block&&r.tiles.includes(o.key))))/lanes.length:1;
  const linked=a.relations?.length||0;
  const features={exits,exitRate:exits/n,effective,lost,covered,road,vulnerable,linked,castGain,enabled,boostSafe,
   static:a.static||0,dynamic:a.dynamic||0,proxy:a.value||0,exposed:sum(idx.map(i=>1-live(i)))};
  for(const [k,v]of Object.entries(features))if(!Number.isFinite(v))throw Error('invalid feature '+k+' '+v);
  return {features,links};
 }
 // Group only compatible cast grants. Concentration competes with dispersed supports,
 // it never obliges four adjacent placements or suppresses the original layout.
 function proposals(op,accepts){
  if(!edges.some(e=>!e.amp))return [];
  const inbound=edges.map(e=>{
   const targets=new Map();
   for(const o of p.choices[e.i]){const k=front(o);if(!targets.has(k))targets.set(k,[]);targets.get(k).push(o)}
   return targets;
  });
  const top=[];
  for(const j of idx){
   const order=edges.map((e,i)=>({...e,t:i})).filter(e=>e.i!==j&&(e.amp||on(e.g,j).length)).sort((a,b)=>b.amp-a.amp);
   if(!order.some(e=>!e.amp))continue;
   const best=new Map();
   for(const o of p.choices[j]){
    const z=at(j,o);if(!z.uses)continue;
    if(!best.has(o.key)||best.get(o.key).z.uses<z.uses)best.set(o.key,{o,z});
   }
   for(const {o,z} of best.values()){
    const available=order.map(e=>({...e,places:inbound[e.t].get(o.key)||[]})).filter(e=>e.places.length);
    if(!available.some(e=>!e.amp))continue;
    const used=new Set([o.key]),tags=new Set(),chosen=[];
    const walk=(k,risk)=>{
     if(k>=available.length||chosen.length===4){
      if(!chosen.some(e=>!e.amp))return;
      const v=castBenefit(j,chosen,z.uses,()=>1)*(1-.7*z.risk-.2*z.burn)/(1+risk);
      if(!v||top.length>=16&&v<=top.at(-1).v)return;
      const next=relocateMany(p,op,[{unit:j,pos:o},...chosen.map(e=>({unit:e.i,pos:e.pos}))]);
      if(!next||!accepts(next))return;
      top.push({op:next,v,center:j,cell:o.key});top.sort((a,b)=>b.v-a.v);top.length=Math.min(top.length,16);return;
     }
     const e=available[k];
     if(!tags.has(e.tag))for(const pos of e.places){
      if(used.has(pos.key))continue;
      const w=at(e.i,pos);
      used.add(pos.key);tags.add(e.tag);chosen.push({...e,pos});
      walk(k+1,risk+(w.risk+w.burn)*(e.amp?1.2:.12)+.025*(1-w.contact));
      chosen.pop();tags.delete(e.tag);used.delete(pos.key);
     }
     walk(k+1,risk);
    };
    walk(0,0);
   }
  }
  const cells=new Set();return top.filter(x=>!cells.has(x.cell)&&cells.add(x.cell)).slice(0,4);
 }
 return {at,edges,estimate,proposals};
}
