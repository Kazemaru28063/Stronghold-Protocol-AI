import {assets} from '../operations-cover/identity.mjs';
import {conversionSlotReserved} from '../operations-alliance/capacity-v71.mjs';
const advanced=n=>/拟态物质|博士投影/.test(n||'');
export function advancedEquipment(o,c,ctx,options,compiled){
 if(!['yan','sargon','siracusa'].includes(options.route))return;
 // A phone into a transit shop cannot find the actual directed-refresh key.
 // Defer buying it; already-owned phones retain their separate safe-use rules.
 if(['yan','sargon'].includes(options.route)&&o.own.shop.level<3&&ctx.profile.targetTier>=3){
  const ids=Object.values(c.items).filter(x=>/简易通讯机|寻呼模块/.test(x.name)).map(x=>x.id);
  ctx.demand.equipmentPolicy={...ctx.demand.equipmentPolicy,blockedPurchaseIds:[...new Set([...(ctx.demand.equipmentPolicy?.blockedPurchaseIds||[]),...ids])]};
  ctx.demand.items=ctx.demand.items.filter(x=>!ids.includes(x.id));
 }
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item');
 const offered=o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='item');
 const itemIds=new Set([...loose,...offered].filter(it=>advanced(c.items[it.id]?.name)).map(it=>it.id));
 compiled.assignments=compiled.assignments.filter(x=>!itemIds.has(x.itemId));
 compiled.actions=compiled.actions.filter(x=>!advanced(c.items[loose.find(it=>it.uid===x.action.itemUid)?.id]?.name));
 compiled.surplus=compiled.surplus.filter(x=>!advanced(c.items[o.own.shop.slots[x.action.slot]?.id]?.name));
 ctx.demand.items=ctx.demand.items.filter(x=>!itemIds.has(x.id));
 const growth=new Set(ctx.profile.repeatNames),keys=new Set(ctx.profile.buyKeys),round=o.public.round,k=options.tempoK;
 const candidate=(it)=>people.filter(p=>{
  const r=c.chess[p.id];return r&&!r.isGolden&&r.tier>=5&&keys.has(r.canonicalFullName)&&p.items.length<2&&
   !p.items.some(x=>advanced(c.items[x.id]?.name))&&!conversionSlotReserved(o,c,p,it,options)&&
   !p.items.some(x=>c.items[x.id]?.canGiveBond||c.items[x.id]?.giveBondId);
 }).map(p=>{
  const r=c.chess[p.id],copies=people.filter(x=>c.chess[x.id].baseId===r.baseId&&!c.chess[x.id].isGolden).length;
  const producer=growth.has(r.canonicalFullName),role=ctx.best.roles.find(x=>x.uid===p.uid),combat=(role?.ground||0)+(role?.air||0)+(role?.regen||0);
  return {p,copies,value:r.tier+combat*(1.4-k)+(producer?Math.max(0,14-round)*k:0),producer};
 }).sort((a,b)=>b.value-a.value||a.p.uid-b.p.uid);
 const coreCosts=ctx.demand.cards.filter(x=>x.purpose==='key'&&x.urgency!=='after-search').reduce((n,x)=>n+(o.own.shop.slots.find(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===x.id)?.price||0),0);
 // An unaffordable shop projection is not a substitute for an owned mimic.
 // Delayed projection also needs an upcoming preparation settlement.
 const projectionExists=[...loose,...offered].some(it=>/博士投影/.test(c.items[it.id]?.name)&&candidate(it).length&&
   (c.items[it.id].isGolden||round<(o.public.bossRound||14))&&
   (loose.includes(it)||(ctx.profile.phase!=='seek-key'&&it.price+coreCosts<=o.own.funds)));
 for(const id of itemIds){
  const held=loose.find(it=>it.id===id),offer=offered.find(s=>s.id===id),it=held||{id,uid:-1,items:[]};
  const mimic=/拟态物质/.test(c.items[id].name),rows=candidate(it);
  // An existing projection preserves the second instance while upgrading one.
  // Do not use mimic as a random phone, or upgrade a pending projection twice.
  const row=rows.find(x=>!mimic||x.copies>=2&&!projectionExists&&x.producer);
  compiled.reserveValues[id]=100;
  if(!row)continue;
  const reason=mimic?'稀有叠层key已有两只：拟态合金并领取奖励，禁止当电话使用':'高本有效key升级：博士投影保留另一只普通干员，避开转职槽';
  compiled.assignments.push({itemId:id,itemUid:held?.uid??null,targetUid:row.p.uid,value:80+row.value,reason,advanced:{kind:mimic?'exact-third':'promotion',copies:row.copies,producer:row.producer,delayed:!mimic&&!c.items[id].isGolden}});
  if(held)compiled.reservedSlots.push({uid:row.p.uid,itemIds:[id]});
  if(offer&&o.own.funds>=offer.price+coreCosts&&ctx.profile.phase!=='seek-key'&&(mimic||round<(o.public.bossRound||14)||c.items[id].isGolden))
   ctx.demand.items.push({id,purpose:'rare-key-upgrade',priority:55,retain:false,recipient:row.p.uid,reason});
 }
 if(options.route==='sargon')for(const it of [...loose,...offered])if(/黄沙罗盘|萨尔贡浓茶/.test(c.items[it.id]?.name)){
  const p=people.find(p=>c.chess[p.id]?.canonicalFullName==='至简'&&p.items.length<2&&!conversionSlotReserved(o,c,p,it,options));
  if(p)compiled.assignments.push({itemId:it.id,itemUid:loose.includes(it)?it.uid:null,targetUid:p.uid,value:70,reason:'罗盘／浓茶优先至简，支持萨尔贡技能启动与异客回转'});
 }
 compiled.assignments.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid);
}

