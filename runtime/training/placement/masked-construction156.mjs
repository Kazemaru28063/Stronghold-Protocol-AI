import {signature} from './environment.mjs';
import {compilePlans155,distinctCells155,chainInterleavings155} from './masked-construction155.mjs';
import {terminalRanking} from './placement-doctrine.mjs';
import {compileIntents156,intentHolds156,edgeAtoms156,optionHolds156} from './relation-intent156.mjs';
import {frontOf} from './relations-v127.mjs';
import {constructionTactics156} from './construction-tactics156.mjs';
const xy=q=>q.key.split(',').map(Number);
const edgeKey=e=>[e.source,e.target,e.spatial||'front',e.k??1].join(':');
export function plans156(ctx,initial,{relax=false,maxPlans=5,relaxationPolicy='weak'}={}){
 const {p,ep}=ctx,intents=ctx.intents||compileIntents156(p,ep);
 const topologies=compilePlans155({...p,edgeGroups:[]},ep,initial,{limit:2});
 if(ep.members.length>1){
  const ranking=terminalRanking(ep,initial),mandatory=ep.members.filter(i=>ep.fp.sources[i].def?.charId==='char_616_pithst'||ep.fp.sources[i].id==='chess_char_1_15_a');
  const carry=ranking.find(r=>!r.support&&!mandatory.includes(r.i))?.i;
  const leafSets=[...new Map([mandatory.length?mandatory:ranking.slice(0,1).map(r=>r.i),[...mandatory,...(carry!=null?[carry]:[])].slice(0,2)].filter(xs=>xs.length).map(xs=>[xs.slice().sort().join(','),xs])).values()];
  const outsiders=p.recs.map((_,i)=>i).filter(i=>!ep.members.includes(i)).sort((a,b)=>ep.fp.sources[b].base.atk-ep.fp.sources[a].base.atk);
  for(const leaves of leafSets){
   const remaining=ep.members.filter(i=>!leaves.includes(i)).sort((a,b)=>ep.fp.sources[b].base.atk-ep.fp.sources[a].base.atk);
   const food=outsiders[0]??remaining.pop();if(food==null)continue;
   for(const order of chainInterleavings155(remaining,i=>p.choices[i].some(q=>p.highCells?.has(q.key)),3)){
    const head=order[0]??food,edges=leaves.map(source=>({source,target:head,k:1,type:'devour',weight:0}));
    for(let i=0;i<order.length;i++)edges.push({source:order[i],target:order[i+1]??food,k:1,type:'devour',weight:0});
    if(!topologies.some(t=>t.edges.map(edgeKey).sort().join('|')===edges.map(edgeKey).sort().join('|')))topologies.push({edges,chain:{externalFood:food,order,leaves,source:'public inherited-attack roles; fixed before geometric construction'}});
   }
  }
 }
 const plans=[],groups=intents.groups.slice().sort((a,b)=>b[0].weight-a[0].weight);
 const modes=[{group:-1,rank:0},...groups.flatMap((g,i)=>[...new Set(g.map(e=>e.weight))].slice(1,4).map((_,rank)=>({group:i,rank:rank+1})))].slice(0,maxPlans);
 for(const topology of topologies)for(const alt of modes){
  const requirements=groups.map((g,i)=>{
   const levels=[...new Set(g.map(e=>e.weight))],best=alt.group===i?g.find(e=>e.weight===levels[alt.rank]):g[0];
   return {id:g[0].garrisonId+':'+g[0].source,source:g[0].source,options:g.filter(e=>Math.abs(e.weight-best.weight)<1e-8),weight:best.weight};
  });
  const fixed=topology.edges.filter(e=>e.type==='devour').map(e=>({...e,spatial:'front'}));
  plans.push({id:plans.length,requirements,fixed,chain:topology.chain||null,removed:[]});
  if(plans.length>=maxPlans)break;
 }
 if(relax)for(const original of plans.slice(0,2)){
  const weak=original.requirements.slice().sort((a,b)=>a.weight-b.weight),subsets=weak.slice(0,2).map((_,i)=>weak.slice(0,i+1));
  if(relaxationPolicy==='structural'){
   const degree=Array(p.recs.length).fill(0);for(const r of original.requirements)for(const e of r.options){degree[e.source]++;degree[e.target]++;}
   const pressure=r=>Math.max(...r.options.flatMap(edgeAtoms156).map(e=>degree[e.source]+degree[e.target]));
   const crowded=original.requirements.slice().sort((a,b)=>pressure(b)-pressure(a)||a.weight-b.weight);
   subsets.unshift(...crowded.map(r=>[r]));
   for(const r of crowded)if(weak[0]&&r!==weak[0])subsets.push([r,weak[0]]);
  }
  const done=new Set();for(const subset of subsets){const key=subset.map(r=>r.id).sort().join('|');if(done.has(key))continue;done.add(key);
   plans.push({...original,id:plans.length,requirements:original.requirements.filter(r=>!subset.includes(r)),removed:subset.map(r=>({id:r.id,idealPotential:r.weight,reason:relaxationPolicy==='structural'?'bounded structural alternative, including costly edges; native evaluation decides':'explicit limited relaxation; no infeasibility claim'}))});
  }
 }
 return {plans,intents};
}

