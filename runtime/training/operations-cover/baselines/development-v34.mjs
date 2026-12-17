// Public, cheap developmental estimates. Counterfactual elites are used only
// for ranking a reserve; no imaginary card, funds or layer reaches the engine.
import {assets} from '../identity.mjs';

export function developmentValue(o,c,ps,rs,counts,plan){
 const active=id=>!!counts[id]?.active&&!counts[id]?.disabled;
 const layers=id=>o.own.bonds.find(b=>(b.bondId||b.id)===id)?.layers||0;
 const wanted=['steadShip','deputShip',plan.offense].filter(Boolean);
 const w=id=>id==='steadShip'?1:id==='deputShip'?.55:id===plan.offense?.3:0;
 const horizon=Math.max(0,Math.min(5,(o.public.bossRound||14)-o.public.round));
 const rate=Object.fromEntries(wanted.map(id=>[id,0])),sources=[];
 const helpers=counts.deputShip?.count||0,bb=c.bonds.deputShip.bb;
 if(active('deputShip'))for(const id of wanted)if(active(id)){const n=helpers>=3?bb.more_layer:bb.layer;rate[id]+=n;sources.push({source:'helper-threshold',bond:id,perPrep:n});}
 const activeBonds=Object.keys(counts).filter(active),max=Math.max(-1,...activeBonds.map(layers)),highest=activeBonds.filter(id=>layers(id)===max);
 // A tied recipient or changed prep-order is uncertain: divide the potential
 // rather than silently assigning all highest-bond grants to guard.
 const selected=new Set(ps.map(p=>p.uid));
 // The native dispatcher invokes prep grants from both board and hand;
 // character_target_inboard is the explicit exception. A withdrawn piece
 // keeps its hand-eligible grant, so it earns no fictitious deployment bonus.
 const sourcesInZones=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]&&(selected.has(p.uid)||p.zone!=='temp'));
 for(const p of sourcesInZones){const rec=c.chess[p.id],r=rs.find(r=>r.uid===p.uid);for(const gid of rec.garrisonIds||[]){const g=c.garrisons[gid];if(g?.eventType!=='SERVER_PREP_FIN'||!selected.has(p.uid)&&g.bbStr?.conditionkey==='character_target_inboard')continue;
  const ids=(g.bbStr?.bond||'').split(',').filter(Boolean);let entries=[];
  if(g.effectType==='SERVER_ADD_BOND')entries=ids.map(id=>[id,g.bb.count||0]);
  if(g.effectType==='SERVER_ADD_BOND_METHOD'&&g.bbStr?.add_method==='same_row')entries=ids.map(id=>[id,(g.bb.multi||1)*Math.min(2,ps.length)]); // conservative two-body opportunity, not a promised row
  if(g.effectType==='SERVER_ADD_BOND_ACTIVATED_MOST_LAYER')entries=highest.map(id=>[id,(g.bb.count||0)/highest.length]);
  const incompatible=r?.unhealable&&rs.reduce((s,x)=>s+x.regen,0)<.35&&r.self<.5;
  for(const [id,n]of entries)if(active(id)&&w(id)){const value=n;rate[id]+=value;sources.push({uid:p.uid,source:gid,zone:selected.has(p.uid)?'field':'reserve',requiresField:g.bbStr?.conditionkey==='character_target_inboard',bond:id,perPrep:value,conditional:g.effectType!=='SERVER_ADD_BOND',incompatibleRecovery:!!incompatible});}
 }}
 const projectedGuard=layers('steadShip')+rate.steadShip*horizon;
 const growth=Object.entries(rate).reduce((s,[id,n])=>s+n*w(id),0)*horizon*.18;
 const names=new Set();let alignment=0;
 for(const p of ps){const rec=c.chess[p.id];if(!(rec.bonds||[]).some(id=>wanted.includes(id)&&plan.targets[id]))continue;alignment+=names.has(rec.canonicalFullName)?.3:1.2;names.add(rec.canonicalFullName);}
 return{value:growth+alignment,growth,alignment,rate,horizon,projectedGuard,currentGuard:layers('steadShip'),guardTarget:100,sources,status:'bounded-public-growth-opportunity-not-guaranteed-layers'};
}

