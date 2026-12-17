// Repair repeated early losses of useful BOSS damage/healing pieces. All legal
// squares and facings survive to native simulation; no range-heat pruning.
import {evaluateBoss} from './boss-environment.mjs';
import {projectBossSeat} from './boss-geometry.mjs';
import {completeDeployment} from './deployment.mjs';
import {signature,dirs} from './environment.mjs';
const average=rs=>({score:rs.reduce((n,r)=>n+r.score,0)/rs.length,wins:rs.filter(r=>r.victory).length/rs.length,time:rs.reduce((n,r)=>n+r.time,0)/rs.length,lp:rs.reduce((n,r)=>n+r.lpRemaining,0)/rs.length,damage:rs.reduce((n,r)=>n+r.damageFraction,0)/rs.length});
export function bossNativeGuard(s,initial,eps,{budget='standard',fixedSeats=[],searchSeeds=[3031301,3031303],checkSeeds=[3041401,3041403,3041405,3041407,3041409,3041411,3041413,3041415]}={}){
 const deployment=initial.deployments,probe=[];let simulations=0;
 for(const seed of searchSeeds){
  const deaths=[],units=new Map();
  let r;try{r=evaluateBoss(s,deployment,seed,{observe:b=>{
   for(const u of b.allyUnits)if(u.kind==='op')units.set(u.uid,{uid:u.uid,ownerId:u.ownerId,key:(u.homeR+7)+','+(u.ownerId.slice(1)%2?20-u.homeC:u.homeC),name:u.name,firstSkill:null,firstAttack:null});
   b.on('skillStart',c=>{const x=units.get(c.unit.uid);if(x)x.firstSkill??=b.time;});
   b.on('attack',c=>{const x=units.get(c.attacker.uid);if(x)x.firstAttack??=b.time;});
   b.on('death',c=>{if(c.unit.kind==='op'&&c.unit.side==='ally')deaths.push({uid:c.unit.uid,time:b.time,attacks:c.unit.stats.attacks});});
  }});}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;return {...initial,simulations:initial.simulations+simulations+1,nativeGuard:{checked:true,accepted:false,nativeError:e.message,nativeDetails:e.nativeDetails,reason:'native-error-on-new-probe'}};}simulations++;probe.push({r,units,deaths});
 }
 const before=average(probe.map(p=>p.r));
 if(before.wins===1)return {...initial,simulations:initial.simulations+simulations,nativeGuard:{checked:true,accepted:false,reason:'all-probe-seeds-clear'}};
 const needs=[];
 for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat)){
  const a=eps[seat].analyze(deployment[seat].operators);
  for(let i=0;i<s.team[seat].roster.length;i++){
   if(eps[seat].p.active.includes('raidShip')&&eps[seat].p.bonds[i].includes('raidShip'))continue;
   const pos=deployment[seat].operators[i],source=s.team[seat].roster[i],rows=probe.map(p=>[...p.units.values()].find(u=>u.ownerId==='p'+seat&&u.key===pos.key));
   const rank=(a.units[i].offDps+a.units[i].onDps)/2+a.healing.links.filter(l=>l.source===i).reduce((n,l)=>n+l.amount,0);
   const bad=rows.map((u,k)=>u&&probe[k].deaths.find(d=>d.uid===u.uid&&d.time>=1&&d.time<Math.min(45,a.units[i].firstReady+15)&&((u.firstSkill==null||u.firstSkill>d.time)||d.attacks<4))).filter(Boolean);
   if(bad.length>=Math.ceil(probe.length*.75)&&rank>150)needs.push({seat,i,name:a.units[i].name,key:pos.key,rank:rank*bad.length,probeDeaths:bad.map(x=>x.time)});
  }
 }
 needs.sort((a,b)=>b.rank-a.rank);const selected=needs.slice(0,budget==='quick'?1:2);
 if(!selected.length)return {...initial,simulations:initial.simulations+simulations,nativeGuard:{checked:true,accepted:false,reason:'no-repeated-early-loss',needs}};
 const cache=new Map(),all=[{d:deployment,v:before}],test=(d,seeds)=>{
  const key=seeds.join(',')+' / '+d.map(signature).join(' / ');if(cache.has(key))return cache.get(key);
  let r;try{const rs=seeds.map(seed=>{simulations++;return evaluateBoss(s,d,seed);});r=average(rs);}catch(e){if(e.code!=='NATIVE_SIMULATION_ERROR')throw e;r={score:-Infinity,invalid:true};}cache.set(key,r);return r;
 };
 let best=deployment,value=before;
 for(const need of selected){
  const {seat,i}=need,p=eps[seat].p,base=best[seat].operators,legal=p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
  for(const pos of p.choices[i]){
   if(pos.key===base[i].key&&pos.dir===base[i].dir)continue;
   const l=base.slice(),j=l.findIndex((x,k)=>k!==i&&x.key===pos.key);l[i]=pos;
   if(j>=0){const swap={key:base[i].key,dir:base[j].dir};if(!legal[j].has(swap.key+':'+swap.dir))continue;l[j]=swap;}
   if(!eps[seat].admissible(l))continue;
   const d=best.slice();d[seat]=completeDeployment(projectBossSeat(s,seat),l);const v=test(d,searchSeeds);all.push({d,v});if(v.score>value.score+1e-8){best=d;value=v;}
  }
 }
 for(let seat=0;seat<s.team.length;seat++)if(!fixedSeats.includes(seat))for(let i=0;i<s.team[seat].roster.length;i++)for(const dir of dirs){const l=best[seat].operators.slice();if(l[i].dir===dir)continue;l[i]={...l[i],dir};if(!eps[seat].admissible(l))continue;const d=best.slice();d[seat]=completeDeployment(projectBossSeat(s,seat),l);const v=test(d,searchSeeds);all.push({d,v});if(v.score>value.score+1e-8){best=d;value=v;}}
 const unique=[...new Map(all.filter(x=>!x.v.invalid).sort((a,b)=>b.v.score-a.v.score).map(x=>[x.d.map(signature).join('/'),x])).values()],baselineCheck=test(deployment,checkSeeds);
 let winner={d:deployment,v:before},check=baselineCheck,combined=(before.score+baselineCheck.score)/2;
 for(const x of unique.slice(0,5)){const c=test(x.d,checkSeeds),q=(x.v.score+c.score)/2;if(c.score>=baselineCheck.score-1e-8&&q>combined+1e-8){winner=x;check=c;combined=q;}}
 const accepted=winner.d!==deployment,analyses=accepted?winner.d.map((d,i)=>eps[i].analyze(d.operators)):initial.analyses;
 return {...initial,revision:'boss-placement-4',deployments:winner.d,deployment:winner.d[0],analyses,analysis:analyses[0],simulations:initial.simulations+simulations,
  ...(accepted?{selection:winner.v,check}:{}),nativeGuard:{checked:true,accepted,needs:selected,before,after:winner.v,independentBefore:baselineCheck,independentAfter:check}};
}
