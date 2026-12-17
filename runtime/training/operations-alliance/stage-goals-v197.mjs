import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from './membership.mjs';
import {calibrateStrategy140} from './strategy-calibration-v140.mjs';
import {protectBossStructure161} from './boss-structure-v161.mjs';
import {siracusaIntermediateReward} from '../operations-common/strategy-goal.mjs';

// A strategy reports the tier it still commits to acquire. Economics derives
// the public 1..4 direct / 5..6 merge boundary from that ONE numeric goal.
export function applyStageGoals(o,c,ctx,options,memory={}){
 if(!options.stageGoals138||options.inventoryBaseline&&['yan','sargon','siracusa','aegir'].includes(options.route))return;
 protectBossStructure161(o,c,ctx,options);
 const d=ctx.demand,p=ctx.profile,all=assets(o).filter(x=>x.kind==='chess'),level=o.own.shop.level;
 const has=n=>all.some(x=>c.chess[x.id]?.canonicalFullName===n);
 const records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&(r.visible!==false||r.isDiy));
 let tier=d.search.tier,reason='preserve-strategy-goal',targets=null;
 if(options.emergency138){
  tier=o.public.round<=4?1:o.public.round<=8?2:Math.min(6,Math.max(3,level+1));
  targets=records.filter(r=>r.tier<=tier&&!o.public.bannedChess?.includes(r.baseId));
  const major=r=>(r.bonds||[]).some(id=>c.bonds[id]?.isCore),ownedNames=new Set(all.map(x=>c.chess[x.id]?.canonicalFullName));
  d.cards=[];
  for(const r of targets.filter(r=>r.tier<=level&&o.own.shop.slots.some(x=>x&&!x.sold&&x.kind==='chess'&&c.chess[x.id]?.baseId===r.baseId))){
   if(major(r)&&ownedNames.has(r.canonicalFullName))continue;
   const gain=ctx.project(r),delta=gain.after.score-ctx.best.score;
   if(delta>.02||ctx.best.selectedUids.length<Math.min(8,all.length+1))d.cards.push({id:r.baseId,purpose:'transition',acquire:ownedNames.has(r.canonicalFullName)?'repeat':'use',priority:Math.max(5,40+Math.min(50,delta*10))-(major(r)?6:0),urgency:'normal',allowDeferredMerge:false});
  }
  const duplicateIds=records.filter(r=>major(r)&&ownedNames.has(r.canonicalFullName)).map(r=>r.baseId);
  d.search.investmentBlockedIds=[...new Set([...(d.search.investmentBlockedIds||[]),...duplicateIds])];
  d.search.bridgeIds=d.search.bridgeIds.filter(id=>!duplicateIds.includes(id));
  d.economy.holdBlockedIds=[...new Set([...(d.economy.holdBlockedIds||[]),...duplicateIds])];
  d.holdForStrength=false;delete d.repair;d.economy.reserveCash=0;d.search.purchaseReserve=0;
  d.search.allowUpgrade=level<tier;d.search.accessFirst=false;d.search.priorityAccess=null;
  d.search.maxLevel=tier<=4?tier:tier-1;
  reason='emergency-low-tier-combat';
 }
 if(!options.emergency138&&options.route==='kazimierz'&&(has('瑕光')&&!p.primaryMissing||options.tempoK>=.6&&tier>=5&&!has('玛恩纳'))){
  if(!has('玛恩纳')){tier=5;targets=records.filter(r=>r.canonicalFullName==='玛恩纳');reason='Mlynar-terminal-still-required';
   const id=targets[0]?.baseId,visible=o.own.shop.slots.some(x=>x&&!x.sold&&c.chess[x.id]?.baseId===id);
   if(!visible&&o.stockEstimate?.kind==='exact-public'&&o.stockEstimate.remainingById[id]===0){d.search.allowPaidRefresh=false;reason='Mlynar-public-pool-empty-preserve-goal-no-blind-roll';}
  }
  else{tier=6;targets=records.filter(r=>['耀骑士临光','缪尔赛思','锏'].includes(r.canonicalFullName));reason='Mlynar-owned-six-tier-opportunities';}
 }
 if(!options.emergency138&&options.route==='yan'&&level>=3){
  const identities=new Set(all.filter(x=>pieceBonds(x,c).includes(p.homeId)).map(x=>c.chess[x.id]?.canonicalFullName));
  // Use the actual projected membership calculation, including harmony and garments.
  const cap=p.readiness?.homeCapacity??identities.size;
  const ready=cap>=6;
  const committedFive=memory.bridge?.goalTier===5&&memory.bridge?.buyTier===4||o.own.shop.rewardOffer?.slots?.some(x=>c.chess[x?.id]?.tier===5);
  tier=options.tempoK<=.3&&!ready||level<4||committedFive?5:p.targetTier>=5?6:p.targetTier;
  // Changing access tier must not erase the route's non-home producers.
  // In particular, Star/Muelsyse are part of Yan's upper bound, not arbitrary
  // foreign filler competing with a generic six-tier home reward.
  const lateNames=new Set(['溯光星源','缪尔赛思','余','赤刃明霄陈',...(p.targetNames||[])]);
  targets=records.filter(r=>r.tier===tier&&(tier===5?r.canonicalFullName==='夕':lateNames.has(r.canonicalFullName)));
  reason=committedFive?'finish-committed-five-reward':options.tempoK<=.3&&!ready?'six-Yan-before-five-shop':tier===5?'three-tier-pairs-before-access':'five-tier-picks-now-opportunistic';
 }
 if(!options.emergency138&&options.route==='sargon'&&p.targetTier>=5){
  const dual=options.tempoK===1&&!options.legacyK1Roster&&(options.sargonBuild??'precision-swift')==='precision-swift';
  if(dual&&p.stage==='titi'&&p.targets.some(r=>r.canonicalFullName==='缇缇')){
   tier=5;targets=p.targets.filter(r=>r.canonicalFullName==='缇缇');reason='precision-swift-first-Titi';
  }else{
   tier=6;targets=records.filter(r=>r.tier===6&&r.bonds.includes(p.homeId));reason='starter-ready-Titi-opportunistic';
  }
 }
 const intermediate=siracusaIntermediateReward(o,c,p,options,memory,tier,records);
 if(intermediate)({tier,targets,reason}=intermediate);
 if(targets){
  p.targets=targets;p.targetNames=targets.map(r=>r.canonicalFullName);p.targetTier=tier;
  p.primaryMissing=tier===5;p.phase=level>=tier?'seek-key':'build-bridge';p.bridgeMode=tier>level;
  d.search.targetIds=targets.map(r=>r.baseId);d.search.rewardTargetIds=[...d.search.targetIds];
  d.search.phase=p.phase;d.search.tier=tier;
  // A newly released stage can use ordinary economic access. Visible bridge
  // execution still takes precedence over a direct level-up.
  if(tier===6&&level<5&&!d.holdForStrength&&!d.search.spendSpecialBeforeUpgrade)d.search.allowUpgrade=true;
 }
 if(options.siracusaHighInheritance){
  d.equipmentPolicy.preferredPhoneHome='siracusaShip';d.equipmentPolicy.allowOrdinaryMerge=true;
  d.economy.allowHolding=true;
  for(const offer of o.own.shop.slots){if(!offer||offer.sold||offer.kind!=='item')continue;const item=c.items[offer.id];if(/见钱眼开玩偶|精打细算玩偶/.test(item?.name||'')){
   d.items=d.items.filter(x=>x.id!==offer.id);d.items.push({id:offer.id,purpose:'chiave-K1-income',priority:95,retain:false,reason:'固定K1经济偏好：购入后立即使用，不预支收益'});
  }}
 }
 d.search.tier=tier;
 d.explanation.goal138={tier,reason,legacyOverlevel:level>(tier<=4?tier:tier-1)};
 calibrateStrategy140(o,c,ctx,options);
 boundStageGoal(o,d);
}
export function boundStageGoal(o,d){
 const goal=d.explanation?.goal138;if(!goal)return d;
 const tier=goal.tier,cap=tier<=4?tier:tier-1;
 d.search.tier=tier;d.search.rewardTier=tier;
 d.search.maxLevel=Math.min(d.search.maxLevel??6,cap);
 if(o.own.shop.level>=cap)d.search.allowUpgrade=false;
 if(tier>=5){d.search.accessFirst=false;d.search.priorityAccess=null;}
 return d;
}
