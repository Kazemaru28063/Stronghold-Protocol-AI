import {assets} from '../operations-cover/identity.mjs';

// First solvent is part of ordinary Kazimierz construction. Only issue contract
// requests here: funding, acquiring the item and executing an equip stay native.
function firstSolventFrame(o,c,frame,route){
 if(route!=='kazimierz'||o.public.round>=(o.public.bossRound||14)||o.public.disabledBonds?.includes('indomShip'))return frame;
 const solvent=id=>c.items[id]?.name==='源石溶剂';
 const all=assets(o),people=all.filter(p=>p.kind==='chess'&&p.ownerUid==null);
 const gravel=p=>c.chess[p.id]?.canonicalFullName==='砾';
 const loose=all.filter(p=>p.kind==='item'&&solvent(p.id));
 const equipped=people.some(p=>p.items?.some(it=>solvent(it.id)));
 const selected=new Set(frame.selectedUids);
 const recipient=people.filter(p=>gravel(p)&&(p.items?.length??0)<2&&!p.items?.some(it=>solvent(it.id)))
  .filter(p=>!frame.equipment?.reservedSlots?.some(r=>r.uid===p.uid&&!r.itemIds.some(solvent)))
  .sort((a,b)=>Number(!!c.chess[b.id].isGolden)-Number(!!c.chess[a.id].isGolden)||
    Number(selected.has(b.uid)||b.zone==='board')-Number(selected.has(a.uid)||a.zone==='board')||a.uid-b.uid)[0];
 const gravelBanned=[...(o.public.bannedChess??[]),...(o.own.diyBanned??[])].some(id=>gravel({id}));
 const earlySearch=frame.nextKeyTier===2&&o.own.shop.level<=2&&(o.public.round>1||people.length>=2);
 const pending=!gravelBanned&&(earlySearch||frame.stageId==='kazimierz:gravel-indom'||frame.purchases?.some(p=>gravel({id:p.chessId})));
 const offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='item'&&solvent(s.id)?[{...s,slot}]:[]);
 const items=frame.items.filter(row=>!solvent(row.id));
 if(!loose.length&&!equipped&&offers.length&&(recipient||!people.some(gravel)&&pending)){
  const offer=offers.sort((a,b)=>a.price-b.price||a.slot-b.slot)[0];
  items.push({id:offer.id,slot:offer.slot,purpose:'sacrifice-cycle',priority:100,retain:!!recipient||frame.items.some(row=>solvent(row.id)&&row.retain),
   reason:recipient?'首瓶源石溶剂交给砾，加快倒地叠层':'本阶段寻找砾，先保留首瓶源石溶剂'});
 }
 if(!loose.length)return {...frame,items};
 const uids=new Set(loose.map(it=>it.uid));
 const equipment={...frame.equipment,
  assignments:frame.equipment.assignments.filter(a=>!solvent(a.itemId)),
  actions:frame.equipment.actions.filter(row=>!(row.action?.t==='g.equip'&&uids.has(row.action.itemUid))),
  replacements:frame.equipment.replacements.filter(a=>!solvent(a.itemId))};
 if(recipient){
  const it=loose[0];
  equipment.assignments.unshift({itemId:it.id,itemUid:it.uid,targetUid:recipient.uid,value:100,reason:'源石溶剂优先给有空位的最高阶砾'});
 }
 return {...frame,items,equipment};
}

