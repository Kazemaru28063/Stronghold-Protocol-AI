import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from '../operations-alliance/membership.mjs';
import {counterFieldScore} from '../operations-alliance/counter-plan-v81x.mjs';

// A temporary deployment is not strategic adoption. Only route membership,
// a named current need, or a concrete counter need can promote a bank body.
export function refineRoleLifecycle(o,c,ctx,options,memory){
 const d=ctx.demand,all=assets(o).filter(p=>p.kind==='chess'),selected=new Set(ctx.best.selectedUids);
 const bank=new Set((memory.bankHoldings||[]).map(x=>x.uid));
 const release=new Set(),economic=[],audit=[];
 for(const x of memory.productionReturns||[])if(x.round===o.public.round&&all.some(p=>p.uid===x.uid&&!p.items?.length)){
  release.add(x.uid);economic.push(x.uid);audit.push({uid:x.uid,reason:'complete previously authorized finite-budget layer transaction'});
 }
 const field=all.filter(p=>selected.has(p.uid)),fc=counterFieldScore(o,c,field,options);
 // Holding income and fielding a body are separate. At late rounds, excess
 // income copies may fund a concrete upgrade/key; all loss is still evaluated
 // by the strategy's remove-and-reselect head. No automatic sale is requested.
 const surplus=new Set(),capacitySafe=p=>!p.items?.length||o.own.hand.filter(x=>!x).length+Number(o.own.hand.some(x=>x?.uid===p.uid))>=p.items.length;
 if(options.route==='yan'&&o.own.shop.level>=3){
  const recent=new Set((memory.retainedAcquisitions||[]).filter(x=>x.round===o.public.round).map(x=>x.uid));
  const bridge=new Set(memory.bridge?.heldUids||[]),groups=new Map(),home=ctx.profile.homeId;
  const producers=new Set(['夕','小满','溯光星源','余','望','赤刃明霄陈','录武官']);
  for(const p of all){const id=c.chess[p.id]?.baseId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(p);}
  for(const group of groups.values()){
   const name=c.chess[group[0].id].canonicalFullName;
   const keep=group.filter(p=>selected.has(p.uid));
   // One ordinary identity is a legal substitute for surplus golden filler.
   // Producers retain their selected instances; economist compares normal pairs.
   if(!producers.has(name)&&group.length>1){
    const ordinary=group.find(p=>!c.chess[p.id].isGolden&&!p.items?.length);
    if(ordinary){keep.length=0;keep.push(ordinary);}
   }
   if(!keep.length)keep.push([...group].sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||a.uid-b.uid)[0]);
   const kept=new Set(keep.map(p=>p.uid));
   for(const p of group){
    const lateIncome=name==='琳琅诗怀雅'&&o.public.round>=11;
    if(name==='琳琅诗怀雅'&&!lateIncome)continue;
    const newSurplusGold=c.chess[p.id].isGolden&&!producers.has(name);
    if(!kept.has(p.uid)&&(!recent.has(p.uid)||newSurplusGold)&&!bridge.has(p.uid)&&capacitySafe(p)&&p.uid>=0)surplus.add(p.uid);
   }
  }
  if(o.public.round>=12)for(const p of all){
   if(c.chess[p.id].canonicalFullName!=='琳琅诗怀雅'||selected.has(p.uid)||recent.has(p.uid)||bridge.has(p.uid)||!capacitySafe(p))continue;
   const remainder=all.filter(q=>q.uid!==p.uid),counts=memberCounts(o,c,remainder.map(q=>q.uid));
   if((counts[home]?.count||0)>=6)surplus.add(p.uid);
  }
  // Returning worn transfer gear is legal native behaviour. A bench carrier
  // without a remaining unique identity/duty can release it for later reassignment.
  const protectedIds=new Set(d.economy.protectedStructureUids||[]);
  for(const p of all){
   if(!p.items?.length||selected.has(p.uid)||recent.has(p.uid)||bridge.has(p.uid)||!capacitySafe(p))continue;
   if(protectedIds.has(p.uid)&&c.chess[p.id].bonds.includes(home))continue;
   const name=c.chess[p.id].canonicalFullName;
   if(producers.has(name)||ctx.profile.targetNames.includes(name))continue;
   const uniqueHome=pieceBonds(p,c).includes(home)&&!all.some(q=>q.uid!==p.uid&&c.chess[q.id].baseId===c.chess[p.id].baseId);
   const afterCount=memberCounts(o,c,all.filter(q=>q.uid!==p.uid).map(q=>q.uid))[home]?.count||0;
   if(!uniqueHome||afterCount>=6)surplus.add(p.uid);
  }
 }

 for(const p of all){
  const r=c.chess[p.id],bonds=pieceBonds(p,c),home=bonds.includes(ctx.profile.homeId);
  const routeUse=home||ctx.profile.targetNames.includes(r.canonicalFullName)||ctx.profile.buyKeys.includes(r.canonicalFullName)||bonds.some(b=>ctx.profile.side.includes(b));
  if(surplus.has(p.uid)){release.add(p.uid);audit.push({uid:p.uid,reason:'yan-covered-substitute-or-retired-carrier; evaluate removal loss, retain actual production and return equipment'});continue;}
  if(bank.has(p.uid)&&!routeUse&&!p.items?.length){
   release.add(p.uid);economic.push(p.uid);audit.push({uid:p.uid,reason:'economic-body-may-fill-empty-field-without-adoption'});continue;
  }
  if(options.route!=='kazimierz'||r.canonicalFullName!=='伊内丝'||o.public.round<10||p.items?.length)continue;
  const otherRaid=all.filter(q=>q.uid!==p.uid&&pieceBonds(q,c).includes('raidShip'));
  if(new Set(otherRaid.map(q=>c.chess[q.id].canonicalFullName)).size<2)continue;
  const after=counterFieldScore(o,c,field.filter(q=>q.uid!==p.uid),options);
  if(fc.value-after.value>=1||after.unmet.some(n=>!fc.unmet.some(m=>m.id===n.id)))continue;
  release.add(p.uid);audit.push({uid:p.uid,reason:'late-raid-alternative-present-no-unique-counter-duty'});
 }
 d.economy.protectedStructureUids=(d.economy.protectedStructureUids||[]).filter(uid=>!release.has(uid));
 d.economy.disposableUids=[...new Set([...(d.economy.disposableUids||[]),...release])];
 d.economy.economicBodyUids=economic;d.explanation.roleLifecycle=audit;
}
