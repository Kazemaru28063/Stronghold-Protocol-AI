import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

// Compare the completed identity before deciding who deserves the field slot.
// This is strategy-local hypothetical evaluation, never an operations callback.
export function transferChoice(o,c,ctx){
 const home=ctx.profile?.homeId;if(!home||!ctx.evaluate)return null;
 const all=assets(o),loose=all.filter(p=>p.kind==='item'),out=[];
 for(const p of all.filter(p=>p.kind==='chess'&&!pieceBonds(p,c).includes(home))){
  const worn=p.items||[],orb=worn.find(i=>c.items[i.id]?.canGiveBond)||loose.find(i=>c.items[i.id]?.canGiveBond),
   garment=worn.find(i=>c.items[i.id]?.giveBondId===home)||loose.find(i=>c.items[i.id]?.giveBondId===home);
  if(!orb||!garment)continue;
  const pending=[orb,garment].filter(i=>!worn.some(w=>w.uid===i.uid));
  if(!pending.length||worn.length+pending.length>2)continue;
  const q=structuredClone(o),ids=new Set(pending.map(i=>i.uid));
  for(const zone of ['board','hand','temp'])q.own[zone]=q.own[zone].map(x=>x?.uid===p.uid?{...x,items:[...worn,...pending]}:ids.has(x?.uid)?null:x);
  const after=ctx.evaluate(q);if(!after.selectedUids.includes(p.uid))continue;
  const value=after.score-ctx.best.score;if(!(value>0))continue;
  const action={t:'g.equip',itemUid:pending[0].uid,targetUid:p.uid};
  if(!checkAction(o,action,c).plausible)continue;
  out.push({targetUid:p.uid,items:pending,value,home,wasSelected:ctx.best.selectedUids.includes(p.uid)});
 }
 return out.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid)[0]||null;
}