const boosts=new Set(['源石溶剂','不屈弹射器']);
export function ownedKazGear(o,c){
 const names=new Set();
 for(const p of assets(o)){
  if(p.kind==='item')names.add(c.items[p.id]?.name);
  for(const it of p.items??[])names.add(c.items[it.id??it]?.name);
 }
 return names;
}
// Experiment on an existing materialized contract. Give a real, affordable item a
// recipient; operations keeps responsibility for funding, ordering and freezing.
function gravelGearDemand(o,c,d){
 if(!d.stageId?.startsWith('kazimierz:')||o.public.phase!=='PREP'||o.public.round>=(o.public.bossRound??14)||o.public.disabledBonds?.includes('indomShip'))return d;
 const all=assets(o),gravel=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='砾');
 if(!gravel.length)return d;
 const slots=o.own.shop.slots,ids=i=>c.items[i]?.name,selected=new Set(d.selectedUids??[]),used=new Map();
 const worn=p=>(p.items??[]).map(i=>ids(i.id)).concat(used.get(p.uid)??[]);
 const order=(a,b)=>Number(!!c.chess[b.id].isGolden)-Number(!!c.chess[a.id].isGolden)||
   Number(selected.has(b.uid)||b.zone==='board')-Number(selected.has(a.uid)||a.zone==='board')||a.uid-b.uid;
 const reserved=d.equipment?.reservedSlots??[];
 const recipient=(name,id)=>gravel.filter(p=>worn(p).length<2&&!worn(p).includes(name)&&
  !reserved.some(r=>r.uid===p.uid&&!r.itemIds?.includes(id))).sort(order)[0];
 const loose=all.filter(it=>it.kind==='item'&&boosts.has(ids(it.id))&&it.ownerUid==null);
 const fresh=[],assign=[];
 for(const it of loose){
   const name=ids(it.id),p=recipient(name,it.id);if(!p)continue;
   used.set(p.uid,[...(used.get(p.uid)??[]),name]);assign.push({itemUid:it.uid,itemId:it.id,targetUid:p.uid,value:100,reason:'给能结算倒地收益的砾装备'});
 }
 const owned=ownedKazGear(o,c);
 const requests=d.purchases??[];
 const requested=new Set(),visibleGravel=slots.some((s,i)=>s&&!s.sold&&c.chess[s.id]?.canonicalFullName==='砾'&&requests.some(r=>r.slot===i||r.chessId===s.id));
 for(const [slot,s] of slots.entries()){
   const name=ids(s?.id);if(!s||s.sold||s.kind!=='item'||!boosts.has(name)||requested.has(name)||owned.has(name)||!recipient(name,s.id))continue;
   // Do not displace a visible producer or force funding/sales to obtain gear.
   if(s.price>o.own.funds||visibleGravel)continue;
   const p=recipient(name,s.id);
   used.set(p.uid,[...(used.get(p.uid)??[]),name]);
   const earlier=(d.items??[]).find(r=>r.id===s.id);
   fresh.push({id:s.id,slot,recipient:p.uid,purpose:'sacrifice-cycle',priority:earlier?.priority??85,retain:earlier?.retain??false,reason:'现有砾能直接使用的启动装备'});requested.add(name);
 }
 if(!fresh.length&&!assign.length)return d;
 const handled=new Set(assign.map(v=>v.itemUid));
 const eq={...d.equipment,replacements:(d.equipment?.replacements??[]).filter(r=>!handled.has(r.itemUid)),assignments:[...assign,...(d.equipment?.assignments??[]).filter(a=>!handled.has(a.itemUid))],
  actions:(d.equipment?.actions??[]).filter(a=>!handled.has(a.action?.itemUid))};
 return {...d,items:[...(d.items??[]).filter(v=>!requested.has(ids(v.id))),...fresh],equipment:eq};
}

export function gravelSolventFrame(o,c,frame,route,{extraGear=true}={}){
 const starter=firstSolventFrame(o,c,frame,route);
 if(route!=='kazimierz')return starter;
 const next=extraGear?gravelGearDemand(o,c,starter):starter;
 const owned=ownedKazGear(o,c);
 const items=next.items.filter(r=>Number(process.env.SP_REV560)>=2&&r.purpose==='side-conversion'||!boosts.has(c.items[r.id]?.name)||!owned.has(c.items[r.id].name));
 return items.length===next.items.length?next:{...next,items};
}
