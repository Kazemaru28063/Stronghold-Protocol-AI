// Immutable context for one hypothetical inventory/lineup evaluation. Preserve
// the canonical full-name counting policy and its member order exactly.
import {assets,combatBondDisabled} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
export function prepareRosterContext(o,c,provided=null){
 const all=provided||assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),disabled=new Set(Object.keys(c.bonds).filter(id=>combatBondDisabled(o,id))),layerByBond=new Map();
 for(const b of o.own.bonds||[]){const id=b.id||b.bondId;if(!layerByBond.has(id))layerByBond.set(id,b.layers||0);}
 const specs=Object.entries(c.bonds).map(([id,b])=>({id,mode:b.countMode,thresholds:b.thresholds||[],core:b.isCore,downward:b.thresholdTemplate==='count_threshold_downward',disabled:disabled.has(id),poolDisabled:o.public.disabledBonds?.includes(id)||false,layers:layerByBond.get(id)||0})),byId=new Map(specs.map(x=>[x.id,x])),goldBonds=specs.filter(x=>x.mode==='BOARD_ALL_CHESS');
 const rows=all.map(p=>{const r=c.chess[p.id];return{uid:p.uid,zone:p.zone,name:r.canonicalFullName,gold:r.isGolden,harmony:r.bonds?.includes('maniShip'),bonds:pieceBonds(p,c).filter(id=>byId.has(id))};}),groups=new Map();
 for(const p of all){const r=c.chess[p.id],name=r.canonicalFullName;if(!groups.has(name))groups.set(name,{r,normal:0,gold:0,uids:[]});const g=groups.get(name);g[r.isGolden?'gold':'normal']++;g.uids.push(p.uid);}
 return{assets:all,groups,countRoster(ids){
  const selected=new Set(ids),sets=new Map(),add=(id,name)=>{if(!sets.has(id))sets.set(id,new Set());sets.get(id).add(name);};let harmony=false;
  // BOARD_AND_DECK sees selected pieces first, then undeployed board/hand
  // pieces; an unselected TEMP piece is not a reserve member.
  for(const p of rows)if(selected.has(p.uid)){
   for(const id of p.bonds)if(byId.get(id).mode!=='BOARD_ALL_CHESS')add(id,p.name);
   if(p.gold)for(const b of goldBonds)add(b.id,p.name);
   if(p.harmony&&!disabled.has('maniShip'))harmony=true;
  }
  for(const p of rows)if(!selected.has(p.uid)&&(p.zone==='board'||p.zone==='hand'))for(const id of p.bonds)if(byId.get(id).mode==='BOARD_AND_DECK')add(id,p.name);
  const out={};for(const b of specs){const names=[...(sets.get(b.id)||[])],count=names.length,tier=b.disabled?0:b.downward?(count===1?1:0):b.thresholds.filter(n=>n<=count).length;out[b.id]={id:b.id,names,count,tier,active:tier>0,disabled:b.disabled,poolDisabled:b.poolDisabled,layers:b.layers};}
  if(harmony)for(const b of specs){const v=out[b.id];if(b.core&&v.count>0&&!v.disabled){v.harmony=1;v.count++;v.tier=b.thresholds.filter(n=>n<=v.count).length;v.active=v.tier>0;}}
  return out;
 }};
}
