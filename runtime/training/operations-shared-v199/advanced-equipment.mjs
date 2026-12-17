import {redeemableCoins} from '../operations-common/bench-coins.mjs';
import {terminalNames as configuredTerminals,productionNames,canCarryPackage} from './inventory-baseline.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {conversionSlotReserved} from '../operations-alliance/capacity-v71.mjs';
const isProjection=n=>/博士投影/.test(n||'');
export function projectionInStock(o,c){
 return assets(o).some(p=>isProjection(c.items[p.id]?.name)||
  (p.kind==='chess'&&p.items?.some(it=>isProjection(c.items[it.id]?.name))));
}
const advanced=n=>/拟态物质|博士投影/.test(n||'');
export function advancedEquipment(o,c,ctx,options,compiled){
 if(!options.inventoryBaseline&&!['yan','sargon','siracusa'].includes(options.route))return;
 // A phone into a transit shop cannot find the actual directed-refresh key.
 // Defer buying it; already-owned phones retain their separate safe-use rules.
 if(!options.inventoryBaseline&&['yan','sargon'].includes(options.route)&&o.own.shop.level<3&&ctx.profile.targetTier>=3){
  const ids=Object.values(c.items).filter(x=>/简易通讯机|寻呼模块/.test(x.name)).map(x=>x.id);
  ctx.demand.equipmentPolicy={...ctx.demand.equipmentPolicy,blockedPurchaseIds:[...new Set([...(ctx.demand.equipmentPolicy?.blockedPurchaseIds||[]),...ids])]};
  ctx.demand.items=ctx.demand.items.filter(x=>!ids.includes(x.id));
 }
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item');
 const offered=o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='item');
 const itemIds=new Set([...loose,...offered].filter(it=>advanced(c.items[it.id]?.name)).map(it=>it.id));
 compiled.assignments=compiled.assignments.filter(x=>!itemIds.has(x.itemId));
 compiled.actions=compiled.actions.filter(x=>!advanced(c.items[loose.find(it=>it.uid===x.action.itemUid)?.id]?.name));
 compiled.replacements=compiled.replacements.filter(x=>!itemIds.has(x.itemId));
 compiled.surplus=compiled.surplus.filter(x=>!advanced(c.items[o.own.shop.slots[x.action.slot]?.id]?.name));
 ctx.demand.items=ctx.demand.items.filter(x=>!itemIds.has(x.id));
 const growth=new Set(ctx.profile.repeatNames),keys=new Set(ctx.profile.buyKeys),round=o.public.round,k=options.tempoK;
 const terminalNames=configuredTerminals(options.branch,c.chess);
 const goldTerminal=people.some(p=>p.ownerUid==null&&c.chess[p.id]?.isGolden&&terminalNames.includes(c.chess[p.id].canonicalFullName));
 const savedProjection=projectionInStock(o,c);
 const hasMimic=loose.some(x=>/拟态物质/.test(c.items[x.id]?.name));
 const producers=new Set([...growth,...productionNames(options.branch)]);
 const targetRank=n=>options.branch==='duyaoye'?['溯光星源','夕','烛煌','录武官'].indexOf(n):-1;
 const quality=row=>row.terminal?100-terminalNames.indexOf(row.name):targetRank(row.name)>=0?50-targetRank(row.name):row.producer?20:0;
 let mimicRequested=false;
 let projectionRequested=false;
 const finalRound=o.public.hiddenRound??o.public.lastRound??15;
 const timely=id=>c.items[id].isGolden||round<finalRound;
 const allowMimic=options.inventoryBaseline&&o.own.shop.level>=5&&
  !ctx.demand.search?.forbiddenMergeShopTiers?.includes(o.own.shop.level);
 const candidate=(it)=>people.filter(p=>{
  const r=c.chess[p.id];
  if(r?.canonicalFullName==='缪尔赛思'&&ctx.inventoryPriority?.side?.capped)return false;
  return r&&p.ownerUid==null&&p.zone!=='temp'&&!r.isGolden&&r.tier>=5&&(keys.has(r.canonicalFullName)||producers.has(r.canonicalFullName)||terminalNames.includes(r.canonicalFullName)||
    allowMimic&&/拟态物质/.test(c.items[it.id]?.name)&&r.bonds.includes(ctx.profile.homeId))&&p.items.length<2&&
   !p.items.some(x=>advanced(c.items[x.id]?.name))&&!conversionSlotReserved(o,c,p,it,options)&&
   (!p.items.some(x=>c.items[x.id]?.canGiveBond||c.items[x.id]?.giveBondId)||
     // A loose half-conversion is not a committed second slot. A delayed
     // projection is consumed on upgrade; do not skip the carry for a filler.
     Number(process.env.SP_REV560)>=22&&options.branch==='duyaoye'&&options.inventoryBaseline&&
     isProjection(c.items[it.id]?.name)&&terminalNames.includes(r.canonicalFullName)&&
     !ctx.inventoryPriority?.side?.endPlan?.plan&&
     !assets(o).some(x=>x.kind==='item'&&p.items.some(y=>{
      const a=c.items[x.id],b=c.items[y.id];
      const bond=a.canGiveBond?b.giveBondId:b.canGiveBond?a.giveBondId:null;
      return ['kjeragShip','victoriaShip','arcaneShip'].includes(bond)&&!r.bonds.includes(bond);
     })));
 }).map(p=>{
  const r=c.chess[p.id],copies=people.filter(x=>c.chess[x.id].baseId===r.baseId&&!c.chess[x.id].isGolden).length;
  const producer=producers.has(r.canonicalFullName),role=ctx.best.roles.find(x=>x.uid===p.uid),combat=(role?.ground||0)+(role?.air||0)+(role?.regen||0);
  return {p,copies,name:r.canonicalFullName,terminal:terminalNames.includes(r.canonicalFullName),value:r.tier+combat*(1.4-k)+(producer?Math.max(0,14-round)*k:0),producer};
 }).sort((a,b)=>quality(b)-quality(a)||(
   Number(process.env.SP_REV560)>=27&&a.name===b.name&&isProjection(c.items[it.id]?.name)?
    a.p.items.length-b.p.items.length:0)||b.value-a.value||a.p.uid-b.p.uid);
 const coreCosts=ctx.demand.cards.filter(x=>x.purpose==='key'&&x.urgency!=='after-search').reduce((n,x)=>n+(o.own.shop.slots.find(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===x.id)?.price||0),0);
 // A returned package is re-bound on the next inventory observation, before
 // another sale. The actual loadout (including DIY and conversions) matters.
 if(options.inventoryBaseline){
  const pack=x=>c.items[x?.id]?.name==='商业包装方案';
  const held=loose.find(pack),s=offered.find(pack),item=held||s;
  if(item){
   ctx.demand.items=ctx.demand.items.filter(x=>!pack(x));
   for(const k of ['assignments','replacements'])compiled[k]=compiled[k].filter(x=>!pack({id:x.itemId}));
   compiled.actions=compiled.actions.filter(x=>!held||x.action.itemUid!==held.uid);
   compiled.surplus=compiled.surplus.filter(x=>!pack(o.own.shop.slots[x.action.slot]));
   const rank=p=>{
    const r=c.chess[p.id],n=r.canonicalFullName;
    return 8*Number(terminalNames.includes(n))+4*Number(producers.has(n))+2*Number(ctx.best.selectedUids?.includes(p.uid))+Number(r.isGolden);
   };
   const target=people.filter(p=>{
    return canCarryPackage(p,c,ctx.profile.homeId)&&!compiled.reservedSlots.some(x=>x.uid===p.uid)&&
     !conversionSlotReserved(o,c,p,item,options);
   }).sort((a,b)=>rank(b)-rank(a)||a.uid-b.uid)[0];
   if(target&&!people.some(p=>p.items.some(pack))){
    const reason='商业包装方案交给长期保留的纯本家，先装备再兑现出售';
    if(held)compiled.assignments.push({itemId:item.id,itemUid:held.uid,targetUid:target.uid,value:90,reason,packaging:true});
    else if(['duyaoye','chiave'].includes(options.branch)&&round<(o.public.bossRound??14)&&o.own.shop.level>=5&&
       (round+1<(o.public.bossRound??14)||o.own.funds>=s.price+coreCosts))
     ctx.demand.items.push({id:s.id,slot:o.own.shop.slots.indexOf(s),purpose:'rare-key-upgrade',priority:38,recipient:target.uid,reason,packaging:true});
   }
  }
 }
 // The two promotion tools have independent stock limits. Never order a
 // second projection while one is pending on any operator, including bench.
 const due=people.filter(p=>p.items.some(x=>isProjection(c.items[x.id]?.name)));
 const terminalPending=due.some(p=>terminalNames.includes(c.chess[p.id]?.canonicalFullName));
 const hasGoldKey=goldTerminal||terminalPending;
 const awaitingProducer=people.some(p=>p.ownerUid==null&&!c.chess[p.id]?.isGolden&&
  c.chess[p.id]?.tier>=5&&producers.has(c.chess[p.id].canonicalFullName));
 for(const id of itemIds){
  const held=loose.find(it=>it.id===id),offer=offered.find(s=>s.id===id),it=held||{id,uid:-1,items:[]};
  const mimic=/拟态物质/.test(c.items[id].name);
  if(!mimic&&!held&&savedProjection)continue;
  const rows=candidate(it);
  // An existing projection preserves the second instance while upgrading one.
  // Do not use mimic as a random phone, or upgrade a pending projection twice.
  const reserveProjection=options.inventoryBaseline&&!mimic;
  // Bank the first one while the carry is missing early. Once the carry
  // is gold or the last useful prep is near, spend it on a producer instead.
  const upgrade=rows.find(x=>x.terminal)||((hasGoldKey||round>=(o.public.bossRound??14)-2||
   rows.some(x=>x.name==='溯光星源'))?rows.find(x=>x.producer):null);
  const canCombine=x=>x.copies===2&&!due.some(p=>p.id===x.p.id)&&
    !['塞雷娅','缪尔赛思'].includes(x.name)&&(x.terminal||x.producer||allowMimic);
  let row=mimic?rows.find(canCombine):reserveProjection?upgrade:rows[0];
  if(mimic&&!held&&(hasMimic||mimicRequested))continue;
  if(mimic&&!held&&offer)mimicRequested=true;
  // A held mimic costs no further cash. Its guaranteed third copy also works on
  // a lower-tier pair. Do not buy one for this, or consume two active producers.
  const capacityOnly=round<(o.public.bossRound??14);
  if(!row&&held&&mimic&&allowMimic&&(!capacityOnly||o.own.hand.every(Boolean))){
   const pairs=new Map();
   for(const p of people){
    const r=c.chess[p.id];
    if(!r||r.isGolden||p.ownerUid!=null||p.zone==='temp'||due.some(v=>v.id===p.id))continue;
    if(!pairs.has(r.baseId))pairs.set(r.baseId,[]);
    pairs.get(r.baseId).push(p);
   }
   const fallback=[];
   for(const ps of pairs.values()){
    if(ps.length!==2||ps.some(p=>p.items.length||conversionSlotReserved(o,c,p,it,options)))continue;
    const r=c.chess[ps[0].id],n=r.canonicalFullName;
    if(n==='塞雷娅'||n==='铃兰'||n==='缪尔赛思'||ps.every(p=>o.own.board.some(u=>u?.uid===p.uid)))continue;
    if(!r.bonds.includes(ctx.profile.homeId)&&!keys.has(n)&&!growth.has(n))continue;
    if(capacityOnly&&(r.tier<3||people.some(p=>c.chess[p.id].isGolden&&c.chess[p.id].baseId===r.baseId)||
       o.own.shop.slots.some(s=>s&&!s.sold&&c.chess[s.id]?.baseId===r.baseId)))continue;
    fallback.push({p:ps[0],copies:2,producer:growth.has(n),value:r.tier,pair:ps.map(p=>p.uid)});
   }
   const best=fallback.sort((a,b)=>Number(b.producer)-Number(a.producer)||b.value-a.value||a.p.uid-b.p.uid)[0];
   // Before bosses, a spare mimic is NOT a standing low-tier upgrade order.
   // Quote an exact pair only for the capacity service if a real request is stuck.
   if(!capacityOnly)row=best;
   else if(best)compiled.capacityMerge={itemUid:held.uid,itemId:id,pair:best.pair,card:best.p.id};
  }
  const reserveEarly=allowMimic&&mimic&&offer&&!held&&round<finalRound&&!hasMimic;
  const coins=reserveEarly?redeemableCoins(o,c):[];
  if(reserveEarly&&!row&&o.own.funds+coins.reduce((sum,x)=>sum+x.value,0)>=offer.price+coreCosts){
   ctx.demand.items.push({id,slot:o.own.shop.slots.indexOf(offer),purpose:'rare-key-upgrade',priority:55,
    funding:'commitment',retain:false,purchaseForLater:true,reason:'可见核心优先，预留一份拟态给难金的终端或生产者'});
  }
  if(reserveProjection){
   compiled.reserveValues[id]=100;
   if(!timely(id)||(hasGoldKey&&!row&&!awaitingProducer))continue;
   if(offer&&!held&&!projectionRequested){
    ctx.demand.items.push({id,slot:o.own.shop.slots.indexOf(offer),purpose:'terminal-promotion',
     priority:75,purchaseForLater:true,retain:false,funding:'commitment',reason:'仅保留一份投影，优先高本主C，其次关键生产者'});
    projectionRequested=true;
   }
   if(!held&&!offer)continue;
   // An actual pair and a held mimic can promote immediately, saving the
   // projection for another key. No credit for unpurchased items.
   if(hasMimic&&row&&canCombine(row))row=rows.find(x=>x.p.id!==row.p.id&&(x.terminal||x.producer));
  }
  compiled.reserveValues[id]=100;
  if(!row||!mimic&&!timely(id))continue;
  // Two active Suzurans on a single golden Honeysuckle outperform one.
  // Buy the option now, keep it loose until the second partner or boss.
  const saveTwin=mimic&&allowMimic&&options.branch==='chiave'&&c.chess[row.p.id].canonicalFullName==='铃兰'&&
    round<(o.public.bossRound??14)&&people.filter(p=>c.chess[p.id]?.canonicalFullName==='忍冬'&&c.chess[p.id].isGolden).length===1;
  const reason=mimic?'稀有叠层key已有两只：拟态合金并领取奖励，禁止当电话使用':'博士投影优先高本终端，其次关键生产者，避开已确定的转职组合';
  if(!saveTwin)compiled.assignments.push({itemId:id,itemUid:held?.uid??null,targetUid:row.p.uid,value:80+row.value,reason,advanced:{kind:mimic?'exact-third':'promotion',copies:row.copies,producer:row.producer,delayed:!mimic&&!c.items[id].isGolden}});
  if(held&&!saveTwin)compiled.reservedSlots.push({uid:row.p.uid,itemIds:[id]});
  if(!held&&!reserveProjection&&offer&&(allowMimic&&mimic&&!coreCosts||o.own.funds+coins.reduce((n,x)=>n+x.value,0)>=offer.price+coreCosts)&&(ctx.profile.phase!=='seek-key'||row.terminal||mimic&&allowMimic)&&(mimic||timely(id)))
   ctx.demand.items.push({id,...(allowMimic&&mimic?{slot:o.own.shop.slots.indexOf(offer),funding:'commitment'}:{}),purpose:'rare-key-upgrade',priority:70,exactThird:allowMimic&&mimic,retain:saveTwin,purchaseForLater:saveTwin,recipient:saveTwin?undefined:row.p.uid,reason:saveTwin?'保留双铃兰朝金忍冬，先存拟态物质':reason});
 }
 if(options.route==='sargon')for(const it of [...loose,...offered])if(/黄沙罗盘|萨尔贡浓茶/.test(c.items[it.id]?.name)){
  const p=people.find(p=>c.chess[p.id]?.canonicalFullName==='至简'&&p.items.length<2&&!conversionSlotReserved(o,c,p,it,options));
  if(p)compiled.assignments.push({itemId:it.id,itemUid:loose.includes(it)?it.uid:null,targetUid:p.uid,value:70,reason:'罗盘／浓茶优先至简，支持萨尔贡技能启动与异客回转'});
 }
 compiled.assignments.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid);
}

