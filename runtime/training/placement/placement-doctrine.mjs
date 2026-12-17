import {frontOf} from './relations.mjs';
const xy=k=>k.split(',').map(Number);
// Edges point from consumer to food. A secondary bard leaf can consume a damage
// terminal without making that damage terminal cease to be the tactical carry.
export function swallowingTree(layout,members){
 if(!members.length)return {valid:true,components:0,cycle:false,edges:[],leaves:[],nodes:[]};
 const byTile=new Map(layout.map((x,i)=>[x.key,i])),edges=[],nodes=new Set(members),parents=new Map();
 for(const i of members){const j=byTile.get(frontOf(...xy(layout[i].key),layout[i].dir).join(','));if(j!==undefined){edges.push([i,j]);nodes.add(j);parents.set(i,j);}}
 let cycle=false;
 for(const i of nodes){const seen=new Set();let j=i;while(parents.has(j)){if(seen.has(j)){cycle=true;break;}seen.add(j);j=parents.get(j);}}
 const links=new Map([...nodes].map(i=>[i,[]]));for(const [i,j] of edges){links.get(i).push(j);links.get(j).push(i);}
 const seen=new Set();let components=0;
 for(const i of nodes)if(!seen.has(i)){components++;const todo=[i];while(todo.length){const j=todo.pop();if(seen.has(j))continue;seen.add(j);todo.push(...links.get(j));}}
 return {valid:components===1&&!cycle&&edges.length===nodes.size-1,components,cycle,edges,nodes:[...nodes],leaves:members.filter(i=>!edges.some(e=>e[1]===i))};
}

// Value of inherited flat ATK, not a high-native-ATK food card's own total DPS.
// Air/ground proportions and pinned skill determine which roles are eligible.
export function terminalRanking(ep,layout){
 const total=ep.p.model.routes.reduce((n,r)=>n+r.n,0)||1,air=ep.p.model.routes.filter(r=>r.fly).reduce((n,r)=>n+r.n,0)/total;
 const crowd=ep.p.model.routes.reduce((n,r)=>n+r.n*Math.min(r.n,Math.max(1,1+(r.peak6||1))),0)/total;
 return ep.members.map(i=>{
  const native=ep.fp.profile(i,layout[i],false),fed=ep.fp.profile(i,layout[i],false,{atkFinal:1000,blockCnt:3});
  const off=(fed.offDps-native.offDps)*(air?(fed.baseAir?air:0)+(1-air):1);
  const on=(fed.onDps-native.onDps)*(air?(fed.skillAir?air:0)+(1-air):1);
  const support=ep.fp.sources[i].pr.auraRatio>0;
  // Long startup/skill vacuum matters: inheritance is valuable outside bursts.
  const pr=ep.fp.sources[i].pr,targets=pr.hitAllBlocked?Math.min(fed.block,crowd):pr.allInRange?crowd:1;
  const crowdScale=pr.hitAllBlocked||pr.allInRange?targets/2.5:1;
  const value=support?0:Math.max(0,off*(1-fed.uptime)+on*fed.uptime)*crowdScale+200*fed.control;
  return {i,value,support,control:fed.control,air:fed.baseAir||fed.skillAir,crowd,targets};
 }).sort((a,b)=>b.value-a.value);
}

export function terminalContract(ep,layout){
 const tree=swallowingTree(layout,ep.members);if(!tree.valid||!ep.members.length)return {...tree,terminalOkay:tree.valid};
 const ranking=terminalRanking(ep,layout),best=ranking[0]?.value||0;
 // Only the support extension may consume a main carry. A low-efficiency food
// card cannot swallow it and erase the requested terminal structure.
 const tactical=ep.members.filter(i=>{
  const todo=[i],seen=new Set([i]);
  while(todo.length){const food=todo.pop();for(const [consumer,parent] of tree.edges)if(parent===food&&!seen.has(consumer)){
   if(!ranking.find(x=>x.i===consumer)?.support)return false;
   seen.add(consumer);todo.push(consumer);
  }}return true;
 });
 // Estimated inherited-ATK efficiency is guidance, not a legality constraint.
 const supportLeaves=ranking.filter(r=>r.support).every(r=>tree.leaves.includes(r.i));
 // Only Gravel + Indom has the mandatory repeated-death role. A death talent
 // alone must not turn Specter / Unchained into a disposable terminal.
 const deathLeaf=i=>ep.fp.sources[i].name==='砾'&&ep.p.active.includes('indomShip');
 const terminalHeuristicOkay=supportLeaves&&(!best||tactical.some(i=>(ranking.find(x=>x.i===i)?.value||0)>=best*.95)&&tactical.every(i=>{
  const r=ranking.find(x=>x.i===i);return r.support||deathLeaf(i)||r.value>=best*.4||r.control>=.2&&r.value>0;
 }));
 // Strict survival contract for the adopted Pith build. A leaf is never eaten;
 // do not rely on an approximate five-Aegir revival queue to waive this guard.
 const pith=ep.members.filter(i=>ep.fp.sources[i].def?.charId==='char_616_pithst'||ep.fp.sources[i].id==='chess_char_1_15_a');
 const pithProtected=pith.every(i=>tree.leaves.includes(i));
 const terminalOkay=tree.leaves.length<=2&&pithProtected;
 return {...tree,terminalOkay,terminalHeuristicOkay,pithProtected,tactical,ranking};
}
