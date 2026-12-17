import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {KAZ_HELPERS} from '../operations-alliance/kaz-growth-v40.mjs';

// Ordered route milestones and resource protection. No hidden offers or battle
// outcomes are consulted. The same requirements govern sales and purchases.
const buildingStage=p=>p.stage==='terminal';
export function refineKazDemand(o,c,d,best,profile,options,memory){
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
 // Access targets are not the set of every card worth buying. A completed
 // Mlynar milestone must never make another tier-5 lottery mandatory.
 d.search.rewardTargetIds=[...primary];
 d.search.allowUpgrade=level<profile.targetTier&&level<profile.maxLevel&&
   (high&&(round>=2||all.length>=2)||all.length>=3||round>=3&&all.length>=2);
 // Before the first Mlynar, preserve the efficient 3->4->5 merge channel.
 // Removing the old permanent tier-4 veto must not erase this useful phase.
 if(!hasMlynar&&buildingStage(profile)&&((level===3&&d.search.bridgeIds.length)||(level===4&&d.explanation.realPairs.length)))d.search.allowUpgrade=false;
 d.search.accessFirst=(boot&&round>=2||level===2&&(high?hasGravel&&indom:true))&&d.search.allowUpgrade;
 d.search.allowPaidRefresh=!(boot&&high);
 d.search.preferUpgradeOverReserve=hasMlynar&&level<6;
 d.search.purchaseReserve=0;
 d.cards=d.cards.filter(r=>{
  const rec=c.chess[r.id],n=rec.canonicalFullName;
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
 // Buy two useful/recoverable initial bodies instead of rolling for a tier-2
 // engine from tier 1. This does not require opening Steadfast or Assistance.
 if(boot&&all.length<2&&!d.search.accessFirst){
  const affordable=offers.filter(s=>s.price<=o.own.funds);
  const rank=s=>(s.r.bonds.includes('kazimierzShip')?8:0)+(s.r.bonds.includes(high?'indomShip':'raidShip')?4:0)+(chessFinance(s.id,c)?.sale>=s.price?5:0)+(d.cards.find(r=>r.id===s.r.baseId)?.priority||0)/100-s.price*.2;
  affordable.sort((a,b)=>rank(b)-rank(a)||a.slot-b.slot);
  if(affordable[0])put(affordable[0],'opening-asset',120,'now');
 }
 const building=hasBlem&&raid;
 const indomLayers=o.own.bonds.find(b=>(b.bondId||b.id)==='indomShip')?.layers||0;
 const helperPieces=all.filter(p=>KAZ_HELPERS.includes(name(p)));
 const growing=high&&hasGravel&&indom&&round<13;
 const growthIds=[];
 // Produce layers now, rather than treating the first Gravel as completion
 // of the whole engine. Helpers earn their place by transferring active bonds.
 if(growing)for(const s of offers){
  const n=s.r.canonicalFullName,ps=held(n),count=(groups.get(s.r.baseId)||[]).length;
  if(n==='砾'&&ps.length<3&&count<2){put(s,'key',ps.length<2?116:82,'normal','repeat');growthIds.push(s.r.baseId);}
  if(KAZ_HELPERS.includes(n)&&!ps.length&&helperPieces.length<(hasBlem?2:1)&&indomLayers<200){put(s,'side-layer',84);growthIds.push(s.r.baseId);}
 }
 if(building)for(const s of offers){
  const n=s.r.canonicalFullName,ps=held(n),count=(groups.get(s.r.baseId)||[]).length;
  const repeat=n==='瑕光'&&ps.length<(high?2:3)||high&&n==='砾'&&ps.length<3;
  if(repeat&&count<2&&!growthIds.includes(s.r.baseId))put(s,'key',78,'normal','repeat');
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
  d.search.accumulation={tier:3,keyReady:!high||hasGravel&&indom,productionUnits:held('砾').length+Math.min(1,helperPieces.length),productionTarget:high?2:0,
    earlyPairs:high?2:1,relaxFrom:high?5:1,relaxEvery:3,leaveBy:high?8:6,growthIds};
  d.search.growthIds=growthIds;
  d.search.fallbackTargetIds=[...new Set([...d.search.fallbackTargetIds,...growthIds])];
 }
 if(level===2&&growthIds.some(id=>offers.some(s=>s.r.baseId===id&&s.r.canonicalFullName==='砾'&&s.price<=o.own.funds)))d.search.accessFirst=false;
 // Protect the minimum structural set, not every copy of every named key.
 const keep=new Set(),retain=n=>{
  const ps=held(n).sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||Number(selected.has(b.uid))-Number(selected.has(a.uid))||a.uid-b.uid);
  if(ps[0])keep.add(ps[0].uid);
 };
 for(const n of ['玛恩纳','耀骑士临光','缪尔赛思','瑕光',...(high?['砾']:[])])retain(n);
 if(high){held('砾').slice(0,3).forEach(p=>keep.add(p.uid));helperPieces.slice(0,2).forEach(p=>keep.add(p.uid));}
 for(const bond of ['raidShip',...(high?['indomShip']:[])]){
  const candidates=all.filter(p=>pieceBonds(p,c).includes(bond)).sort((a,b)=>Number(keep.has(b.uid))-Number(keep.has(a.uid))||Number(selected.has(b.uid))-Number(selected.has(a.uid))||a.uid-b.uid),seen=new Set();
  for(const p of candidates){if(seen.has(name(p)))continue;seen.add(name(p));keep.add(p.uid);if(seen.size>=2)break;}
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
 // Any delayed repair (including a counter) must reserve its actual cost.
 const repair=d.cards.filter(r=>r.urgency==='after-search').map(r=>offers.find(s=>s.r.baseId===r.id)).filter(Boolean).sort((a,b)=>a.price-b.price)[0];
 if(repair){d.repair={delayable:true,reserve:repair.price,acceptsReplacement:true};d.search.purchaseReserve=repair.price;}else delete d.repair;
 d.economy.reserveCash=d.repair?.reserve||0;
 d.economy.kaz={high,deadline,bridgeReady:building&&profile.bridgeMode,accessPending:d.search.allowUpgrade,hasMlynar,homeReserveNames:homes.slice(0,6)};
 d.explanation.kaz={high,deadline,gravel:hasGravel,gravelCopies:held('砾').length,helperCopies:helperPieces.length,indomLayers,growthPhase:indomLayers<200?'indom-startup':'redeploy-kaz',blemishine:hasBlem,mlynar:hasMlynar,indom,raid,protectedStructureUids:[...keep],homeReserveNames:homes.slice(0,6),accessFirst:d.search.accessFirst};
 return d;
}
