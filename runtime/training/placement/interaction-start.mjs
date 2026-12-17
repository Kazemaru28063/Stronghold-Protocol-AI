import {optionHolds156,intentHolds156,edgeAtoms156} from './relation-intent156.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {subtreeSize167} from './formation-guard167.mjs';

// A cheap alternative to rebuilding an entire formation. Keep one endpoint
// on its tile and close the missing edge, preserving the other unit's facing.
export function* closeInteraction(ctx,start){
 const {p,ep,intents,contract}=ctx;
 for(const group of intents.groups){
  if(group.some(edge=>edge.weight===group[0].weight&&optionHolds156(start,edge)))continue;
  for(const edge of group){
   if(edge.weight!==group[0].weight)break;
   const {source,target}=edge;
   function proposal(assignments){
    const layout=relocateMany(p,start,assignments);
    if(layout&&optionHolds156(layout,edge)&&ep.admissible(layout)&&contract.valid(layout)){
     return {layout,kind:'close-interaction',plan:null,core:source,region:null};
    }
   }
   for(const pos of p.choices[source]){
    if(intentHolds156(pos,start[target],edge)){
     const q=proposal([{unit:source,pos}]);if(q)yield q;
    }
    if(pos.key!==start[source].key)continue;
    for(const dest of p.choices[target]){
     if(dest.dir!==start[target].dir||!intentHolds156(pos,dest,edge))continue;
     const q=proposal([{unit:source,pos},{unit:target,pos:dest}]);if(q)yield q;
    }
   }
  }
 }
}

// Evaluate all realized groups together when closing a missing interaction.
// Return intermediates as well as the combined repair; combat chooses the winner.
export function joinedInteractionLayouts(ctx,start){
 const potential=l=>ctx.intents.groups.reduce((sum,g)=>sum+(g.find(edge=>optionHolds156(l,edge))?.weight||0),0);
 const moved=l=>l.reduce((n,pos,i)=>n+Number(pos.key!==start[i].key)*2+Number(pos.dir!==start[i].dir),0);
 let current=start,score=potential(start);
 const result=[];
 for(let pass=0;pass<ctx.intents.groups.length;pass++){
  let highest=score,best=null;
  const seen=new Set(),choices=[];
  for(const q of closeInteraction(ctx,current)){
   if(ctx.ep.members.length&&subtreeSize167(ctx.ep.contract(q.layout))>4)continue;
   const value=potential(q.layout);
   if(value<=score+1e-8||value<highest-1e-8)continue;
   if(value>highest+1e-8){choices.length=0;seen.clear();highest=value;}
   const key=q.layout.map(x=>x.key+x.dir).join('|');
   if(!seen.has(key)){seen.add(key);choices.push(q.layout);}
  }
  if(!choices.length)break;
  // Among equally productive repairs, first preserve the occupied firing line.
  const shortlist=choices.sort((a,b)=>moved(a)-moved(b)).slice(0,8);
  best=shortlist.map(layout=>({layout,guide:ctx.ep.score(layout)})).sort((a,b)=>b.guide-a.guide)[0].layout;
  result.push(best);current=best;score=highest;
 }
 return result.length>1?[result[0],result.at(-1)]:result;
}

// Additional candidates, never a replacement reward or a ban on tactical sacrifice.
// Close an edge without reducing any already realized group's opportunity; then
// translate whole connected components while preserving their orientations.
export function retainedInteractionLayouts(ctx,start){
 const {p,ep,intents,contract}=ctx;
 const values=l=>intents.groups.map(g=>g.reduce((v,e)=>optionHolds156(l,e)?Math.max(v,e.weight):v,0));
 const initial=values(start),preserves=l=>values(l).every((v,i)=>v+1e-8>=initial[i]);
 const signature=l=>l.map(x=>x.key+':'+x.dir).join('|');
 const candidates=new Map();
 const add=(layout,kind)=>{
  if(!layout||!preserves(layout)||!ep.admissible(layout)||!contract.valid(layout))return;
  if(ep.members.length&&subtreeSize167(ep.contract(layout))>4)return;
  const key=signature(layout);if(key===signature(start)||candidates.has(key))return;
  candidates.set(key,{layout,kind,value:values(layout).reduce((a,b)=>a+b,0),guide:ep.score(layout)});
 };
 for(const q of closeInteraction(ctx,start))add(q.layout,'retained-close');
 const parent=start.map((_,i)=>i),root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
 for(const g of intents.groups)for(const e of g)if(optionHolds156(start,e)){
  for(const atom of edgeAtoms156(e))parent[root(atom.source)]=root(atom.target);
 }
 const parts=new Map();for(let i=0;i<start.length;i++){const k=root(i);if(!parts.has(k))parts.set(k,[]);parts.get(k).push(i);}
 for(const units of parts.values()){
  for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
   add(relocateMany(p,start,units.map(unit=>{const [r,c]=start[unit].key.split(',').map(Number);return {unit,pos:{key:(r+dr)+','+(c+dc),dir:start[unit].dir}};})),'component-'+units.join('-'));
  }
 }
 // Keep the best proposal per component plus two non-destructive edge closures.
 const groups=new Map();for(const q of candidates.values()){if(!groups.has(q.kind))groups.set(q.kind,[]);groups.get(q.kind).push(q);}
 return [...groups].flatMap(([kind,qs])=>qs.sort((a,b)=>b.value-a.value||b.guide-a.guide).slice(0,kind==='retained-close'?2:1)).slice(0,10);
}
