import {assets} from '../operations-cover/identity.mjs';
import {remaining} from './opportunities.mjs';
import {normalGroups,chessFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {KAZ_HELPERS,kazProductionContext} from '../operations-alliance/kaz-production-v82i.mjs';

// Ordered route milestones and resource protection. No hidden offers or battle
// outcomes are consulted. The same requirements govern sales and purchases.
const buildingStage=p=>p.stage==='terminal';
export function refineKazDemand(o,c,d,best,profile,options,memory,project){
 if(options.route!=='kazimierz')return d;
 const k=options.tempoK,high=k>=.5||options.kazMode==='indom',level=o.own.shop.level,round=o.public.round;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),name=p=>c.chess[p.id].canonicalFullName;
 const held=n=>all.filter(p=>name(p)===n),selected=new Set(best.selectedUids),groups=normalGroups(o,c);
 const offers=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?[{...s,slot,r:c.chess[s.id]}]:[]);
 const boot=level===1,hasGravel=held('砾').length>0,hasBlem=held('瑕光').length>0,hasMlynar=held('玛恩纳').length>0;
 const names=b=>new Set(all.filter(p=>pieceBonds(p,c).includes(b)).map(name));
 const indom=names('indomShip').size>=2,raid=names('raidShip').size>=2;
 const primary=new Set(d.search.targetIds),homeNames=names('kazimierzShip');
 const deadline=k<.5?7:k<1?10:12;
 const lowCover=k>0&&k<.5&&!high,ordinaryPairs=[...groups].filter(([,ps])=>ps.length>=2).length;
 const homeWithoutBlem=new Set(all.filter(p=>name(p)!=='瑕光'&&pieceBonds(p,c).includes('kazimierzShip')).map(name)).size;
 const raidWithoutBlem=new Set(all.filter(p=>name(p)!=='瑕光'&&pieceBonds(p,c).includes('raidShip')).map(name)).size;
 const field=all.filter(p=>selected.has(p.uid));
 const lowField=field.filter(p=>c.chess[p.id].tier<=2);
 const goldFraction=lowField.length?lowField.filter(p=>c.chess[p.id].isGolden).length/lowField.length:0;
 // Soft readiness: the same incomplete field becomes more worth leaving as
 // rounds pass or K rises. No identity-count/pair-count veto remains.
 const accessProgress=goldFraction+Math.max(0,round-5)*.16+(hasBlem?.15:0)+(held('斯卡蒂').length?.1:0);
 const accessThreshold=1.15-.8*k;
 const missingTier3=!hasBlem;
 const usefulPairs=[...groups].filter(([id,ps])=>ps.length>=2&&remaining(o,id)!==0&&ps.some(p=>selected.has(p.uid)||pieceBonds(p,c).some(b=>['kazimierzShip','raidShip','deputShip','steadShip'].includes(b))));
 // A pair is an actual opportunity, not an indefinite promise of a future shop.
 const starterSearch=profile.stage==='gravel-indom'&&level<=2;
 const tier2ExitDue=!starterSearch&&lowCover&&level===2&&missingTier3&&round>=7&&(usefulPairs.length<2||round>=8);
 const coverGate=accessProgress>=accessThreshold||tier2ExitDue;

 // Access targets are not the set of every card worth buying. A completed
 // Mlynar milestone must never make another tier-5 lottery mandatory.
 d.search.rewardTargetIds=[...primary];
 d.search.allowUpgrade=level<profile.targetTier&&level<profile.maxLevel&&
   (high&&(round>=2||all.length>=2)||all.length>=3||round>=3&&all.length>=2);
 // Before the first Mlynar, preserve the efficient 3->4->5 merge channel.
 // Removing the old permanent tier-4 veto must not erase this useful phase.
 const accumulationDeadline=high?(k>=1?8:7):6;
 const realBridgePairs=d.search.bridgeIds.filter(id=>(groups.get(id)||[]).length>=2&&remaining(o,id)!==0);
 // A deadline relaxes portfolio size, never changes the acquisition channel.
 // In both branches, the terminal is a merge-access goal, not permission
 // to climb directly after the starter. Three accumulates; four merges into five.
 // A visible frozen triple is handled independently by the shared operator.
 if(!hasMlynar&&level>=3&&level<=4){
  d.search.allowUpgrade=false;
  d.search.accessChannel={kind:'visible-upgrade-merge',key:'玛恩纳',shopTier:4,rewardTier:5,deadline:accumulationDeadline,realPairs:realBridgePairs.length};
 }
 if(high)d.search.forbiddenMergeShopTiers=[3];
 d.search.accessFirst=(boot&&round>=2||level===2&&(high?hasGravel&&indom:true))&&d.search.allowUpgrade;
 // Stay at two to build actual cover and merge into Blemishine/Skadi.
 // Access is based on current identities and pairs, not merely owning bodies.
 if(lowCover&&level===2&&!starterSearch){
   d.search.allowUpgrade=round>=3&&coverGate;
   d.search.accessFirst=false; // the current useful triple is still checked first
   d.search.priorityAccess=tier2ExitDue?{reason:usefulPairs.length<2?'核心未齐且有效对子不足两组：退出二本，直接找三本核心':'第8轮核心仍未齐：先兑现当前可见有用碰，停止二本盲刷等待' ,allowVisibleTriple:true}:null;
   const keys=Object.values(c.chess).filter(r=>!r.isGolden&&['瑕光','斯卡蒂'].includes(r.canonicalFullName));
   d.search.rewardTargetIds=keys.map(r=>r.baseId);
   // Staying at two is an actionable strengthening phase: the actual field's
   // ordinary members can merge into the missing tier-three keys too.
   // Previously only home pairs were registered, causing idle 8-9 gold.
   const fieldMergeIds=[...new Set(lowField.filter(p=>!c.chess[p.id].isGolden&&!all.some(q=>c.chess[q.id].baseId===c.chess[p.id].baseId&&c.chess[q.id].isGolden)).map(p=>c.chess[p.id].baseId))];
   d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...fieldMergeIds])];
   d.search.fallbackTargetIds=[...new Set([...d.search.fallbackTargetIds,...fieldMergeIds])];
   d.search.fieldStrengtheningIds=fieldMergeIds;
 }
 d.search.allowPaidRefresh=!(boot&&high)&&!tier2ExitDue;
 d.search.preferUpgradeOverReserve=hasMlynar&&level<5;
 if(hasMlynar){
  const six=Object.values(c.chess).filter(r=>!r.isGolden&&['耀骑士临光','缪尔赛思','锏'].includes(r.canonicalFullName)&&!held(r.canonicalFullName).length&&remaining(o,r.baseId)!==0);
  d.search.rewardTargetIds=six.map(r=>r.baseId);
 }
 d.search.purchaseReserve=0;
 d.cards=d.cards.filter(r=>{
  const rec=c.chess[r.id],n=rec.canonicalFullName;
  // Concrete current-wave counters are not anonymous transition spending.
  // They must survive all starter-stage filters, including before Gravel.
  if(r.purpose==='counter'&&r.counter?.current&&r.counter.due)return true;
  // The death engine needs the home covenant to be active. Reserve the
  // missing Blemishine slot, but do not reject the other distinct home member
  // required to turn Gravel deaths into Kazimierz stacks.
  if(high&&hasGravel&&rec.bonds.includes('kazimierzShip')&&!homeNames.has(n)&&homeNames.size<(hasBlem?3:2))return true;
  if(r.purpose==='transition'||r.purpose==='counter'){
   if(high&&all.length>=2)return r.purpose==='counter'&&round>=6&&r.urgency==='now';
  }
  if(high&&!hasGravel&&all.length>=2&&!primary.has(r.id))return false;
  if(high&&hasBlem&&!hasMlynar&&!rec.bonds.includes('kazimierzShip')&&!primary.has(r.id)&&r.purpose!=='counter')return false;
  if(high&&hasGravel&&!hasBlem&&!primary.has(r.id)&&!['砾','源石溶剂'].includes(n))return false;
  return true;
 });
 const put=(s,purpose,priority,urgency='normal',acquire='use')=>{
  const id=s.r.baseId,old=d.cards.findIndex(x=>x.id===id);if(old>=0)d.cards.splice(old,1);
  d.cards.push({id,purpose,priority,urgency,acquire,allowDeferredMerge:urgency!=='now'});
 };
 // Blemishine stays the primary search target, but an available third home
 // can activate Gravel's Kaz production now and remains a future six-member
 // identity. Reserving a future slot must not leave the native covenant off
 // indefinitely. Stop at three distinct names; no fourth filler request.
 if(high&&hasGravel&&indom&&!hasBlem&&homeNames.size===2){
  const completion=offers.filter(s=>s.r.bonds.includes('kazimierzShip')&&!homeNames.has(s.r.canonicalFullName));
  for(const s of completion)if(s.r.canonicalFullName!=='瑕光')put(s,'home-member',96,'normal','use');
  d.explanation.immediateHomeActivation={targetCount:3,heldCount:homeNames.size,candidates:completion.map(s=>s.r.baseId),primaryUnchanged:[...primary]};
 }
 // Buy two useful/recoverable initial bodies instead of rolling for a tier-2
 // engine from tier 1. This does not require opening Steadfast or Assistance.
 if(boot&&all.length<2&&!d.search.accessFirst){
  const affordable=offers.filter(s=>s.price<=o.own.funds);
  const rank=s=>(s.r.bonds.includes('kazimierzShip')?8:0)+(s.r.bonds.includes(high?'indomShip':'raidShip')?4:0)+(chessFinance(s.id,c)?.sale>=s.price?5:0)+(d.cards.find(r=>r.id===s.r.baseId)?.priority||0)/100-s.price*.2;
  affordable.sort((a,b)=>rank(b)-rank(a)||a.slot-b.slot);
  if(affordable[0])put(affordable[0],'opening-asset',120,'now');
 }
 if(lowCover){
  // The starter is mandatory; the two excellent overlap cards are purchases,
  // not additional named search/upgrade gates.
  for(const offer of offers)if(['灰毫','瑕光','斯卡蒂'].includes(offer.r.canonicalFullName)&&!held(offer.r.canonicalFullName).length)put(offer,offer.r.canonicalFullName==='瑕光'?'key':'side-member',offer.r.canonicalFullName==='瑕光'?115:95);
  for(const offer of offers){
   const n=offer.r.canonicalFullName,ps=held(n),b=offer.r.bonds;

   // Keep only fieldable repairs; unlike an unconditional identity bonus this
   // does not buy every available guard/healer or an unrelated reserve pair.
   const useful=b.some(id=>['steadShip','deputShip','raidShip'].includes(id));
   const gap=b.includes('steadShip')&&names('steadShip').size<3||!hasBlem&&b.includes('deputShip')&&names('deputShip').size<3||b.includes('raidShip')&&names('raidShip').size<(hasBlem?2:1);
   if(useful&&!ps.length&&gap&&level<=3&&round<=8){
    const existing=d.cards.find(r=>r.id===offer.r.baseId);
    if(existing&&existing.purpose==='transition'){existing.priority=58;existing.urgency='normal';}
   }
   if(level===2&&d.search.fieldStrengtheningIds?.includes(offer.r.baseId)&&!d.cards.some(r=>r.id===offer.r.baseId))put(offer,'side-member',45,'normal','pair');
   // Improving an actually fielded ordinary member is a legitimate low-K
   // cover purchase even while searching Blemishine, unlike a bench lottery.
   if(useful&&ps.some(p=>selected.has(p.uid))&&!ps.some(p=>c.chess[p.id].isGolden)&&level===2&&(groups.get(offer.r.baseId)||[]).length<2&&!d.cards.some(r=>r.id===offer.r.baseId))put(offer,'side-member',45,'normal','pair');
  }
 }
 const building=hasBlem&&raid;
 const indomLayers=o.own.bonds.find(b=>(b.bondId||b.id)==='indomShip')?.layers||0;
 const helperPieces=all.filter(p=>KAZ_HELPERS.includes(name(p)));
 const growing=high&&hasGravel&&indom&&round<14;
 const production=kazProductionContext(o,c,field,best.counts);
 const favored=production.preferredProducer;
 const nativeCopies=held('砾').length+held('瑕光').length;
 const nativeTarget=k>=1?4:3;
 const visibleNative=offers.some(s=>['砾','瑕光'].includes(s.r.canonicalFullName)&&held(s.r.canonicalFullName).length<3);
 const productiveRounds=Math.max(0,(o.public.bossRound||14)-round);
 const helperFallback=growing&&nativeCopies<nativeTarget&&!visibleNative&&productiveRounds>=4;
 const growthIds=[];
 // Produce layers now, rather than treating the first Gravel as completion
 // of the whole engine. Helpers earn their place by transferring active bonds.
 if(growing)for(const s of offers){
  const n=s.r.canonicalFullName,ps=held(n),count=(groups.get(s.r.baseId)||[]).length;
  if(n==='砾'&&ps.length<3&&count<2){put(s,'key',ps.length<2&&indomLayers<150?116:favored==='砾'?94:82,'normal','repeat');growthIds.push(s.r.baseId);}
  if(KAZ_HELPERS.includes(n)&&!ps.length&&helperPieces.length<(hasBlem?2:1)&&helperFallback){
   const p=project?.(s.r),fieldable=p?.after.selectedUids.includes(-921000-s.r.tier);
   if(fieldable&&p.future>.15){put(s,'side-layer',72);const request=d.cards.find(r=>r.id===s.r.baseId);if(request)request.funding='commitment';growthIds.push(s.r.baseId);}
  }
 }
 if(building)for(const s of offers){
  const n=s.r.canonicalFullName,ps=held(n),count=(groups.get(s.r.baseId)||[]).length;
  const repeat=n==='瑕光'&&ps.length<3||high&&n==='砾'&&ps.length<3;
  if(repeat&&count<2&&!growthIds.includes(s.r.baseId))put(s,'key',high&&favored===n?94:78,'normal','repeat');
  // Pairs for meaningful future rewards, including useful reserve home names.
  // Do not buy a third copy here: visibleTriples owns reward-tier decisions.
  const relevant=s.r.bonds.includes('kazimierzShip')||ps.some(p=>selected.has(p.uid))&&s.r.bonds.includes('raidShip');
  if(ps.length&&count===1&&relevant&&d.search.phase==='build-bridge'&&!d.cards.some(r=>r.id===s.r.baseId))put(s,'bridge-reserve',43,'normal','pair');
 }
 // Optional common accumulation protocol. No extra waiting at 2,4,5,6 and no
 // delay after the first Mlynar. Early time purchases growth, not random bodies.
 if(level===3&&building&&!hasMlynar){
  const growthHeld=all.filter(p=>KAZ_HELPERS.includes(name(p))||name(p)==='砾');
  d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...growthHeld.map(p=>c.chess[p.id].baseId)])];
  d.search.accumulation={tier:3,keyReady:!high||hasGravel&&indom,productionUnits:held('砾').length+Math.min(1,helperPieces.length),productionTarget:high?(k>=1?3:2):0,
    earlyPairs:high?2:1,relaxFrom:high?5:1,relaxEvery:3,leaveBy:high?(k>=1?8:7):6,growthIds};
  d.search.growthIds=growthIds;
  d.search.fallbackTargetIds=[...new Set([...d.search.fallbackTargetIds,...growthIds])];
 }
 if(level===2&&growthIds.some(id=>offers.some(s=>s.r.baseId===id&&s.r.canonicalFullName==='砾'&&s.price<=o.own.funds)))d.search.accessFirst=false;
 // Protect the minimum structural set, not every copy of every named key.
 const keep=new Set();
 // Do not redeem a just-built field pair to finance another blind refresh.
 if(lowCover&&level===2)for(const id of d.search.fieldStrengtheningIds||[]){const ps=groups.get(id)||[];if(ps.length>=2)ps.forEach(p=>keep.add(p.uid));}
 const retain=n=>{
  const ps=held(n).sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||Number(selected.has(b.uid))-Number(selected.has(a.uid))||a.uid-b.uid);
  if(ps[0])keep.add(ps[0].uid);
 };
 for(const n of ['玛恩纳','耀骑士临光','缪尔赛思','瑕光',...(high?['砾']:[])])retain(n);
 if(high){held('砾').slice(0,3).forEach(p=>keep.add(p.uid));held('瑕光').slice(0,3).forEach(p=>keep.add(p.uid));helperPieces.filter(p=>selected.has(p.uid)||helperFallback).slice(0,2).forEach(p=>keep.add(p.uid));}
 for(const bond of ['raidShip',...(high?['indomShip']:[])]){
  const candidates=all.filter(p=>pieceBonds(p,c).includes(bond)).sort((a,b)=>Number(keep.has(b.uid))-Number(keep.has(a.uid))||Number(selected.has(b.uid))-Number(selected.has(a.uid))||a.uid-b.uid),seen=new Set();
  for(const p of candidates){if(seen.has(name(p)))continue;seen.add(name(p));keep.add(p.uid);if(seen.size>=(!high&&!hasBlem?1:2))break;}
 }
 const homes=[...homeNames].sort((a,b)=>Number(held(b).some(p=>keep.has(p.uid)))-Number(held(a).some(p=>keep.has(p.uid)))||Math.max(...held(b).map(p=>c.chess[p.id].tier))-Math.max(...held(a).map(p=>c.chess[p.id].tier)));
 for(const n of homes.slice(0,6))retain(n);
 for(const n of ['瑕光',...(high?['砾']:[])])held(n).filter(p=>selected.has(p.uid)).forEach(p=>keep.add(p.uid));
 const reserved=new Set(memory.bridge?.heldUids||[]);
 const disposable=all.filter(p=>!selected.has(p.uid)&&!keep.has(p.uid)&&!reserved.has(p.uid)&&!p.items?.length);
 d.economy.disposableUids=disposable.map(p=>p.uid);
 d.economy.upgradeSaleUids=high&&d.search.allowUpgrade?all.filter(p=>!keep.has(p.uid)&&!reserved.has(p.uid)&&!p.items?.length&&(groups.get(c.chess[p.id].baseId)||[]).length<2).map(p=>p.uid):[];
 d.economy.protectedStructureUids=[...keep];
 d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!keep.has(uid));
 d.cards=d.cards.filter(req=>{
  const r=c.chess[req.id];
  if(!high||!KAZ_HELPERS.includes(r.canonicalFullName)||held(r.canonicalFullName).length)return true;
  const p=project?.(r);
  return productiveRounds>=4&&p?.after.selectedUids.includes(-921000-r.tier)&&p.future>.15;
 });
 reconcileKazPurchaseReserve(d,o,c);
 d.economy.kaz={high,deadline,bridgeReady:building&&profile.bridgeMode,accessPending:d.search.allowUpgrade,hasMlynar,homeReserveNames:homes.slice(0,6)};
 d.explanation.kaz={high,deadline,branch:high?'indom-raid':'raid-stead-assist',firstGravelRound:options.kazFirstGravelRound??null,branchReason:options.kazBranchReason,tier2Gate:{homeWithoutBlem,raidWithoutBlem,ordinaryPairs,usefulPairs:usefulPairs.length,missingTier3,tier2ExitDue,goldFraction,accessProgress,accessThreshold,ready:coverGate,hardHeadcountGate:false},gravel:hasGravel,gravelCopies:held('砾').length,helperCopies:helperPieces.length,indomLayers,growthPhase:indomLayers<150?'indom-startup':'kaz-and-raid',production,helperFallback,nativeCopies,nativeTarget,skillfulLayerReward:0,blemishine:hasBlem,mlynar:hasMlynar,indom,raid,protectedStructureUids:[...keep],homeReserveNames:homes.slice(0,6),accessFirst:d.search.accessFirst};
 return d;
}

// A delayed purchase reserves only the price of a remaining, visible request.
export function reconcileKazPurchaseReserve(d,o,c){
 const deferred=d.cards.filter(r=>r.urgency==='after-search');
 const prices=o.own.shop.slots.flatMap((s,slot)=>s&&!s.sold&&s.kind==='chess'&&
   deferred.some(r=>(r.slot==null||r.slot===slot)&&(r.id===s.id||r.id===c.chess[s.id]?.baseId))?[s.price]:[]);
 const reserve=prices.length?Math.min(...prices):0;
 if(reserve)d.repair={delayable:true,reserve,acceptsReplacement:true};
 else delete d.repair;
 d.search={...d.search,purchaseReserve:reserve};
 d.economy={...d.economy,reserveCash:reserve};
}