export function order156(p,plan,tactics,movable=null){
 const n=p.recs.length,neighbors=Array.from({length:n},()=>new Set()),benefit=Array(n).fill(0),degree=Array(n).fill(0);
 const all=[...plan.fixed,...plan.requirements.flatMap(r=>r.options.flatMap(edgeAtoms156))];
 for(const e of all){neighbors[e.source].add(e.target);neighbors[e.target].add(e.source);degree[e.source]++;degree[e.target]++;benefit[e.target]+=(e.weight||0)/Math.max(1,plan.requirements.find(r=>r.source===e.source)?.options.length||1);}
 for(let i=0;i<n;i++)benefit[i]+=tactics.nodePotential?.[i]||0;
 const eligible=[...Array(n).keys()].filter(i=>!movable||movable.has(i));
 const available=i=>new Set(p.choices[i].map(q=>q.key)).size;
 const restricted=i=>available(i)/Math.max(1,...eligible.map(available));
 const fed=tactics.inheritedPower(plan.fixed),peak=Math.max(1,...fed);
 const core=eligible.slice().sort((a,b)=>(benefit[b]+fed[b]/peak)-(benefit[a]+fed[a]/peak)||restricted(a)-restricted(b))[0];
 const combatCore=i=>fed[i]>=peak*.7||tactics.need[i]>=1;
 const chainNodes=new Set(plan.fixed.flatMap(e=>[e.source,e.target]));
 const deferred=new Set(eligible.filter(i=>i!==core&&chainNodes.has(i)&&neighbors[i].size<=2&&!combatCore(i)&&available(i)>4));
 const order=[],seen=new Set(),queue=[core];
 while(queue.length){const i=queue.shift();if(seen.has(i)||!eligible.includes(i))continue;seen.add(i);order.push(i);
  const ns=[...neighbors[i]].filter(j=>!deferred.has(j)).sort((a,b)=>available(a)-available(b)||benefit[b]-benefit[a]);queue.push(...ns);
 }
 order.push(...eligible.filter(i=>!seen.has(i)).sort((a,b)=>deferred.has(a)-deferred.has(b)||available(a)-available(b)||tactics.need[b]-tactics.need[a]));
 return {core,order,deferred:[...deferred],benefit,inheritedPower:fed};
}

