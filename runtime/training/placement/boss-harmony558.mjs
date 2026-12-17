// Public-state repair for Harmony members omitted from the Aegir chain.
// Only complete legal single-member moves/swaps are nominated; native combat selects.
import {signature} from './environment.mjs';
export function harmony558Proposals(ep,base,{limit=2,shouldStop=()=>false}={}){
 if(process.env.STRONGHOLD_OPS558!=='1'||!ep.p.active.includes('egirShip')||!ep.p.active.includes('maniShip')||ep.admissible(base))return [];
 const rows=[],seen=new Set(),allowed=ep.p.choices.map(xs=>new Set(xs.map(x=>x.key+':'+x.dir)));
 for(const i of ep.members.filter(i=>ep.p.bonds[i].includes('maniShip'))){
  for(const pos of ep.p.choices[i]){
   if(shouldStop())break;
   const l=base.slice(),j=l.findIndex((p,k)=>k!==i&&p.key===pos.key);l[i]=pos;
   if(j>=0){const displaced={...base[j],key:base[i].key};if(!allowed[j].has(displaced.key+':'+displaced.dir))continue;l[j]=displaced;}
   if(!ep.admissible(l))continue;
   const sig=signature(l);if(seen.has(sig))continue;seen.add(sig);
   const a=base[i].key.split(',').map(Number),b=pos.key.split(',').map(Number),distance=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
   rows.push({layout:l,kind:'harmony-chain558',unit:i,edits:1+Number(j>=0),distance,turned:pos.dir!==base[i].dir,proxy:ep.score(l)});
  }
 }
 // Preserve short repairs and their existing firing directions before trying
 // a wholesale tree reconstruction. The final decision is always simulated.
 return rows.sort((a,b)=>a.edits-b.edits||a.distance-b.distance||Number(a.turned)-Number(b.turned)||b.proxy-a.proxy).slice(0,limit);
}
