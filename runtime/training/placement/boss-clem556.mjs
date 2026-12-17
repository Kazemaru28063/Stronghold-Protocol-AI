// Joint spatial proposal: legal swap/move plus facing, with active Skillful
// coverage and the native kit's vortex endpoint. No recorded outcomes are inputs.
import {signature} from './environment.mjs';
export function clem556Proposals(ep,base,{limit=3,shouldStop=()=>false}={}){
 if(process.env.STRONGHOLD_OPS556!=='1'||!ep.p.active.includes('skillfulShip'))return [];
 const initial=ep.profilesAt(base),targets=ep.analyze(base).targets.filter(t=>t.boss);
 const rows=[],seen=new Set([signature(base)]);
 const hit=r=>targets.reduce((n,t)=>n+t.samples.reduce((v,s)=>v+s.weight*Number(s.keys.some(k=>r.callbackControlRange?.has(k))),0),0);
 for(let i=0;i<initial.length;i++){
  if(initial[i].skillId!=='skchr_clemnt_2')continue;
  const baseline=ep.fp.auraAt(base,i)?hit(initial[i]):0;
  for(const pos of ep.p.choices[i]){
   if(shouldStop())break;
   const l=base.slice(),j=l.findIndex((v,k)=>k!==i&&v.key===pos.key);l[i]=pos;
   if(j>=0){const p={...base[j],key:base[i].key};if(!ep.p.choices[j].some(v=>v.key===p.key&&v.dir===p.dir))continue;l[j]=p;}
   if(!ep.fp.auraAt(l,i)||!ep.admissible(l))continue;
   const key=signature(l);if(seen.has(key))continue;seen.add(key);
   const r=ep.fp.profile(i,pos,true),coverage=hit(r);
   if(coverage<=baseline||coverage<=0)continue;
   // Prefer keeping the existing team intact when equivalent endpoints exist.
   rows.push({layout:l,kind:'skillful-vortex556',unit:i,coverage,proxy:coverage*1e6+ep.score(l)});
  }
 }
 return rows.sort((a,b)=>b.proxy-a.proxy).slice(0,limit);
}