// A resumable constraint search. Each completion recipe starts with the SAME
// assigned roster and order; optional chain order changes belong to other plans.
export function* maskedConstruction156(ctx,initial,{maxNodes=30000,relax=false,relaxedOnly=false,relaxationPolicy='weak',movable=null,anchorLimit=48,recipes=4}={}){
 const {p,ep,contract}=ctx,tactics=ctx.tactics||constructionTactics156(p,ep,initial),compiled=plans156(ctx,initial,{relax,relaxationPolicy}),intents=compiled.intents,plans=relaxedOnly?compiled.plans.filter(p=>p.removed.length):compiled.plans;
 const stats={nodes:0,complete:0,duplicates:0,emptyDomainRejects:0,matchingRejects:0,grantRejects:0,contractRejects:0,intentRejects:0,anchors:0,plans:[],intentUnknown:intents.unknown,scope:'bounded search; exhaustion is not an infeasibility proof'};
 const seen=new Set([signature(initial)]),schedules=plans.map(plan=>order156(p,plan,tactics,movable));
 const rootOptions=schedules.map(({core})=>{
  const sorted=p.choices[core].map(q=>({q,v:tactics.at(core,q).unary})).sort((a,b)=>b.v-a.v),buckets=new Map();
  for(const r of sorted){const k=Math.floor(xy(r.q)[1]/3)+':'+r.q.dir;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r.q);}
  const ordered=[initial[core]],keys=new Set([initial[core].key+':'+initial[core].dir]);
  for(let j=0;j<Math.max(...[...buckets.values()].map(x=>x.length));j++)for(const xs of buckets.values())if(xs[j]&&!keys.has(xs[j].key+':'+xs[j].dir)){ordered.push(xs[j]);keys.add(xs[j].key+':'+xs[j].dir);}
  return ordered.slice(0,anchorLimit);
 });
 function* task(plan,si,root,recipe){
  const schedule=schedules[si],record=stats.plans[si]??={id:plan.id,core:schedule.core,order:schedule.order,deferred:schedule.deferred,removed:plan.removed,chain:plan.chain,requirements:plan.requirements,fixed:plan.fixed,completed:0};
  const layout=initial.map((q,i)=>movable&&!movable.has(i)?q:null),used=new Set(layout.filter(Boolean).map(q=>q.key));let nodes=0,found=false;
  // Local rebuild preserves relations outside its scope only when they were
  // already met. New global obligations require a larger reconstruction task.
  const reqs=plan.requirements.filter(r=>!movable||movable.has(r.source)||r.options.some(e=>edgeAtoms156(e).some(a=>movable.has(a.source)||movable.has(a.target)))||r.options.some(e=>optionHolds156(layout,e)));
  const fixed=plan.fixed;
  function reduce(){
   const ds=p.choices.map((xs,i)=>layout[i]?null:xs.filter(q=>!used.has(q.key))),optionsAt=i=>layout[i]?[layout[i]]:ds[i];
   const cache=new WeakMap(),cells=xs=>{if(!cache.has(xs))cache.set(xs,new Set(xs.map(q=>q.key)));return cache.get(xs);};
   const targetKeys=(a,e)=>e.spatial==='adjacent'?[[1,0],[-1,0],[0,1],[0,-1]].map(([r,c])=>{const [ar,ac]=xy(a);return [ar+r,ac+c].join(',');}):[frontOf(...xy(a),a.dir,e.k??1).join(',')];
   const supports=e=>edgeAtoms156(e).every(edge=>{const aa=optionsAt(edge.source),bb=optionsAt(edge.target);if(!aa.length||!bb.length)return false;const keys=cells(bb);return aa.some(a=>targetKeys(a,edge).some(k=>keys.has(k)));});
   const requirements=[...fixed.map(e=>({source:e.source,options:[e]})),...reqs];
   for(let pass=0;pass<2;pass++)for(const req of requirements){
    const options=req.options.filter(supports);if(!options.length)return null;
    const source=req.source;
    if(ds[source])ds[source]=ds[source].filter(a=>options.some(e=>targetKeys(a,e).some(k=>cells(optionsAt(e.target)).has(k))));
    if(options.length===1)for(const e of edgeAtoms156(options[0])){
     if(ds[e.source])ds[e.source]=ds[e.source].filter(a=>targetKeys(a,e).some(k=>cells(optionsAt(e.target)).has(k)));
     if(ds[e.target]){const keys=new Set(optionsAt(e.source).flatMap(a=>targetKeys(a,e)));ds[e.target]=ds[e.target].filter(b=>keys.has(b.key));}
    }
   }
   if(ds.some(x=>x&&x.length===0))return null;
   return ds;
  }
  function grantPossible(ds){
   for(const g of contract.grants||[]){const srcs=layout[g.source]?[layout[g.source]]:ds[g.source];let possible=false;
    for(const source of srcs){const [row,col]=xy(source);for(const t of g.targets){const targets=layout[t]?[layout[t]]:ds[t];if(targets.some(target=>xy(target)[0]===row&&xy(target)[1]>=col&&!layout.some((q,i)=>q&&i!==t&&xy(q)[0]===row&&xy(q)[1]>xy(target)[1]))){possible=true;break;}}if(possible)break;}
    if(!possible)return false;
   }return true;
  }
  function* dfs(depth){
   if(found||nodes>=300||stats.nodes>=maxNodes)return;nodes++;stats.nodes++;yield {kind:'step',stats};
   if(depth===schedule.order.length){
    if(!fixed.every(e=>optionHolds156(layout,e))||!reqs.every(r=>r.options.some(e=>optionHolds156(layout,e)))){stats.intentRejects++;return;}
    if(!ep.admissible(layout)||!contract.valid(layout)){stats.contractRejects++;return;}
    const key=signature(layout);if(seen.has(key)){stats.duplicates++;found=true;return;}seen.add(key);found=true;stats.complete++;record.completed++;
    yield {kind:'complete',layout:layout.map(q=>({...q})),plan:plan.id,recipe,core:schedule.core,region:Math.floor(xy(layout[schedule.core])[1]/3),removed:plan.removed,realized:reqs.flatMap(r=>r.options.filter(e=>optionHolds156(layout,e)).slice(0,1)),stats};return;
   }
   const ds=reduce();if(!ds){stats.emptyDomainRejects++;return;}
   if(!distinctCells155(ds)){stats.matchingRejects++;return;}
   if(!grantPossible(ds)){stats.grantRejects++;return;}
   const i=schedule.order[depth],allowed=ds[i];
   let ranked=depth===0?[{q:root,v:0}]:allowed.map(q=>({q,v:tactics.placementPrior(i,q,layout,recipe)})).sort((a,b)=>b.v-a.v);
   // Different complete recipes branch at an EARLY neighbor, rather than filling
   // a quota with the last unit's four directions on the same square.
   if(depth===1&&recipe>0){const offset=Math.min(ranked.length-1,recipe*2);ranked=[...ranked.slice(offset),...ranked.slice(0,offset)];}
   const legal=new Set(allowed.map(q=>q.key+':'+q.dir));
   for(const {q}of ranked){if(!legal.has(q.key+':'+q.dir))continue;layout[i]=q;used.add(q.key);yield* dfs(depth+1);used.delete(q.key);layout[i]=null;if(found||nodes>=300||stats.nodes>=maxNodes)break;}
  }
  yield* dfs(0);
 }
 const roots=Math.max(0,...rootOptions.map(xs=>xs.length));
 for(let rank=0;rank<roots;rank++)for(let recipe=0;recipe<recipes;recipe++)for(let si=0;si<plans.length;si++){
  if(!rootOptions[si][rank])continue;stats.anchors++;yield* task(plans[si],si,rootOptions[si][rank],recipe);
  if(stats.nodes>=maxNodes){yield {kind:'done',stats};return;}
 }
 yield {kind:'done',stats};
}
