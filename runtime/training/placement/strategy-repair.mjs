import {data,evaluate,signature,dirs} from './environment.mjs';
import {problem,frontOf} from './relations.mjs';
import {engagementProblem} from './engagement.mjs';
import {completeDeployment} from './deployment.mjs';
import {strategyFields,strategyScore} from './strategy-fields.mjs';
import {leafFirstSeeds} from './leaf-first.mjs';
const xy=k=>k.split(',').map(Number);
const relocationLegal=new WeakMap();
export function relocateMany(p,start,assignments){
 const l=start.map(x=>({...x})),assigned=new Set(assignments.map(x=>x.unit)),used=new Set(assignments.map(x=>x.pos.key));
 if(used.size!==assignments.length)return null;
 if(!relocationLegal.has(p.choices))relocationLegal.set(p.choices,p.choices.map(xs=>new Set(xs.map(x=>x.key+':'+x.dir))));
 const legal=relocationLegal.get(p.choices);
 for(const {unit,pos} of assignments){if(!legal[unit].has(pos.key+':'+pos.dir))return null;l[unit]={...pos};}
 const displaced=start.flatMap((x,i)=>!assigned.has(i)&&used.has(x.key)?[i]:[]),free=start.filter((x,i)=>assigned.has(i)&&!used.has(x.key)).map(x=>x.key);
 const match=(at,available)=>{if(at===displaced.length)return true;const i=displaced[at];for(let j=0;j<available.length;j++)if(legal[i].has(available[j]+':'+start[i].dir)){l[i]={key:available[j],dir:start[i].dir};if(match(at+1,available.filter((_,k)=>k!==j)))return true;}return false;};
 return match(0,free)&&new Set(l.map(x=>x.key)).size===l.length?l:null;
}
export function strategyProposals(ep,start,{limit=64}={}){
 const {p,fp}=ep,fieldCache=new Map(),fields=l=>{const key=signature(l);if(!fieldCache.has(key))fieldCache.set(key,strategyFields(ep,l));return fieldCache.get(key);},rank=l=>strategyScore(ep,l,fields(l));
 const original=fields(start),pool=new Map(),mandatory=new Map();
 const add=(l,kind,force=false)=>{if(!l||!ep.admissible(l))return;const key=signature(l);if(!pool.has(key))pool.set(key,{layout:l,kind,value:rank(l)});if(force)mandatory.set(key,pool.get(key));};add(start,'unchanged',true);
 const vulnerable=new Set(original.enemyReach.sites.filter(s=>s.penalty>.05).map(s=>s.unit)),controllers=new Set(original.coldControl.sites.map(s=>s.source));
 const issues=new Set([...original.deploymentRoles.filter(r=>r.mobile||r.intentionalDeath).map(r=>r.unit),...vulnerable,...controllers,...(original.nativeSplash?.clusters||[]).flatMap(c=>c.victims)]);
 for(const i of issues){const options=[];
  for(const pos of p.choices[i]){const l=relocateMany(p,start,[{unit:i,pos}]);if(!l||!ep.admissible(l))continue;options.push({l,v:rank(l)});}
  options.sort((a,b)=>b.v-a.v);const seen=new Set();for(const {l} of options)if(!seen.has(l[i].key)){seen.add(l[i].key);add(l,'role-move');if(seen.size>=5)break;}
  for(const dir of dirs){const l=relocateMany(p,start,[{unit:i,pos:{...start[i],dir}}]);add(l,'facing',original.deploymentRoles[i].mobile);}
 }
 if(original.nativeSplash?.penalty>.1){
  // Whole-formation candidates can escape a dense cluster that no single swap
  // fixes. Terrain and the original single-tree contract still apply.
  for(const dr of [-1,0,1])for(const dc of [-2,-1,0,1,2])if(dr||dc){const l=start.map(x=>{const [r,c]=xy(x.key);return {...x,key:(r+dr)+','+(c+dc)};});if(l.every((x,i)=>p.choices[i].some(q=>q.key===x.key&&q.dir===x.dir)))add(l,'whole-front-shift');}
  if(!ep.members.length)for(const spacing of [500,1800])for(const reverse of [false,true]){
   const importance=i=>{const r=fp.profile(i,start[i],false);return (r.baseAir||r.skillAir?r.dps:0)+r.healer*2+(original.deploymentRoles[i].intentionalDeath?-500:0);};
   const order=start.map((_,i)=>i).sort((a,b)=>reverse?importance(a)-importance(b):importance(b)-importance(a)),placed=[],l=Array(start.length),used=new Set();
   for(const i of order){const options=p.choices[i].filter(x=>!used.has(x.key)).map(pos=>{const r=fp.profile(i,pos,false),air=p.model.routes.filter(rt=>rt.fly),contact=air.reduce((n,rt)=>n+rt.n*rt.tiles.reduce((v,k)=>v+(r.coverage.get(k)||0),0)/Math.max(1,rt.tiles.length),0);
     const cluster=placed.reduce((n,j)=>{const a=xy(pos.key),b=xy(l[j].key);return n+(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))<=1?1+Math.min(3,importance(j)/1000):0);},0);
     const heal=placed.reduce((n,j)=>n+((r.healPhases||[]).some(ph=>ph.grid.has(l[j].key))?r.healer:0),0);
     return {pos,v:contact+heal-cluster*spacing-Math.abs(xy(pos.key)[1]-xy(start[i].key)[1])*5};}).sort((a,b)=>b.v-a.v);
    if(!options.length)break;l[i]=options[0].pos;used.add(l[i].key);placed.push(i);
   }
   if(l.filter(Boolean).length===start.length)add(l,'splash-dispersion');
  }
 }
 // A redeploy grant has a spatial recipient and an event producer. Move the
 // entire grant/producer/prep-support configuration, not only one participant.
 for(const actor of original.deploymentRoles.filter(r=>r.intentionalDeath)){
  const i=actor.unit,givers=p.gs.flatMap((gs,j)=>gs.some(g=>g.desc?.includes('同一行最右边')&&/event_onstart$/.test(data.garrisons[g.bbStr?.give_garrison_id]?.effectKey))?[j]:[]);
  const candidates=p.choices[i].filter(pos=>p.model.routes.some(rt=>!rt.fly&&rt.n>0&&rt.tiles.includes(pos.key))).sort((a,b)=>{const value=pos=>p.model.routes.filter(rt=>rt.tiles.includes(pos.key)).reduce((n,rt)=>n+rt.n*(1-rt.tiles.indexOf(pos.key)/Math.max(1,rt.tiles.length)),0);return value(b)-value(a);});
  const unique=[...new Map(candidates.map(x=>[x.key,x])).values()].slice(0,8);
  const giverSets=givers.length>1?[givers,...givers.map(g=>[g])]:[givers];
  for(const pos of unique)for(const selectedGivers of giverSets){const [row,col]=xy(pos.key),assign=[{unit:i,pos:{key:pos.key,dir:start[i].dir}}];
   for(const giver of selectedGivers){if(giver===i)continue;const opts=p.choices[giver].filter(x=>xy(x.key)[0]===row&&xy(x.key)[1]<col&&!assign.some(a=>a.pos.key===x.key)).sort((a,b)=>xy(a.key)[1]-xy(b.key)[1]);if(opts[0])assign.push({unit:giver,pos:{key:opts[0].key,dir:start[giver].dir}});}
   const base=relocateMany(p,start,assign);add(base,selectedGivers.length<givers.length?'redeploy-grant-split':'redeploy-grant-row');if(!base)continue;
   for(const support of p.gs.flatMap((gs,j)=>j!==i&&!givers.includes(j)&&gs.some(g=>g.effectKey==='SERVER_ADD_BOND_POSITION')?[j]:[]))for(const target of [i,...original.deploymentRoles.filter(r=>r.mobile).map(r=>r.unit)])for(const dir of ['RIGHT','LEFT']){
    const tc=target===i?col:Math.max(2,col-2),tp={key:row+','+tc,dir:base[target].dir},sp={key:frontOf(row,tc,dir,-1).join(','),dir};
    const assignments=[...assign.filter(x=>x.unit!==target&&x.unit!==support),{unit:target,pos:tp},{unit:support,pos:sp}];
    add(relocateMany(p,start,assignments),target===i?'prep-death-pair':'prep-raid-pair');
   }
   // Keep slow cleanup holders downstream, where they do not screen the
   // intentionally knocked-out operator from the enemy producing its events.
   for(const blocker of original.deathProtection.filter(x=>x.unit===i).map(x=>x.protector)){
    const choices=p.choices[blocker].filter(x=>xy(x.key)[1]<=col-2);
    const ranked=choices.map(x=>relocateMany(p,base,[{unit:blocker,pos:x}])).filter(l=>l&&ep.admissible(l)).map(l=>({l,v:rank(l)})).sort((a,b)=>b.v-a.v);
    for(const x of ranked.slice(0,3))add(x.l,'cleanup-behind-death');
   }
  }
 }
 if(ep.members.length&&(vulnerable.size||original.nativeSplash?.penalty>.1))for(const l of leafFirstSeeds(ep,start,16))add(l,'safe-single-tree');
 const ranked=[...pool.values()].sort((a,b)=>b.value-a.value),out=[...mandatory.values()],seen=new Set(out.map(x=>signature(x.layout)));
 // Retain each structural family before global ranking. Joint solutions must
 // not vanish behind numerous one-unit variations of the same old formation.
 for(const kind of new Set(ranked.map(x=>x.kind))){let kept=0;for(const x of ranked.filter(x=>x.kind===kind)){const key=signature(x.layout);if(!seen.has(key)){seen.add(key);out.push(x);if(++kept>=5)break;}}}
 for(const x of ranked){const key=signature(x.layout);if(!seen.has(key)){seen.add(key);out.push(x);}if(out.length>=limit)break;}
 return {proposals:out.slice(0,limit),fields,original,poolSize:pool.size};
}
export function strategyRepair(s,initial,{strategySearchSeeds=[57210101,57210103,57210105,57210107],strategyDecisionSeeds=Array.from({length:12},(_,i)=>57310211+2*i),strategyAcceptSeeds=Array.from({length:64},(_,i)=>57410321+2*i),strategyCandidateLimit=64}={}){
 if(s.kind==='boss'||s.kind==='hidden')return initial;
 const p=problem(s,initial.deployment.operators),ep=engagementProblem(p,{doctrine:true,contactPlan:!p.active.some(b=>['egirShip','indomShip'].includes(b)),burstAudit:true,nativeSplashAudit:true});
 const start=initial.deployment.operators,baseFields=strategyFields(ep,start),needs=baseFields.deploymentRoles.some(r=>r.mobile||r.intentionalDeath)||baseFields.coldControl.sites.length||baseFields.nativeSplash?.penalty>.1||baseFields.enemyReach.penalty>.25;
 if(!needs)return {...initial,analysis:baseFields,revision:'teacher57',strategyGuard:{checked:false}};
 const {proposals,fields,poolSize}=strategyProposals(ep,start,{limit:strategyCandidateLimit}),cache=new Map();let simulations=0;
 const measure=(d,seeds)=>{const results=seeds.map(seed=>{const key=signature(d)+':'+seed;if(!cache.has(key)){cache.set(key,evaluate(s,d,seed,{timeoutMs:60000}));simulations++;}return cache.get(key);});return {score:results.reduce((n,r)=>n+r.score,0)/results.length,leaks:results.reduce((n,r)=>n+r.leaks,0)/results.length,results};};
 const before={deployment:initial.deployment,kind:'unchanged'},quality=l=>{const f=fields(l);return f.coldControl.penalty*4+f.enemyReach.penalty+f.deathProtection.reduce((n,x)=>n+x.penalty,0)+(f.nativeSplash?.penalty||0);};
 const ranked=proposals.map(x=>({...x,deployment:signature(x.layout)===signature(start)?initial.deployment:completeDeployment(s,x.layout)})).map(x=>({...x,search:measure(x.deployment,strategySearchSeeds)})).sort((a,b)=>b.search.score-a.search.score||quality(a.layout)-quality(b.layout));
 before.decision=measure(before.deployment,strategyDecisionSeeds);
 const checked=ranked.slice(0,8).map(x=>({...x,decision:measure(x.deployment,strategyDecisionSeeds)})).filter(x=>x.decision.score>=before.decision.score-1e-8).sort((a,b)=>b.decision.score-a.decision.score||quality(a.layout)-quality(b.layout));
 const winner=checked[0]||before;let accepted=false,acceptance=null;
 if(signature(winner.deployment)!==signature(before.deployment)){
  const old=measure(before.deployment,strategyAcceptSeeds),fresh=measure(winner.deployment,strategyAcceptSeeds),diff=fresh.results.map((r,i)=>r.score-old.results[i].score),gain=diff.reduce((n,x)=>n+x,0)/diff.length,se=Math.sqrt(diff.reduce((n,x)=>n+(x-gain)**2,0)/Math.max(1,diff.length-1)/diff.length);
  accepted=gain>1e-8&&gain>=se||Math.abs(gain)<1e-8&&quality(winner.deployment.operators)<quality(start)-1e-8;
  acceptance={seeds:strategyAcceptSeeds,before:{score:old.score,leaks:old.leaks},after:{score:fresh.score,leaks:fresh.leaks},gain,standardError:se};
 }
 const final=accepted?winner:before,analysis=fields(final.deployment.operators);
 return {...initial,deployment:final.deployment,analysis,revision:'teacher57',simulations:(initial.simulations||0)+simulations,strategyGuard:{checked:true,accepted,kind:accepted?winner.kind:'unchanged',poolSize,candidates:proposals.length,acceptance,reason:'Typed death/redeploy roles, native-guided Raid landings, cold-wind entry and per-enemy ranged reach; native linear reward unchanged.'}};
}
