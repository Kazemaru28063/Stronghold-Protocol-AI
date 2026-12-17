// Keep T15 production only if the same T14 encounter remains a safe clear.
import {data} from './environment.mjs';
export function nextPrep556(s){
 if(process.env.STRONGHOLD_OPS556!=='1'||s.round!==14||s.team.length!==1)return null;
 const seat=s.team[0],r=seat.roster,rec=i=>data.chess[r[i].id],name=i=>rec(i).canonicalFullName??rec(i).name;
 const suzu=r.findIndex((_,i)=>name(i)==='铃兰');
 const honey=r.findIndex((p,i)=>{
  if(name(i)!=='忍冬'||!rec(i).isGolden)return false;
  const items=p.items.map(x=>data.items[x.id??x]);
  return items.some(x=>x?.canGiveBond)&&items.some(x=>['kjeragShip','victoriaShip'].includes(x?.giveBondId)&&!seat.disabledBonds?.includes(x.giveBondId));
 });
 if(suzu<0||honey<0)return null;
 const offsets={UP:[1,0],DOWN:[-1,0],RIGHT:[0,1],LEFT:[0,-1]};
 const distance=rec(suzu).isGolden?2:1;
 const aligned=(a,b)=>{
  const [y,x]=a.key.split(',').map(Number),[dy,dx]=offsets[a.dir];
  for(let i=1;i<=distance;i++)if(b.key===(y+i*dy)+','+(x+i*dx))return true;
  return false;
 };
 const ready=l=>aligned(l[suzu],l[honey]);
 const propose=(ep,l)=>{
  if(ready(l))return [];
  const out=[];
  for(const i of [suzu,honey])for(const pos of ep.p.choices[i]){
   if(i===honey&&pos.dir!==l[i].dir)continue;
   const x=l.slice(),j=l.findIndex((u,k)=>k!==i&&u.key===pos.key);
   if(j>=0){
    if(!ep.p.choices[j].some(p=>p.key===l[i].key&&p.dir===l[j].dir))continue;
    x[j]={...l[j],key:l[i].key};
   }
   x[i]=pos;
   if(!ready(x)||!ep.admissible(x))continue;
   const [a,b]=l[i].key.split(',').map(Number),[y,z]=pos.key.split(',').map(Number);
   out.push({x,cost:Math.abs(a-y)+Math.abs(b-z)+Number(i!==suzu)+2*Number(j>=0)+.1*Number(pos.dir!==l[i].dir)});
  }
  return out.sort((a,b)=>a.cost-b.cost).slice(0,3).map(p=>p.x);
 };
 return {ready,propose};
}
export const safeFollowup556=(baseline,other)=>other.wins===1&&other.lp>=baseline.lp&&
 (baseline.wins<1||other.time<=Math.max(120,baseline.time*1.05));

