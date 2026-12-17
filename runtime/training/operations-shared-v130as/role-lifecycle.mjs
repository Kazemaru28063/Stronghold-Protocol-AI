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
 if(options.route==='sargon'&&o.public.round>=10&&all.length>(o.own.deployCap||8)){
  for(const p of field){
   const r=c.chess[p.id];
   if(p.items?.length||r.tier>2||pieceBonds(p,c).includes(ctx.profile.homeId)||ctx.profile.buyKeys.includes(r.canonicalFullName))continue;
   const q={...o,own:{...o.own,board:o.own.board.filter(x=>x.uid!==p.uid),hand:o.own.hand.map(x=>x?.uid===p.uid?null:x),temp:o.own.temp.filter(x=>x?.uid!==p.uid)}};
   const after=ctx.evaluate(q),newNeed=after.unmetNeeds.some(n=>!ctx.best.unmetNeeds.some(x=>x.id===n.id));
   // The replacement exists now; no hypothetical future purchase is used
   // to authorize selling an indispensable frontliner.
   if(!newNeed&&after.currentScore>=ctx.best.currentScore-.6&&after.futureScore>=ctx.best.futureScore-.3){
    release.add(p.uid);audit.push({uid:p.uid,reason:'late-sargon-transition-replaceable-from-owned-bench',currentLoss:ctx.best.currentScore-after.currentScore,futureLoss:ctx.best.futureScore-after.futureScore});
   }
  }
 }
 // Yan acquisition is deliberately broad; that does not make an unused gold
 // permanent. Keep all selected producers, all Swire income bodies, an actual
 // identity and any committed merge. Other unused duplicates can fund the
 // next real purchase; normal-copy pair quality is still priced by economics.
 const surplus=new Set();
 if(options.route==='yan'&&o.own.shop.level>=3){
  const recent=new Set((memory.retainedAcquisitions||[]).filter(x=>x.round===o.public.round).map(x=>x.uid));
  const bridge=new Set(memory.bridge?.heldUids||[]),groups=new Map();
  for(const p of all){const id=c.chess[p.id]?.baseId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(p);}
  for(const group of groups.values()){
   if(group.length<2||c.chess[group[0].id].canonicalFullName==='琳琅诗怀雅')continue;
   const keep=group.filter(p=>selected.has(p.uid));
   if(!keep.length)keep.push([...group].sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||a.uid-b.uid)[0]);
   const kept=new Set(keep.map(p=>p.uid));
   for(const p of group){
    const newSurplusGold=c.chess[p.id].isGolden&&!['夕','小满','溯光星源'].includes(c.chess[p.id].canonicalFullName);
    if(!kept.has(p.uid)&&(!recent.has(p.uid)||newSurplusGold)&&!bridge.has(p.uid)&&!p.items?.length&&p.uid>=0)surplus.add(p.uid);
   }
  }
 }
 for(const p of all){
  const r=c.chess[p.id],bonds=pieceBonds(p,c),home=bonds.includes(ctx.profile.homeId);
  if(options.stageGoals138&&options.route==='siracusa'&&options.tempoK>=.6&&o.own.shop.level>=4&&!selected.has(p.uid)&&['普罗旺斯','德克萨斯'].includes(r.canonicalFullName)){
   const afterCount=memberCounts(o,c,all.filter(q=>q.uid!==p.uid).map(q=>q.uid)).siracusaShip?.count||0;
   if(afterCount>=6){release.add(p.uid);economic.push(p.uid);audit.push({uid:p.uid,reason:'late-low-tier-economy-reserve; six-home-still-feasible-after-sale'});continue;}
  }
  const routeUse=home||ctx.profile.targetNames.includes(r.canonicalFullName)||ctx.profile.buyKeys.includes(r.canonicalFullName)||bonds.some(b=>ctx.profile.side.includes(b));
  if(surplus.has(p.uid)){release.add(p.uid);audit.push({uid:p.uid,reason:'yan-surplus-role-covered; retain field producers and let economics price the duplicate'});continue;}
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
