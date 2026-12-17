// Public lane geometry. The enemy's first hit consumes the single shared
// levitation, so extra coverage in front of the firing line can be harmful.
import {signature} from '../../placement/environment.mjs';
const same=(a,b)=>a.key===b.key&&a.dir===b.dir;
export function controlOptions(m,d,accept){
 const op=d.operators,p=m.c.p,units=m.s.roster;
 const caster=units.findIndex(x=>x.name==='阿罗玛');
 if(caster<0||m.boss)return [];
 const paths=p.model.routes.filter(r=>!r.fly&&r.tiles.length);
 if(!paths.length)return [];
 const info=(i,q)=>p.geometry[i].get(q.key+':'+q.dir);
 const targets=new Set(paths.flatMap(r=>r.tiles));
 const current=op[caster],choices=new Map();
 const eligible=i=>['伺夜','流明','安洁莉娜','引星棘刺','阿罗玛','德克萨斯'].includes(units[i].name);
 for(const q of p.choices[caster]){
  if(same(current,q))continue;
  const other=op.findIndex((v,i)=>i!==caster&&v.key===q.key);
  if(other>=0&&(!eligible(other)||!info(other,current)))continue;
  const cover=info(caster,q).cover;
  if(![...cover].some(k=>targets.has(k)))continue;
  const next=op.slice();next[caster]={...q};if(other>=0)next[other]={...current};
  if(!m.valid(next)||!accept(next))continue;
  let impact=0;
  for(const r of paths){
   const at=r.tiles.findIndex(k=>cover.has(k)); if(at<0)continue;
   // Count allies that can hit at first contact and in the next tile.
   // Attacks during levitation require air targeting. Landing also matters.
   let overlap=0;
   for(const [i,loc] of next.entries()){
    if(i===caster)continue;
    const v=info(i,loc);if(!v||v.heal||!(v.dps>0))continue;
    if(v.cover.has(r.tiles[at]))overlap+=v.air?2:1;
    if(v.cover.has(r.tiles[at+1]))overlap+=.5;
   }
   if(overlap>0)impact+=(r.n||1)*overlap;
  }
  if(impact<=0)continue;
  const mode=other>=0?'swap':'aim';
  const best=choices.get(mode);
  if(!best||impact>best.impact)choices.set(mode,{impact,next,mode});
 }
 return [...choices.values()].sort((x,y)=>y.impact-x.impact).map(x=>({name:'control-'+x.mode,d:m.make(x.next,d)}));
}
export function addControl(z){
 const {m,pool,base}=z;
 if(m.boss||m.q.r!=='siracusa'||!m.s.roster.some(x=>x.name==='阿罗玛')||z.elapsed()>=z.limit*.70)return;
 const more=controlOptions(m,pool.choose,op=>base.sk.accepts(op));
 if(!more.length)return;
 const prev=pool.queue,seen=new Set();
 pool.queue=[prev[0],...more,...prev.slice(1)].filter(x=>{
  const key=signature(x.d);if(seen.has(key))return false;seen.add(key);return true;
 });
 for(const [k,i] of Object.entries(pool.picks))if(i>=0)pool.picks[k]=pool.queue.findIndex(x=>signature(x.d)===signature(prev[i].d));
 z.ms=z.elapsed();
}
