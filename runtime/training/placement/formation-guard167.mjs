// Bound only the branched subtree. The remaining shared chain stays flexible.
export function subtreeSize167(tree){
 if(tree.leaves.length<2)return tree.leaves.length;
 const next=new Map(tree.edges),paths=tree.leaves.map(i=>{const a=[i];while(next.has(a.at(-1))&&!a.includes(next.get(a.at(-1))))a.push(next.get(a.at(-1)));return a;});
 const root=paths[0].find(i=>paths.every(p=>p.includes(i)));if(root==null)return Infinity;
 return new Set(paths.flatMap(p=>p.slice(0,p.indexOf(root)+1))).size;
}
export function candidateShapeAllowed167(ctx,layout){
 if(!ctx.ep.members.length)return true;
 return subtreeSize167(ctx.ep.contract(layout))<=(ctx.p.s.round>=12?5:4);
}