export function attachUpgradeOptions(o,c,best,assess){
 const owned=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),selected=new Set(best.selectedUids),field=owned.filter(p=>selected.has(p.uid));
 const plan=best.composition,route=['steadShip','deputShip',plan.offense].filter(id=>id&&plan.targets[id]),n=id=>best.counts[id]?.count||0;
 const backbone=n('steadShip')>=2&&n('deputShip')>=2;
 best.fieldScore=best.score;best.upgradeOptions=[];best.reserveValue=0;
 if(!backbone||field.length<6||o.public.round>=(o.public.bossRound||14))return best;
 const groups=new Map();for(const p of owned){const r=c.chess[p.id];if(r.isGolden||!r.goldenId||!r.bonds.some(id=>route.includes(id)))continue;if(!groups.has(r.baseId))groups.set(r.baseId,[]);groups.get(r.baseId).push(p);}
 for(const [id,ps]of groups){
  if(ps.some(p=>selected.has(p.uid))||owned.some(p=>c.chess[p.id].baseId===id&&c.chess[p.id].isGolden))continue;
  const rec=c.chess[id],need=c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3,missing=Math.max(0,need-ps.length);
  const remaining=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById[id]:null;
  if(remaining!==null&&remaining<missing)continue;
  const first=ps[0],gold={...first,id:rec.goldenId,items:first.items||[]};
  const consumed=new Set(ps.map(p=>p.uid));
  // Keep other owned reserves and their real prep grants in the alternative.
  // Only the hypothetical promoted family's normal copies are consumed.
  const q={...o,own:{...o.own,board:[...field,gold],hand:owned.filter(p=>!selected.has(p.uid)&&!consumed.has(p.uid)&&p.zone!=='temp'),temp:owned.filter(p=>!selected.has(p.uid)&&!consumed.has(p.uid)&&p.zone==='temp')}};let alternative=null;
  for(const replaced of field){const ids=field.filter(x=>x.uid!==replaced.uid).map(x=>x.uid).concat(gold.uid),a=assess(q,ids);
   if(a.components.deficits+a.components.recoveryGap>best.components.deficits+best.components.recoveryGap+.01)continue;
   if(route.some(id=>n(id)>=2&&(a.counts[id]?.count||0)<2))continue;
   if(n('steadShip')>=3&&(a.counts.steadShip?.count||0)<3)continue;
   if(!alternative||a.score>alternative.score)alternative={score:a.score,replaces:replaced.uid,replacesName:c.chess[replaced.id].canonicalFullName};
  }
  const gain=alternative?alternative.score-best.fieldScore:0;if(gain<=.15)continue;
  const progress=Math.min(2,ps.length),stockFactor=remaining===null?.65:Math.min(1,.5+remaining/12),value=Math.min(1.5,gain*.28)*stockFactor*(progress===2?1.8:1);
  best.upgradeOptions.push({id,name:rec.canonicalFullName,uids:ps.map(p=>p.uid),copies:ps.length,missing,remaining,eliteGain:gain,replaces:alternative.replacesName,value,kind:'elite-replacement',status:'conditional-future-option-not-current-combat-power'});
 }
 // Bound families, not copies: a protected pair stays a pair. Leave room for
 // current repairs, native rewards and money items.
 best.upgradeOptions.sort((a,b)=>b.value-a.value);best.upgradeOptions=best.upgradeOptions.slice(0,2);
 best.reserveValue=best.upgradeOptions.reduce((s,x)=>s+x.value,0);best.score+=best.reserveValue;
 const extra=best.upgradeOptions.flatMap(x=>x.uids.map(uid=>({uid,name:x.name,kind:x.kind,rank:x.value,reason:'精锐后可替换'+x.replaces+'；备选不计当前战力'})));
 best.reserveOptions=[...(best.reserveOptions||[]),...extra];best.reserveUids=[...new Set(best.reserveOptions.map(x=>x.uid))];return best;
}
