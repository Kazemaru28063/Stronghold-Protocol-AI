// Experimental public-input constructor. Null poses are unknown, never combatants.
// All tactical scoring is applied to complete, native-contract-valid layouts only.
import {frontOf} from './relations-v127.mjs';
import {signature} from './environment.mjs';
const xy=q=>q.key.split(',').map(Number);
export const holds155=(a,b,e)=>!a||!b||frontOf(...xy(a),a.dir,e.k??1).join(',')===b.key;

export function chainInterleavings155(chain,canHigh,limit=12){
 const ground=chain.filter(i=>!canHigh(i)),high=chain.filter(canHigh),out=[];
 function visit(a,b,prefix){if(out.length>=limit)return;if(a===ground.length&&b===high.length){out.push(prefix);return;}if(a<ground.length)visit(a+1,b,[...prefix,ground[a]]);if(b<high.length)visit(a,b+1,[...prefix,high[b]]);}
 visit(0,0,[]);return out;
}

export function compilePlans155(p,ep,initial,{limit=4}={}){
 const groups=p.edgeGroups.map(g=>g.filter(e=>e.weight>0&&e.source!==e.target&&!(e.type==='copy'&&p.gs[e.target].some(x=>/event_selfdead$/.test(x.effectKey)))).sort((a,b)=>b.weight-a.weight)).filter(g=>g.length);
 const inherited=ep.members.length?ep.contract(initial).edges.map(([source,target])=>({source,target,k:1,type:'devour',weight:0})):[];
 // Aegir topology is fixed per construction branch, but its geometry is rebuilt.
 // Native-order inheritance and all established terminal contracts are rechecked.
 const plans=[],seen=new Set();
 for(let variant=0;variant<limit;variant++){
  const edges=inherited.slice(),omitted=[];
  const sorted=groups.slice().sort((a,b)=>b[0].weight-a[0].weight);
  for(let gi=0;gi<sorted.length;gi++){
   const g=sorted[gi],offset=variant&&gi===variant-1?1:0;
   const options=[...g.slice(offset),...g.slice(0,offset)];
   const chosen=options.find(e=>!edges.some(x=>x.source===e.source&&(x.k??1)===(e.k??1)&&x.target!==e.target));
   if(chosen){if(!edges.some(e=>e.source===chosen.source&&e.target===chosen.target&&(e.k??1)===(chosen.k??1)))edges.push(chosen);}
   else omitted.push({group:gi,reason:'incompatible-facing-with-selected-plan'});
  }
  const key=edges.map(e=>[e.source,e.target,e.k??1].join(':')).sort().join('|');
  if(!seen.has(key)){seen.add(key);plans.push({id:plans.length,edges,omitted,weight:edges.reduce((n,e)=>n+e.weight,0)});}
 }
 if(inherited.length){
  const food=inherited.find(e=>!inherited.some(x=>x.source===e.target))?.target,path=food===undefined?[]:[food];
  while(path.length){const incoming=inherited.filter(e=>e.target===path.at(-1));if(incoming.length!==1||path.includes(incoming[0].source))break;path.push(incoming[0].source);}
  if(path.length>=4){
   const middle=path.slice(1,-1),orders=chainInterleavings155(middle,i=>p.choices[i].some(q=>p.highCells?.has(q.key)));
   for(const order of orders){if(plans.length>=limit+3)break;const sequence=[path[0],...order,path.at(-1)],oldPairs=new Set(path.slice(1).map((i,j)=>i+':'+path[j]));
    const edges=plans[0].edges.filter(e=>e.type!=='devour'||!oldPairs.has(e.source+':'+e.target));
    for(let j=1;j<sequence.length;j++)edges.push({source:sequence[j],target:sequence[j-1],k:1,type:'devour',weight:0});
    if(edges.some(e=>edges.some(x=>x.source===e.source&&(x.k??1)===(e.k??1)&&x.target!==e.target)))continue;
    const key=edges.map(e=>[e.source,e.target,e.k??1].join(':')).sort().join('|');if(seen.has(key))continue;seen.add(key);
    plans.push({id:plans.length,edges,omitted:[],weight:plans[0].weight,chain:{externalFood:food,ground:middle.filter(i=>!p.choices[i].some(q=>p.highCells?.has(q.key))),order}});
   }
  }
 }
 return plans;
}

// Necessary all-different check; passing does not prove directional feasibility.
export function distinctCells155(domains){
 const owners=new Map();
 function match(i,seen){for(const key of new Set(domains[i].map(q=>q.key))){if(seen.has(key))continue;seen.add(key);if(!owners.has(key)||match(owners.get(key),seen)){owners.set(key,i);return true;}}return false;}
 return domains.every((d,i)=>!d||match(i,new Set()));
}

