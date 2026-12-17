// A fixed preference order, not a learned strategy selector. A random teammate
// can take any band; no strategy is reserved for a controlled cover seat.
export const BRANCHES=Object.freeze({russell:'band_ioleta',dusk:'band_dusk',touch:'band_amedic',amiya:'band_amiya',warfarin:'band_bldsk',auto:null});
const primary=['russell','dusk','touch'],secondary=['amiya','warfarin'];
export function bandPreferences(branch='auto'){
 const order=branch==='auto'?['touch','russell','dusk',...secondary]:secondary.includes(branch)?[branch,...secondary.filter(x=>x!==branch),...primary]:[branch,...primary.filter(x=>x!==branch),...secondary];
 return order.map(x=>BRANCHES[x]).filter(Boolean);
}
export function branchForBand(bandId){return Object.entries(BRANCHES).find(([,id])=>id&&id===bandId)?.[0]??null;}

export function additionalBranchValue(o,c,pieces,roles,counts){
 if(o.own.bandId==='band_amiya'){
  const active=Object.values(counts.bonds).filter(b=>b.active&&!b.disabled).length;
  const bb=c.bands.band_amiya.buffs.find(b=>b.bbStr?.key==='act1autochess_band2_buff')?.bb||{};let atk=0,hp=0;
  for(let i=1;bb['value_'+i]!=null;i++)if(active>=bb['value_'+i]){atk=bb['atk_'+i]||0;hp=bb['max_hp_'+i]||0;}
  const attackUtility=roles.reduce((s,r)=>s+r.ground+r.air*.3+r.direct+r.regen,0),hpUtility=roles.reduce((s,r)=>s+r.tank+r.ground*.2,0);
  return{value:(atk*attackUtility+hp*hpUtility)*2,kind:'amiya-active-bond-stat-proxy',activeBonds:active,atkRatio:atk,hpRatio:hp,scope:'Useful bodies first; no claim that a stat ratio certifies survival.'};
 }
 if(o.own.bandId==='band_bldsk'){
  const step=c.bands.band_bldsk.buffs.find(b=>b.key==='prep_finish_char_bond_add_layer')?.bb.layer||0,tiers=new Map();
  for(const p of pieces){const rec=c.chess[p.id],tier=p.tier??rec.tier;if(!tiers.has(tier))tiers.set(tier,[]);tiers.get(tier).push(p);}
  const groups=[...tiers].map(([tier,ps])=>{const eligible=ps.map(p=>{const rec=c.chess[p.id],r=roles.find(r=>r.uid===p.uid),useful=r&&(r.tank+r.ground+r.direct+r.regen)>.3;return useful?(rec.bonds||[]).filter(id=>counts.bonds[id]?.active&&!counts.bonds[id]?.disabled).length:0;});return{tier,recipients:ps.length,expectedUsefulActiveLayers:step*eligible.reduce((s,x)=>s+x,0)/ps.length};});
  const expected=groups.reduce((s,g)=>s+g.expectedUsefulActiveLayers,0);
  return{value:expected*.15,kind:'warfarin-prep-end-tier-growth-proxy',groups,expectedUsefulActiveLayers:expected,scope:'Native grant also grows inactive bonds; only useful currently active bonds receive this small planning bonus. Ordinary and elite of one tier share a group. No useless body is rewarded just for its tier.'};
 }
 return{value:0,kind:'other-branch'};
}
