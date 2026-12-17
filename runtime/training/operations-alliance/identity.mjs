// Drawn bans filter the pool; only explicit mode/off bans suppress combat.
// Old snapshots lacking the public split remain conservative unless their
// own public bond panel proves activation. No hidden Match state is read.
export function combatBondDisabled(o,id){
 const native=o.own.bonds?.find(b=>(b.id||b.bondId)===id);
 if(native?.off===true)return true;
 if(Array.isArray(o.public.drawnDisabledBonds))return !!o.public.disabledBonds?.includes(id)&&!o.public.drawnDisabledBonds.includes(id);
 if(native?.active===true)return false;
 return !!o.public.disabledBonds?.includes(id);
}
// For inventory and lineup checks only. Do not change which playbook is
// eligible or which actors can be offered by the shop. Keep the prior
// candidate selectable for paired comparisons.
export function unavailableOnField(o,id){
 return Number(process.env.SP_REV560)>=15 ? combatBondDisabled(o,id) : !!o.public.disabledBonds?.includes(id);
}
export function localBondEvidence(o,c){
 return(o.own.bonds||[]).filter(b=>o.public.disabledBonds?.includes(b.id||b.bondId)&&b.active&&!b.off).map(b=>({id:b.id||b.bondId,poolDisabled:true,nativeActive:true,nativeTier:b.tier,nativeCount:b.count,reason:'drawn-pool-ban-does-not-disable-held-members',source:'native-own-visible-bond-panel',usableForStrategy:true,userAcceptedLocalRule:true,scope:'Pool/activation separation only; does not accept helper-quality or other counting exceptions'}));
}
let fastAssetsDepth199=0;
export function withFastAssets199(fn){fastAssetsDepth199++;try{return fn();}finally{fastAssetsDepth199--;}}
export function assets(o){
 if(fastAssetsDepth199){const out=[];for(const zone of ['board','hand','temp']){const list=o.own[zone]||[];for(let slot=0;slot<list.length;slot++){const p=list[slot];if(p)out.push({...p,zone,slot});}}return out;}
 return['board','hand','temp'].flatMap(zone=>(o.own[zone]||[]).flatMap((p,slot)=>p?[{...p,zone,slot}]:[]));
}
export function countMembers(o,c,selectedUids=null){
 const all=assets(o),selected=selectedUids?new Set(selectedUids):new Set(all.filter(x=>x.zone==='board').map(x=>x.uid));
 // In a proposed roster, withdrawing a field unit puts it on the bench. It
 // still belongs to BOARD_AND_DECK bonds. Do not silently drop that member
 // from Foresight/Miracle/Investment while evaluating a different field set.
 // With no proposed set, inspect the real zones exactly (including temp rules).
 const board=all.filter(x=>x.kind==='chess'&&selected.has(x.uid)),hand=all.filter(x=>x.kind==='chess'&&!selected.has(x.uid)&&(x.zone==='hand'||selectedUids!==null&&x.zone==='board')),out={},differences=[];
 for(const [id,b]of Object.entries(c.bonds)){const eligible=b.countMode==='BOARD_AND_DECK'?[...board,...hand]:board;
  const members=eligible.filter(x=>{const r=c.chess[x.id];return r&&(b.countMode==='BOARD_ALL_CHESS'?r.isGolden:r.bonds?.includes(id));}),names=[...new Set(members.map(x=>c.chess[x.id].canonicalFullName))],count=names.length,disabled=combatBondDisabled(o,id),poolDisabled=!!o.public.disabledBonds?.includes(id),thresholds=b.thresholds||[],tier=disabled?0:thresholds.filter(n=>n<=count).length;
  out[id]={id,names,count,tier,active:tier>0,disabled:!!disabled,poolDisabled,layers:o.own.bonds.find(x=>(x.id||x.bondId)===id)?.layers||0};
  const native=o.own.bonds.find(x=>(x.id||x.bondId)===id);
  if(!selectedUids&&native&&Number.isFinite(native.count)&&(native.count!==count||id==='deputShip'&&Number.isFinite(native.tier)&&native.tier!==tier))differences.push({id,plannedCount:count,nativeCount:native.count,plannedTier:tier,nativeTier:native.tier,reason:id==='deputShip'?'suspected-helper-quality-count-bug':id==='suntShip'?'elite-instance-count-exception':'native-count-adjustment-or-unsupported-equipment',usableForStrategy:false,excludeFromNormativeStrengthEvidence:true});
 }
 if(board.some(p=>(p.items||[]).some(x=>c.items[x.id]?.canGiveBond||c.items[x.id]?.giveBondId)))differences.push({id:'equipment-counting',reason:'Equipment-dependent membership requires separate audit; no bonus assumed.',usableForStrategy:false});
 return{bonds:out,differences,policy:'canonical-full-name-quality-deduplicated'};
}
