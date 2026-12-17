// Preserve valuable fire/healing through a long leader fight, not merely the
// first skill. All candidates use the native team, boss pool and LP objective.
import {evaluateBoss} from './boss-environment.mjs';
import {bossProblem,projectBossSeat} from './boss-geometry.mjs';
import {completeDeployment} from './deployment.mjs';
import {signature} from './environment.mjs';
const mean=rs=>({score:rs.reduce((n,r)=>n+r.score,0)/rs.length,wins:rs.filter(r=>r.victory).length/rs.length,time:rs.reduce((n,r)=>n+r.time,0)/rs.length,lp:rs.reduce((n,r)=>n+r.lpRemaining,0)/rs.length});
export function bossMidfightRepair(s,initial,{fixedSeats=[],midfightSearchSeeds=[3311101,3311103,3311105,3311107],midfightCheckSeeds=[3321201,3321203,3321205,3321207,3321209,3321211,3321213,3321215]}={}){
 const probes=[],cache=new Map();let simulations=0;
 const sig=ds=>ds.map(signature).join('/');
 for(const seed of midfightSearchSeeds){const units=new Map(),deaths=[];let r;try{r=evaluateBoss(s,initial.deployments,seed,{observe:b=>{
  for(const u of b.allyUnits)if(u.kind==='op')units.set(u.uid,{uid:u.uid,ownerId:u.ownerId,key:(u.homeR+7)+','+(Number(u.ownerId.slice(1))%2?20-u.homeC:u.homeC),available:0,killedDowntime:0,lastReason:null});
  b.on('death',c=>{if(c.unit.side==='ally'&&c.unit.kind==='op'){const u=units.get(c.unit.uid);if(u)u.lastReason=c.reason;deaths.push({uid:c.unit.uid,time:b.time,reason:c.reason,damage:c.unit.stats.dmg,heal:c.unit.stats.heal});}});
  const step=b.step.bind(b);b.step=()=>{const t=b.time;step();const dt=b.time-t;for(const u of b.allyUnits){const x=units.get(u.uid);if(!x)continue;if(u.alive&&u.deployed&&!u.hidden)x.available+=dt;else if(x.lastReason==='killed')x.killedDowntime+=dt;}};
 }});}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;return {...initial,midfightGuard:{checked:true,accepted:false,nativeError:e.message}};}simulations++;probes.push({r,units,deaths});}
 const before=mean(probes.map(x=>x.r));cache.set(sig(initial.deployments)+';'+midfightSearchSeeds.join(','),before);
 const needs=[];
 for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat))for(let i=0;i<s.team[seat].roster.length;i++){
  const samples=[];for(const p of probes){const u=[...p.units.values()].find(u=>u.ownerId==='p'+seat&&u.key===initial.deployments[seat].operators[i].key);if(!u)continue;
   const own=p.r.perPlayer[seat].result,stats=own.unitStats.find(x=>x.uid===u.uid),d=p.deaths.find(d=>d.uid===u.uid&&d.reason==='killed'&&d.time>=20&&d.time<p.r.time*.7);
   if(!stats||!d||u.killedDowntime<Math.max(10,p.r.time*.07))continue;
   if(p.deaths.some(d=>d.uid===u.uid&&d.reason==='raid'))continue;
   const total=own.unitStats.reduce((n,u)=>n+u.dmg+u.heal*.5,0),value=stats.dmg+stats.heal*.5;
   if(value<Math.max(10000,total*.04))continue;
   samples.push({time:d.time,downtime:u.killedDowntime,opportunity:value/Math.max(1,u.available)*u.killedDowntime});
  }
  if(samples.length>=Math.ceil(probes.length*.75))needs.push({seat,i,name:s.team[seat].roster[i].name,rank:samples.reduce((n,x)=>n+x.opportunity,0)/samples.length,lossTimes:samples.map(x=>x.time)});
 }
 needs.sort((a,b)=>b.rank-a.rank);const need=needs[0];
 if(!need)return {...initial,revision:'boss-placement-5',simulations:initial.simulations+simulations,midfightGuard:{checked:true,accepted:false,reason:'no-repeated-midfight-carry-loss',before}};
 const {seat,i}=need,ep=bossProblem(s,seat,initial.deployments[seat].operators),base=initial.deployments[seat].operators,legal=ep.p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir))),proposals=[];
 for(const pos of ep.p.choices[i]){const l=base.slice(),j=l.findIndex((x,k)=>k!==i&&x.key===pos.key);l[i]=pos;
  if(j>=0){l[j]={key:base[i].key,dir:base[j].dir};if(!legal[j].has(l[j].key+':'+l[j].dir))continue;}
  if(ep.admissible(l))proposals.push({l,v:ep.score(l)});
 }
 proposals.sort((a,b)=>b.v-a.v);const selected=proposals.slice(0,8),rows=new Set();
 for(const x of proposals){const row=x.l[i].key.split(',')[0];if(!rows.has(row)){rows.add(row);if(!selected.includes(x))selected.push(x);}}
 // Keep nearby alternatives even when the initial damage estimate prefers the
 // dangerous square. No named map or recorded human arrangement is consulted.
 const distance=l=>{const a=l[i].key.split(',').map(Number),b=base[i].key.split(',').map(Number);return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);};
 for(const x of proposals.filter(x=>distance(x.l)>0).sort((a,b)=>distance(a.l)-distance(b.l)||b.v-a.v).slice(0,8))if(!selected.includes(x))selected.push(x);
 const run=(ds,seeds)=>{const k=sig(ds)+';'+seeds.join(',');if(cache.has(k))return cache.get(k);let v;try{v=mean(seeds.map(seed=>{simulations++;return evaluateBoss(s,ds,seed);}));}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;v={score:-Infinity,invalid:true};}cache.set(k,v);return v;};
 const all=[{d:initial.deployments,v:before}];for(const x of selected){const d=initial.deployments.slice();d[seat]=completeDeployment(projectBossSeat(s,seat),x.l);all.push({d,v:run(d,midfightSearchSeeds)});}
 const finalists=[...new Map(all.filter(x=>!x.v.invalid).sort((a,b)=>b.v.score-a.v.score).map(x=>[sig(x.d),x])).values()].slice(0,4),baseCheck=run(initial.deployments,midfightCheckSeeds);let chosen={d:initial.deployments,v:before,check:baseCheck};
 for(const x of finalists){const check=run(x.d,midfightCheckSeeds);if(check.score>chosen.check.score+1e-8)chosen={...x,check};}
 const accepted=sig(chosen.d)!==sig(initial.deployments),analyses=accepted?chosen.d.map((d,j)=>bossProblem(s,j,d.operators).analyze(d.operators)):initial.analyses;
 return {...initial,revision:'boss-placement-5',deployments:chosen.d,deployment:chosen.d[0],analyses,analysis:analyses[0],simulations:initial.simulations+simulations,midfightGuard:{checked:true,accepted,needs:[need],candidates:selected.length,searchSeeds:midfightSearchSeeds,checkSeeds:midfightCheckSeeds,before,after:chosen.v,independentBefore:baseCheck,independentAfter:chosen.check}};
}