export function constructionOrder155(p,edges,poseRanks){
 const n=p.choices.length,neighbors=Array.from({length:n},()=>new Set()),incoming=Array(n).fill(0);
 for(const e of edges){neighbors[e.source].add(e.target);neighbors[e.target].add(e.source);incoming[e.target]+=e.weight||1;}
 const cells=p.choices.map(xs=>new Set(xs.map(q=>q.key)).size);
 const core=[...Array(n).keys()].sort((a,b)=>incoming[b]-incoming[a]||neighbors[b].size-neighbors[a].size||cells[a]-cells[b]||poseRanks[b][0].v-poseRanks[a][0].v)[0];
 // Degree-two tails are deferred without deleting edges. A bounded DFS embeds
 // them together; partial chains never enter the combat ranking queue.
 const flexible=new Set([...Array(n).keys()].filter(i=>i!==core&&neighbors[i].size<=2&&cells[i]>4&&edges.some(e=>e.type==='devour'&&(e.source===i||e.target===i))));
 const order=[],todo=[core],seen=new Set();
 while(todo.length){const i=todo.shift();if(seen.has(i))continue;seen.add(i);order.push(i);for(const j of [...neighbors[i]].sort((a,b)=>flexible.has(a)-flexible.has(b)||cells[a]-cells[b]))if(!flexible.has(j))todo.push(j);}
 const remaining=[...Array(n).keys()].filter(i=>!seen.has(i)).sort((a,b)=>flexible.has(a)-flexible.has(b)||cells[a]-cells[b]||incoming[b]-incoming[a]);
 return {core,order:[...order,...remaining],deferred:[...flexible].filter(i=>!seen.has(i))};
}

export function* maskedConstruction155({p,ep,contract},initial,{maxNodes=18000,plansLimit=4,perAnchorSolutions=3}={}){
 const stats={nodes:0,matchingRejects:0,emptyDomainRejects:0,contractRejects:0,complete:0,duplicates:0,anchors:0,plans:[],budgetExhausted:false};
 const seen=new Set([signature(initial)]),plans=compilePlans155(p,ep,initial,{limit:plansLimit});
 const poses=p.choices.map((xs,i)=>xs.map(q=>{
  const g=p.geometry[i].get(q.key+':'+q.dir),cover=g?.cover||new Set();
  const coverage=p.model.routes.reduce((n,r)=>n+(r.n||1)*r.tiles.filter(k=>cover.has(k)).length/Math.max(1,r.tiles.length),0);
  return {q,v:coverage*(g?.heal?0.6:1),zone:Math.floor(xy(q)[1]/3)};
 }).sort((a,b)=>b.v-a.v));
 // Round-robin zones protect distinct engagement regions from one high proxy.
 const anchors=rows=>{const buckets=new Map();for(const r of rows){const k=r.zone+':'+r.q.dir;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r.q);}const out=[];for(let i=0;i<Math.max(...[...buckets.values()].map(x=>x.length));i++)for(const b of buckets.values())if(b[i])out.push(b[i]);return out;};
 for(let phase=0;phase<3;phase++)for(const plan of plans){
  const schedule=constructionOrder155(p,plan.edges,poses),record={id:plan.id,phase,...schedule,edges:plan.edges,omitted:plan.omitted,completed:0};stats.plans.push(record);
  const rootOptions=anchors(poses[schedule.core]);
  const anchorLimit=Math.min(rootOptions.length,[12,36,Infinity][phase]);
  for(let ai=phase===0?0:[12,36][phase-1];ai<anchorLimit;ai++){
   stats.anchors++;const layout=Array(p.choices.length).fill(null),used=new Set();let anchorNodes=0,solutions=0;
   const nodeLimit=[120,300,600][phase];
   function domains(){
    const ds=p.choices.map((xs,i)=>layout[i]?null:xs.filter(q=>!used.has(q.key)&&plan.edges.every(e=>e.source===i?holds155(q,layout[e.target],e):e.target===i?holds155(layout[e.source],q,e):true)));
    // Forward support for every edge, including not-yet-placed pairs.
    for(let pass=0;pass<2;pass++)for(const e of plan.edges)if(ds[e.source]&&ds[e.target]){
     ds[e.source]=ds[e.source].filter(a=>ds[e.target].some(b=>a.key!==b.key&&holds155(a,b,e)));
     ds[e.target]=ds[e.target].filter(b=>ds[e.source].some(a=>a.key!==b.key&&holds155(a,b,e)));
    }
    return ds;
   }
   function* dfs(depth){
    if(stats.nodes>=maxNodes||anchorNodes>=nodeLimit||solutions>=perAnchorSolutions)return;
    stats.nodes++;anchorNodes++;yield {kind:'step',stats};
    if(depth===schedule.order.length){
     solutions++;
     if(!ep.admissible(layout)||!contract.valid(layout)){stats.contractRejects++;return;}
     const key=signature(layout);if(seen.has(key)){stats.duplicates++;return;}seen.add(key);stats.complete++;record.completed++;
     yield {kind:'complete',layout:layout.map(q=>({...q})),plan:plan.id,phase,stats};return;
    }
    const ds=domains();if(ds.some(d=>d&&d.length===0)){stats.emptyDomainRejects++;return;}
    if(!distinctCells155(ds)){stats.matchingRejects++;return;}
    const i=schedule.order[depth],allowed=new Set(ds[i].map(q=>q.key+':'+q.dir));
    const choices=depth===0?[rootOptions[ai]]:poses[i].map(r=>r.q).filter(q=>allowed.has(q.key+':'+q.dir));
    for(const q of choices){if(!allowed.has(q.key+':'+q.dir))continue;layout[i]=q;used.add(q.key);yield* dfs(depth+1);used.delete(q.key);layout[i]=null;if(stats.nodes>=maxNodes||anchorNodes>=nodeLimit||solutions>=perAnchorSolutions)break;}
   }
   yield* dfs(0);if(stats.nodes>=maxNodes){stats.budgetExhausted=true;yield {kind:'done',stats};return;}
  }
 }
 yield {kind:'done',stats};
}
