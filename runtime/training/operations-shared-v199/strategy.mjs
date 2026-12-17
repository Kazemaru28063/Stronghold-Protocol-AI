import {sharedNeeds,inventoryNeeds,indomComplete} from '../operations-alliance/inventory-needs558.mjs';
import {spare588}from'../shop510/opening544/cover588.mjs';
import {reviewSupplement558} from '../operations-common/student-purchase-roles.mjs';
import {reviewShopFrame} from '../shop510/review540/frame.mjs';
import {enabled as openingTrial,nominateOpeningBody} from '../shop510/opening544/opening.mjs';
import {nominate as nominateOpening538} from '../shop510/opening538/nominate.mjs';
import {applyInventoryOrders,baselineSaleSequence} from './inventory-baseline.mjs';
import {applyJessicaConstruction} from './jessica-construction.mjs';
import {deferShopMerge} from './shop-access.mjs';
import {gravelSolventFrame} from './gravel-solvent.mjs';
import {pairConsent617,cash617} from '../operations-alliance/stock-obligations617.mjs';
import {adviseRequests617,adviseReward617} from './seat-advice617.mjs';
import {releaseSurplusRoles} from '../operations-common/surplus-roles.mjs';
import {refineSargon204} from '../sargon-branches204/branches.mjs';
import {withFastAssets199 as fastCover199} from '../operations-cover/identity.mjs';
import {withFastAssets199 as fastAlliance199} from '../operations-alliance/identity.mjs';
import {withMembershipCache199} from '../operations-alliance/membership.mjs';
import {sargonContext197,startupEquipment197} from '../operations-alliance/sargon-v197.mjs';
import {applyFoundation196} from '../operations-alliance/foundation-v196.mjs';
import {applyStageGoals} from '../operations-alliance/stage-goals-v197.mjs';
import {counterOption} from '../operations-alliance/counter-plan-v81x.mjs';
import {compileBeaconPlan,rankBeaconReward} from '../operations-alliance/beacon-v127.mjs';
import {refreshAttention} from './refresh-attention.mjs';
import {refreshDirective} from './refresh-directive.mjs';
import {optionalOffer} from './miracle-investment.mjs';
import {rewardTier as nativeRewardTier} from './opportunities.mjs';
import {coreHorizon} from './core-horizon.mjs';
import {refineRoleLifecycle} from './role-lifecycle.mjs';
import {refineRetention201,preserveSaleStructure201} from './retention-v201.mjs';
import {performance} from 'node:perf_hooks';
import {assets} from '../operations-cover/identity.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {buildStrategyDemand} from './strategy-demand.mjs';
import {applyConstructionPlan} from './construction.mjs';
import {equipmentPolicy} from '../operations-shared-v77e/item-risk.mjs';
import {filterRecruitRequests} from '../operations-shared-v77e/recruit-items.mjs';
import {routeLineup,fixedRoster201} from '../operations-alliance/policy-v199.mjs';
import {drafts616,previewMode} from '../operations-alliance/stock-forecast616.mjs';
import {CONTRACT_VERSION,VALUE_SCALE,validateContract} from './contract.mjs';
import {compileEquipment} from './strategy-equipment.mjs';
import {makeStrategicUtility} from './strategy-utility.mjs';
import {encodeStrategyInputs} from './strategy-input.mjs';
import {KAZ_HELPERS,kazLayerWeight} from '../operations-alliance/kaz-production-v82i.mjs';
import {completedBlemishineId,isPagerReward} from './kaz-phone-goal.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {teamPreferences,competitionFor} from '../operations-cover/team-preferences.mjs';

const people=o=>assets(o).filter(p=>p.kind==='chess');
const remove=(o,uid)=>({...o,own:{...o.own,...Object.fromEntries(['board','hand','temp'].map(z=>[z,o.own[z].map(p=>p?.uid===uid?null:p).filter(p=>z!=='board'||p)]))}});
const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>x[k]!==undefined).map(k=>[k,structuredClone(x[k])]));
const economyKeys=['allow','allowDeferredReturn','allowHolding','holdBlockedIds','openingCoin','protectedEquipmentSlots','production'];
const criticalIds=new Set(['opening-holder','recovery','anti-air','effective-hit-count','sustained-anti-air','reveal','elemental-recovery']);

export function upgradeHold206(d,purchases){
 return !!d.holdForStrength||!!d.repair&&!d.repair.delayable||purchases.some(p=>p.urgencyLabel==='now');
}

export function nextRewardTier(o,c,d){
 const tiers=[...new Set((d.search.rewardTargetIds||d.search.targetIds).map(id=>c.chess[id]?.tier).filter(Boolean))].sort((a,b)=>a-b);
 const current=Math.min(6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
 // A lower-tier unmet member remains a refresh target, but cannot be the
 // reward of a merge at this shop. Compress the reward channel separately:
 // e.g. Gray (2) + Blemishine/Skadi (3) at shop 2 must still permit merge-3.
 return tiers.find(t=>t>=current)||tiers.at(-1)||d.search.tier;
}

// Reuse the audited V77e route teacher INSIDE strategy. No evaluate/project
// function or profile crosses the boundary to the economic executor.
function context(o,c,options,memory,stats,evaluate){
 stats.routeEvaluations++;
 const ctx=buildStrategyDemand(o,c,options,memory,evaluate);applyConstructionPlan(o,c,ctx,memory);
 ctx.demand.economy.protectedStructureUids=[...new Set([...(ctx.demand.economy.protectedStructureUids||[]),...(ctx.best.components.lowKazBlend?.protectedUids||[])])];
 ctx.demand.equipmentPolicy=equipmentPolicy(o,c,ctx.demand,ctx.profile,options);
 filterRecruitRequests(o,c,ctx.demand,ctx,memory);
 refineRoleLifecycle(o,c,ctx,options,memory);applyStageGoals(o,c,ctx,options,memory);applyFoundation196(o,c,ctx,options);sargonContext197(o,c,options,ctx,memory);
 refineRetention201(o,c,ctx,options,memory);
 refineSargon204(o,c,ctx,options);
 releaseSurplusRoles(o,c,ctx,options,memory);
 if(options.route==='aegir'&&options.branch==='jessica')applyJessicaConstruction(o,c,ctx);
 if(options.branch==='chiave'&&options.tempoK===1&&!options.legacyK1Roster){
  const held=people(o).filter(u=>u.ownerUid==null).sort((a,b)=>Number(c.chess[b.id]?.isGolden)-Number(c.chess[a.id]?.isGolden)||a.uid-b.uid);
  const road=o.public.round<(o.public.bossRound??14);
  const essentials=(road?['铃兰','忍冬','锡人','琳琅诗怀雅']:[]).map(n=>held.find(u=>c.chess[u.id]?.canonicalFullName===n)?.uid).filter(uid=>uid!=null);
  for(const name of ['忍冬','铃兰']){
   const owned=held.filter(u=>c.chess[u.id]?.canonicalFullName===name);
   if(!owned.some(u=>c.chess[u.id].isGolden))essentials.push(...owned.map(u=>u.uid));
  }
  const economy=ctx.demand.economy;
  economy.capacityKeepUids=[...new Set([...(economy.capacityKeepUids??[]),...essentials])];
  economy.protectedStructureUids=[...new Set([...economy.protectedStructureUids,...essentials])];
  if(road)allowChiaveRedemption(o,c,ctx);
 }
 if(options.branch==='chiave'&&options.tempoK===1&&!options.legacyK1Roster){
  const held=people(o),d=ctx.demand;
  for(const name of ['琳琅诗怀雅','忍冬','铃兰']){
   const id=Object.values(c.chess).find(r=>!r.isGolden&&r.canonicalFullName===name)?.baseId;
   const owned=held.filter(p=>c.chess[p.id]?.baseId===id);
   if(!id)continue;
   const saturated=ordinaryHelperCopies(owned,c)>=3;
   if(saturated){
    d.cards=d.cards.filter(r=>r.id!==id);
    d.search.investmentBlockedIds=[...new Set([...(d.search.investmentBlockedIds??[]),id])];
   }else if(o.public.round<(o.public.bossRound??14)&&o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===id)){
    d.cards=[{id,purpose:'key',acquire:owned.length?'repeat':'use',priority:name==='琳琅诗怀雅'&&owned.length?110:178,urgency:name==='琳琅诗怀雅'&&owned.length?'normal':'now'},...d.cards.filter(r=>r.id!==id)];
   }
  }
 }
 if(options.tempoK===1&&!options.legacyK1Roster&&options.branch==='pith')requestPithRaidProducer(o,c,ctx);
 if(options.route==='sargon'&&options.tempoK===1&&!options.legacyK1Roster&&
    (options.sargonBuild??'precision-swift')==='precision-swift'){
  requestSargonMate(o,c,ctx,'swiftShip');
  requestSargonMate(o,c,ctx,'preciShip');
 }
 if(options.inventoryBaseline){
  applyInventoryOrders(o,c,ctx,options);
  if(openingTrial())nominateOpeningBody(o,c,ctx);
  else if(process.env.STRONGHOLD_OPENING538==='Residual')nominateOpening538(o,c,ctx,options,memory);
 }
 return ctx;
}
export function allowChiaveRedemption(o,c,ctx){
 const all=people(o).filter(u=>u.ownerUid==null),e=ctx.demand.economy;
 const field=new Set(ctx.best.selectedUids);
 const release=new Set(),keep=new Set(e.capacityKeepUids??[]);
 for(const name of ['普罗旺斯','德克萨斯']){
  const group=all.filter(u=>c.chess[u.id].canonicalFullName===name);
  if(group.length<2)continue;
  // Preserve a ready replacement, including the gold donor when Suzuran copies Provence.
  const donor=name==='普罗旺斯'&&all.some(u=>c.chess[u.id].canonicalFullName==='铃兰')&&
   !all.some(u=>c.chess[u.id].canonicalFullName==='忍冬'&&c.chess[u.id].isGolden);
  const retained=group.slice().sort((a,b)=>(donor?Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden):0)||
    Number(field.has(b.uid))-Number(field.has(a.uid))||
    (b.items?.length??0)-(a.items?.length??0)||Number(c.chess[a.id].isGolden)-Number(c.chess[b.id].isGolden)||a.uid-b.uid)[0];
  keep.add(retained.uid);
  for(const u of group)if(u.uid!==retained.uid&&u.uid>0&&!field.has(u.uid)&&!u.items?.length&&c.chess[u.id].isGolden)release.add(u.uid);
 }
 e.capacityKeepUids=[...keep];
 e.protectedStructureUids=[...new Set([...e.protectedStructureUids,...keep])].filter(uid=>!release.has(uid));
 e.disposableUids=[...new Set([...(e.disposableUids??[]),...release])];
 e.economicBodyUids=[...new Set([...(e.economicBodyUids??[]),...release])];
}
function requestPithRaidProducer(o,c,ctx){
 if(o.public.round>=(o.public.bossRound??14)||o.public.disabledBonds?.includes('raidShip'))return;
 const names=['瑕光','史尔特尔'],d=ctx.demand;
 const held=people(o).filter(p=>names.includes(c.chess[p.id]?.canonicalFullName));
 if(held.length){
  const best=held.slice().sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||names.indexOf(c.chess[a.id].canonicalFullName)-names.indexOf(c.chess[b.id].canonicalFullName))[0];
  d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids??[]),best.uid])];
  return;
 }
 const offer=names.map(n=>o.own.shop.slots.find(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]?.canonicalFullName===n)).find(Boolean);
 if(offer){
  const id=c.chess[offer.id].baseId;
  d.cards=[{id,purpose:'key',acquire:'use',priority:145,urgency:'now',allowDeferredMerge:true},...d.cards.filter(x=>x.id!==id)];
 }
}
// Leonhardt's duplicates count as one Swift identity. One complementary
// carrier is enough; prefer an affordable visible option and never request its pair here.
export function requestSargonMate(o,c,ctx,bond){
 const all=people(o),name=p=>c.chess[p.id]?.canonicalFullName;
 const leo=all.filter(p=>name(p)==='莱恩哈特');
 const mates=all.filter(p=>name(p)!=='莱恩哈特'&&pieceBonds(p,c).includes(bond));
 const pending=bond==='swiftShip'&&o.own.shop.level>=3&&all.some(p=>pieceBonds(p,c).includes('preciShip'));
 if(o.public.round>=(o.public.bossRound??14)||o.public.disabledBonds?.includes(bond)||!leo.length&&!pending)return;
 const d=ctx.demand;
 if(mates.length){
  const keep=mates.slice().sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||a.uid-b.uid)[0].uid;
  d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids??[]),keep])];
  for(const k of ['disposableUids','upgradeSaleUids','coreSaleUids','releaseToTeamUids','releasePairUids'])
   if(d.economy[k])d.economy[k]=d.economy[k].filter(uid=>uid!==keep);
  return;
 }
 const qualifies=s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id].bonds.includes(bond)&&name(s)!=='莱恩哈特';
 const offered=o.own.shop.slots.filter(s=>qualifies(s)&&(leo.length||s.price<=3&&o.own.funds>=s.price+3));
 const rewardMates=(o.own.shop.rewardOffer?.slots??[]).filter(qualifies);
 if(rewardMates.length){
  const targetIds=d.search.rewardTargetIds??d.search.targetIds??[];
  d.search.rewardTargetIds=[...new Set([...targetIds,...rewardMates.map(s=>c.chess[s.id].baseId)])];
 }
 offered.sort((a,b)=>a.price-b.price||Number(name(b)==='妮芙')-Number(name(a)==='妮芙'));
 if(!offered.length)return;
 const id=c.chess[offered[0].id].baseId;
 d.cards=[{id,purpose:'side-member',acquire:'use',priority:leo.length?138:95,urgency:leo.length?'now':'normal',allowDeferredMerge:true},
  ...d.cards.filter(x=>x.id!==id)];
}
function saleSequence(o,c,ctx,options,stats,utility,recoveryUids=[]){
 const d=ctx.demand,all=people(o),protectedSet=new Set(d.economy.protectedStructureUids||[]);
 const eligible=new Set([...(d.economy.disposableUids||[]),...(d.economy.coreSaleUids||[]),...(d.economy.upgradeSaleUids||[]),...recoveryUids]);
 // A strategy-authorized release remains authorized irrespective of whether
 // operations later uses it for a purchase, upgrade or a capacity shortage.
 // Pair option value is intentionally not part of strategic role usefulness.
 for(const p of all)if(p.uid<0)protectedSet.add(p.uid);
 const assess=(after,best,uid)=>{
  if(ctx.retention201&&!best.selectedUids.includes(uid)){
   stats.fixedRosterEvaluations=(stats.fixedRosterEvaluations||0)+1;
   return fixedRoster201(after,c,options,best);
  }
  stats.rosterEvaluations++;return ctx.evaluate(after);
 };
 const valueRows=all.map(p=>{
  let economicBody=d.economy.economicBodyUids?.includes(p.uid);
  const counterReserveLoss=Math.max(0,-counterOption(o,remove(o,p.uid),c,options).gain);
  if(counterReserveLoss>0)economicBody=false;
  const canSell=eligible.has(p.uid)&&!protectedSet.has(p.uid),selected=ctx.best.selectedUids.includes(p.uid);
  // Kept units never compete with purchases for funding, so do not run an
  // expensive remove-and-reselect for them. Their useful/protected flag is
  // exact strategy consent; the displayed magnitude is a labelled role proxy.
  const role=ctx.best.roles.find(x=>x.uid===p.uid)||{};
  let loss=selected?Math.max(1,(role.ground||0)+(role.air||0)+(role.tank||0)+(role.regen||0)+(role.control||0)):1,currentLoss=loss,futureLoss=0,extraCritical=[];
  if(canSell){const q=remove(o,p.uid),after=assess(q,ctx.best,p.uid);loss=Math.max(0,utility.total(o,ctx.best)-utility.total(q,after));currentLoss=Math.max(0,ctx.best.currentScore-after.currentScore);futureLoss=Math.max(0,ctx.best.futureScore-after.futureScore);extraCritical=after.unmetNeeds.filter(n=>criticalIds.has(n.id)&&!ctx.best.unmetNeeds.some(x=>x.id===n.id)).map(n=>n.id);}
  if(economicBody){loss=0;futureLoss=0;}
  // A known counter kept on the bench has the same option value on sale as
  // on purchase. Use a floor, not a second copy of current-field value.
  const retention=ctx.retention201?.rowById.get(p.uid);
  loss=Math.max(loss,counterReserveLoss,retention?.value||0);
  return{economicBody,counterReserveLoss,uid:p.uid,id:p.id,baseId:c.chess[p.id]?.baseId,loss,currentLoss,futureLoss,selected,canSell,extraCritical,valuation:canSell?'roster-removal':'protected-role-proxy'};
 });
 // A full bench requires a strategy-owned release decision. Capacity release
 // is NOT a declaration of permanent worthlessness; preserve its measured loss.
 if(o.own.hand.length&&!o.own.hand.some(x=>!x)&&!valueRows.some(x=>x.canSell&&all.some(p=>p.uid===x.uid&&p.zone!=='board'))){
  const candidates=all.filter(p=>p.uid>=0&&p.zone!=='board'&&!d.economy.capacityKeepUids?.includes(p.uid));
  const ranked=candidates.map(p=>{
   const after=remove(o,p.uid);stats.rosterEvaluations++;const next=ctx.evaluate(after);
   const critical=next.unmetNeeds.filter(n=>criticalIds.has(n.id)&&!ctx.best.unmetNeeds.some(x=>x.id===n.id)).length;
   return {p,critical,loss:Math.max(0,utility.total(o,ctx.best)-utility.total(after,next),-counterOption(o,after,c,options).gain)};
  }).sort((a,b)=>a.critical-b.critical||a.loss-b.loss||a.p.uid-b.p.uid);
  const best=ranked[0];
  if(best&&all.length>1){const row=valueRows.find(x=>x.uid===best.p.uid);row.canSell=true;row.loss=best.loss;row.economicBody=false;row.valuation='capacity-release-measured';protectedSet.delete(row.uid);}
 }
 const candidates=valueRows.filter(v=>v.canSell).sort((a,b)=>a.loss-b.loss||a.uid-b.uid),sales=[];
 let q=o,best=ctx.best,cumulativeLoss=0;
 for(const row of candidates){
  const p=people(q).find(p=>p.uid===row.uid);if(!p)continue;
  // Never use a hypothetical future purchase to justify selling the last
  // currently owned deployment body or the strategy's fixed protected units.
  if(people(q).length<=1)break;
  const after=remove(q,p.uid);
  if(!preserveSaleStructure201(after,c,ctx))continue;
  const next=assess(after,best,p.uid),sequenceCounterLoss=Math.max(0,-counterOption(q,after,c,options).gain),sequenceLoss=Math.max(row.economicBody?0:Math.max(0,utility.total(q,best)-utility.total(after,next)),sequenceCounterLoss);
  // Operations may skip an earlier sale. Retain both estimates and quote the
  // conservative one instead of assuming that an unsold predecessor vanished.
  const standaloneLoss=row.loss,loss=Math.max(standaloneLoss,sequenceLoss);
  cumulativeLoss+=loss;
  sales.push({...row,loss,standaloneLoss,sequenceLoss,sequenceCounterLoss,cumulativeLoss,order:sales.length,reason:'strategy-cumulative-removal',hasEquipment:!!p.items?.length});
  q=after;best=next;
 }
 const allowed=new Set(sales.map(x=>x.uid));
 return{sales,unitValues:valueRows,protectedUids:all.filter(p=>!allowed.has(p.uid)).map(p=>p.uid)};
}
function purchaseRequests(o,c,ctx,stats,utility){
 const d=ctx.demand;
 return o.own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold||s.kind!=='chess')return[];
  const r=d.cards.find(x=>x.id===c.chess[s.id]?.baseId);
  // Pair creation is owned by operations, not by the strategy purchase head.
  if(!r||r.acquire==='pair'||r.purpose==='bridge-reserve')return[];
  const projection=ctx.project(c.chess[s.id]),rosterGain=projection.after.score-ctx.best.score;
  const constructionGain=utility.progress(projection.q.observation)-utility.progress(o);
  const value=Math.max(.1,rosterGain+constructionGain);
  const urgency=r.urgency==='now'?10:r.urgency==='after-search'?2:6;
  const {allowDeferredMerge,accessGoal,accessOverride,accessProduction,...request}=r;
  return[{...request,slot,chessId:s.id,price:s.price,value,valueParts:{rosterGain,constructionGain},urgency,urgencyLabel:r.urgency||'normal',suggestedOrder:0}];
 // Recommendation and magnitude answer different questions. Preserve the
 // teacher's construction order (key/member/repair), then prefer the cheaper
 // equivalent route. A large immediate roster delta must not silently turn a
 // useful but expensive substitute into the next construction objective.
 // The common marginal value remains the consent budget for liquidation.
 }).sort((a,b)=>b.urgency-a.urgency||(b.priority||0)-(a.priority||0)||a.price-b.price||b.value-a.value||a.slot-b.slot).map((x,i)=>({...x,suggestedOrder:i}));
}
function compileFrame(o,c,ctx,options,memory,stats){
 const d=ctx.demand,utility=makeStrategicUtility(c,ctx),purchases=purchaseRequests(o,c,ctx,stats,utility),equipment=compileEquipment(o,c,ctx,options,stats);
 startupEquipment197(o,c,ctx,equipment);
 const horizon=coreHorizon(o,c,ctx.profile,options,d);
 for(const p of purchases)p.currentCore=horizon.currentCorePending&&ctx.profile.targets.some(r=>r.baseId===p.id&&r.tier<=o.own.shop.level);
 adviseRequests617(o,c,ctx,purchases);
 const sales=ctx.inventoryPriority?baselineSaleSequence(o,c,ctx,options,memory):saleSequence(o,c,ctx,options,stats,utility,equipment.actions.filter(a=>a.recovery&&a.action.t==='g.sell').map(a=>a.action.uid));
 // Late turnover is optional. A completed, released promotion can pay the
 // last coin without borrowing from the next purchase or selling a pair.
 if(Number(process.env.SP_REV560)>=18&&Number(process.env.SP_REV560)<27&&ctx.inventoryPriority&&options.branch==='duyaoye'&&
    o.public.round<(o.public.bossRound??14)&&o.own.shop.level>=5&&!purchases.length&&
    !d.items.some(r=>r.funding==='commitment')&&o.own.bonds.some(b=>b.bondId==='investShip'&&b.active)){
  const swire=o.own.shop.slots.find(s=>s&&!s.sold&&s.price===o.own.funds+1&&c.chess[s.id]?.canonicalFullName==='诗怀雅');
  const released=swire&&sales.sales.find(s=>s.spentGold&&s.baseId!==swire.id&&
    [...o.own.hand,...o.own.board].some(u=>u?.uid===s.uid&&!u.items?.length));
  if(released){
   d.cards.push({id:swire.id,purpose:'side-member',acquire:'repeat',priority:121,urgency:'normal',
    allowDeferredMerge:true,turnoverUid:released.uid});
   purchases.push(...purchaseRequests(o,c,ctx,stats,utility));
  }
 }
 const beacon=compileBeaconPlan(o,c,ctx,options,{sales:sales.sales,memory});
 equipment.assignments.push(...beacon.assignments);equipment.assignments.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid);
 Object.assign(equipment.reserveValues,beacon.reserveValues);equipment.beacon=beacon;
 if(beacon.protectUids.length){const keep=new Set(beacon.protectUids);sales.sales=sales.sales.filter(x=>!keep.has(x.uid));sales.protectedUids=[...new Set([...sales.protectedUids,...keep])];}
 // A third copy with a deliberately deferred reward is still wanted, but it
 // must not terminate the predicted ordinary-buy sequence. Keep its request
 // visible to the economic planner while predicting other useful purchases.
 const groups=normalGroups(o,c),rewardTier=Math.min(6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
 const wantedRewardTier=d.search.tier;
 for(const p of purchases){
  p.causesMerge=!c.chess[p.chessId]?.isGolden&&(groups.get(p.id)||[]).length+1>=(c.config.economy.mergeCountOverrides?.[p.id]||c.config.economy.mergeCount||3);
  const level=o.own.shop.level;
  const reserveNextReward=options.inventoryBaseline&&level===3&&wantedRewardTier===5&&options.branch!=='jessica';
  if(p.completeCurrent)p.deferMerge=false;
  else if(d.stageId==='sargon:precision-swift'&&level===3)p.deferMerge=false;
  else if(d.stageId?.startsWith('siracusa:chiave-'))p.deferMerge=p.causesMerge&&!(process.env.STRONGHOLD_OPERATIONS545==='1'?[2,4,5]:[2,4]).includes(level);
  else p.deferMerge=deferShopMerge(level,wantedRewardTier,p.urgencyLabel,p.causesMerge,{reserveNextReward});
 }
 const records=Object.values(c.chess).filter(r=>!r.isGolden),values={};
 const allowedInvestment=new Set(d.search.bridgeIds||[]),blocked=new Set(d.search.investmentBlockedIds||[]);
 const targets=new Set(d.search.targetIds||[]),growth=new Set(d.search.growthIds||[]);
 const repeat=new Set(ctx.profile.repeatNames||[]),keys=new Set(ctx.profile.buyKeys||[]);
 const field=people(o).filter(p=>ctx.best.selectedUids.includes(p.uid));
 const productiveReceiver=field.some(p=>['砾','瑕光'].includes(c.chess[p.id]?.canonicalFullName)&&pieceBonds(p,c).some(id=>kazLayerWeight(id,ctx.best.counts)>0));
 const aegirTeammate=options.route==='kazimierz'&&teamPreferences(o,c).some(p=>p.core.egirShip>=1);
 for(const r of records){
  const owned=sales.unitValues.filter(p=>p.baseId===r.baseId),request=purchases.find(x=>x.id===r.baseId),old=d.cards.find(x=>x.id===r.baseId);
  const stock=ctx.inventoryPriority?.stock;
  const onField=owned.some(p=>!p.economicBody&&(stock?.road?p.holding==='core'||p.holding==='member':p.selected)),home=!!ctx.profile.homeId&&r.bonds.includes(ctx.profile.homeId);
  const side=onField&&r.bonds.some(b=>ctx.profile.side.includes(b));
  // Preserve a useful giver's second-copy option even before Blemishine.
  // This is investment consent, not a purchase request or extra Skillful XP.
  // Never turn a late, benched helper or a temporary bank body into a key.
  const helperInvestment=options.route==='kazimierz'&&options.tempoK>=.5&&KAZ_HELPERS.includes(r.canonicalFullName)&&onField&&productiveReceiver&&
   (o.public.bossRound||14)-o.public.round>=4&&ordinaryHelperCopies(owned,c)<3&&!owned.some(p=>c.chess[p.id]?.isGolden);
  // Export the teacher's complete usefulness judgement, not just named keys.
  // A live preferred-side holder (e.g. the second Indom identity) and a held
  // home member may still support a useful merge after the first core arrived.
  // Operations alone chooses whether the public pair quality warrants buying.
  // Retired transition identities remain blocked and get no investment flag.
  const useful=!!request||!blocked.has(r.baseId)&&(allowedInvestment.has(r.baseId)||onField&&keys.has(r.canonicalFullName)||growth.has(r.baseId));
  const ordinary=groups.get(r.baseId)||[],mergeCount=c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3;
  const visibleCompletion=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&s.id===r.chessId);
  const commitment=memory.bridge;
  // Completion value differs from starting another pair. Strategy explicitly
  // keeps consent for a fielded, already-held pair with a visible final copy.
  // A completed/changed reward goal or retired card still cancels normally.
  const completeUsefulPair=onField&&ordinary.length>=mergeCount-1&&visibleCompletion&&wantedRewardTier>=rewardTier;
  const continuingBridge=completeUsefulPair&&commitment?.id===r.baseId&&commitment.goalTier===wantedRewardTier&&commitment.heldUids.every(uid=>owned.some(p=>p.uid===uid));
  // Keep the first useful Skadi; do not routinely chase three against a
  // publicly active Aegir teammate. A visible already-built triple still cashes.
  const competingSkadi=aegirTeammate&&r.canonicalFullName==='斯卡蒂'&&owned.length>0&&!completeUsefulPair;
  // A usable body or an incidental grant does not imply permission to pay
  // for a pair. While searching five, only native or self-funding buys count.
  const localPair=process.env.STRONGHOLD_OPS553==='1'&&options.inventoryBaseline&&options.branch==='chiave';
  const needs=ctx.inventoryPriority?.needs;
  const finalMember=ctx.inventoryPriority?.finalRoles?.promote.has(r.canonicalFullName)&&!needs?.capped(r.canonicalFullName);
  const finishing=needs?.intent?.complete(r.canonicalFullName);
  const readyThird=ordinary.length===2&&o.own.shop.level>=5&&
   o.own.shop.slots.some(s=>s&&!s.sold&&s.id===r.baseId&&s.price<=o.own.funds);
  const fillerPair=Number(process.env.SP_REV560)>=20&&options.branch==='duyaoye'&&
   r.canonicalFullName==='史尔特尔'&&ordinary.length===1&&!readyThird&&o.own.shop.level>=4;
  // A spare side holder may be fieldable, yet redundant as a second
  // paid bridge. Preserve visible triples, producers and native financing.
  const spareBridge=process.env.SP_BRIDGE616==='1'&&ctx.best.stock616&&
   ordinary.length===1&&!home&&!finishing&&!request&&!repeat.has(r.canonicalFullName)&&
   !growth.has(r.baseId)&&!r.bonds.includes('investShip')&&o.own.shop.level<5&&
   o.own.shop.slots.some(s=>s&&!s.sold&&s.id===r.baseId&&s.price>=3)&&
   ctx.inventoryPriority.goals.some(([b])=>r.bonds.includes(b)&&[...groups].some(([id,copies])=>
    id!==r.baseId&&copies.length===2&&c.chess[id]?.bonds?.includes(b)));
  const manualPair=stock&&visibleCompletion&&!pairConsent617(stock,r,ordinary.length,
    o.own.shop.slots.filter(s=>s&&!s.sold&&s.id===r.chessId),request||finishing,mergeCount,o.own.shop.level);
  const pairDenied=manualPair||spareBridge||fillerPair||!finishing&&(!!needs?.capped(r.canonicalFullName)||!readyThird&&!finalMember&&localPair&&!home&&!['焰尾','诗怀雅'].includes(r.canonicalFullName)&&
   !(o.own.shop.level<5&&r.bonds.includes('investShip')));
  const investment=!!finishing||!pairDenied&&!blocked.has(r.baseId)&&!competingSkadi&&(finalMember||useful||home&&owned.length>0||side||repeat.has(r.canonicalFullName)||completeUsefulPair||helperInvestment);
  // A retained name may be worth a cheap second copy even when
  // it no longer qualifies as a new first-copy request.
  const pairBasis=needs&&ordinary.length===1&&!pairDenied&&
   (home||r.bonds.includes('investShip')||ctx.inventoryPriority.goals.some(([b])=>r.bonds.includes(b))&&
    owned.some(p=>!p.canSell));
  const homeRoll=!!needs&&home&&o.own.bandId==='band_duyaoy'&&!pairDenied;
  const nativePair=stock?.road&&pairBasis&&stock.nativePair.has(r.baseId)&&!blocked.has(r.baseId);
  values[r.baseId]={...(nativePair?{nativePair:true}:{}),...(homeRoll?{repeatAccess:true}:{}),...(finalMember?{finalMember:true}:{}),...(pairBasis?{pairBasis:true}:{}),...(ctx.inventoryPriority?{constructionDemand:ctx.inventoryPriority.score(r)>0,...(process.env.STRONGHOLD_OPS552==='1'?{homeMember:!!home}:{})}:{}),useValue:useful||onField?Math.max(request?.value||0,owned.reduce((s,p)=>Math.max(s,p.loss),0),old?.priority/10||0,1):0,
   ...(pairDenied?{pairDenied:true}:{}),investment,investmentReason:blocked.has(r.baseId)?'retired':competingSkadi?'teammate-aegir-first-copy-kept':helperInvestment?'active-production-recipient':continuingBridge?'committed-visible-merge':completeUsefulPair?'visible-useful-merge':useful?'strategy-needed':home&&owned.length?'held-home':side?'fielded-preferred-side':repeat.has(r.canonicalFullName)?'repeat-producer':'none',production:growth.has(r.baseId)||repeat.has(r.canonicalFullName)||helperInvestment,
   retain:targets.has(r.baseId)||repeat.has(r.canonicalFullName),purpose:old?.purpose||'none'};
 }
 const currentAvailable=(d.search.targetIds||[]).some(id=>c.chess[id]?.tier<=o.own.shop.level);
 let refreshControl=refreshDirective(o,{...d,search:{...d.search,currentAccess:currentAvailable}},memory);
 // Explicit fixture/experiment override, still subject to real economic gates.
 if([-1,0,1].includes(options.refreshControlOverride))refreshControl=options.refreshControlOverride;
 const reward=compileReward(o,c,ctx,stats,memory);
 const economy=pick(d.economy,economyKeys);
 if(cash617()&&ctx.inventoryPriority){
  const vision=o.own.bonds.find(x=>(x.bondId??x.id)==='visiShip');
  const held=ctx.inventoryPriority.groups;
  economy.pineWindow={vision:(vision?.layers??0)>=150,
   cycle:!!economy.production?.enabled||options.branch==='duyaoye'&&held.has('夕')&&held.has('溯光星源')};
 }
 if(Number(process.env.SP_REV560)>=20&&options.branch==='duyaoye'&&ctx.inventoryPriority&&o.own.shop.level>=4){
  const has=n=>ctx.inventoryPriority.groups.has(n);
  economy.cycleIncome=has('小满')||has('夕')||has('溯光星源');
  economy.spareSwire=!purchases.length&&!d.items.some(x=>x.funding==='commitment')&&
    !o.own.shop.frozen&&o.public.round<(o.public.bossRound??14)&&
    (o.own.bonds.some(b=>b.bondId==='investShip'&&b.active)||has('诗怀雅'));
 }
 if(ctx.inventoryPriority?.miracle){
  const offer=optionalOffer(o,c,ctx.inventoryPriority,ctx.best,options.branch);
  if(offer)economy.incomeOffer=offer;
 }
 if(process.env.STRONGHOLD_OPS554==='1'&&ctx.inventoryPriority&&options.branch==='duyaoye'&&o.own.shop.level>=5){
  // A paid roll can be replaced with one purchase, one resale and a free roll.
  // No speculative funding. Do not turn a roster or pair request into a trade.
  const tx=o.own.shop.slots.find(x=>x?.kind==='chess'&&!x.sold&&c.chess[x.id]?.canonicalFullName==='德克萨斯');
  if(tx&&!groups.get(c.chess[tx.id].baseId)?.length&&!purchases.length&&refreshControl!==-1)
   economy.exchangeRollId=tx.id;
 }
 if(sales.upgradeOffer)economy.upgradeOffer=sales.upgradeOffer;
 if(sales.openingSwapUids?.length)economy.openingSwapUids=sales.openingSwapUids;
 if(sales.overflowSaleUids?.length)economy.overflowSaleUids=sales.overflowSaleUids;
 if(sales.slotFallback?.length)economy.slotFallback=sales.slotFallback;
 economy.reservePolicy={preferOpeningCoin:options.tempoK>=.5||!!d.economy.openingCoin};
 return gravelSolventFrame(o,c,{attention:refreshAttention(o,c,ctx),nextKeyTier:d.search.tier,refreshControl,...(process.env.STRONGHOLD_OPS552==='1'?{allowDeferredBridgePurchase:d.search.allowDeferredBridgePurchase===true}:{}),
  stageId:d.stageId,purchases,...sales,cardValues:values,items:structuredClone([...d.items,...beacon.purchases]),personalChoice:o.own.personalChoice?{idx:0,reason:'first-visible-fallback'}:null,
  repair:d.repair?structuredClone(d.repair):null,economy,
  phoneOutcomes:structuredClone(d.phoneOutcomes||[]),equipmentPolicy:structuredClone(d.equipmentPolicy),
  equipment,reward,
  selectedUids:[...ctx.best.selectedUids],assessment:ctx.best,
  explanation:structuredClone(d.explanation),constructionProgress:structuredClone(d.constructionProgress||null)},options.route);
}
function ordinaryHelperCopies(owned,c){return owned.reduce((n,p)=>n+(c.chess[p.id]?.isGolden?3:1),0);}
// Search tiers describe what a refresh can reveal. A free choice can already
// contain a different name at a higher tier that completes the same starter.
export function kazFiveFallback(o,c,id){
 const card=c.chess[id];
 if(!card)return 0;
 if(card.canonicalFullName==='铃兰'){
  const needs=sharedNeeds()?inventoryNeeds(o,c,'emperor'):null;
  return !needs||needs.needsSuz||needs.intent?.finishSupport?4:0;
 }
 if(card.canonicalFullName==='归溟幽灵鲨')return 3;
 if(card.bonds.includes('investShip'))return 2;
 const funds=chessFinance(id,c);
 const income=funds.freeOnGain||funds.freeOnSell||funds.nextOnSell||funds.randomOnGain||funds.gainItems.length||funds.specialOnSell;
 return Number(Boolean(income||card.bonds.includes('visiShip')&&!o.public.disabledBonds?.includes('visiShip')));
}

export function prioritizeKazStarterReward(o,c,route,ranked){
 if(route!=='kazimierz')return ranked;
 ranked=rankKazStarter(o,c,ranked);
 const offer=o.own.shop.rewardOffer;
 if(offer?.source==='merge'&&offer.tier===5&&!ranked.some(row=>c.chess[row.id]?.canonicalFullName==='玛恩纳')){
  // Don't overwrite the inventory's contextual third-investor decision
  // with legacy fallback values once the same candidates were ranked.
  if(sharedNeeds())return ranked;
  // Stable sort keeps the existing contextual comparison within each group.
  return [...ranked].sort((a,b)=>kazFiveFallback(o,c,b.id)-kazFiveFallback(o,c,a.id));
 }
 return ranked;
}

function rankKazStarter(o,c,ranked){
 const capped=completedBlemishineId(o,c);
 if(capped&&ranked.some(r=>c.chess[r.id]?.baseId!==capped))ranked=ranked.filter(r=>c.chess[r.id]?.baseId!==capped);
 if(o.public.disabledBonds?.includes('indomShip'))return ranked;
 const owned=people(o);
 const gravel=p=>c.chess[p.id]?.canonicalFullName==='砾';
 const hasGravel=owned.some(gravel);
 const hasMate=owned.some(p=>!gravel(p)&&pieceBonds(p,c).includes('indomShip'));
 if(hasGravel===hasMate)return ranked;
 const completes=row=>hasGravel?!gravel(row)&&!!c.chess[row.id]?.bonds?.includes('indomShip'):gravel(row);
 const starters=ranked.filter(completes);
 if(!starters.length)return ranked;
 return [...starters.map(row=>({...row,completesKazStarter:true})),...ranked.filter(row=>!completes(row))];
}

export function rewardRedemption(o,c,id){
 const r=c.chess[id],f=chessFinance(id,c);
 if(!r||!f)return {cash:0,refreshes:0};
 const future=o.public.round<(o.public.hiddenRound??o.public.lastRound??15);
 let pending=f.nextOnSell,extra=0;
 for(const gid of r.garrisonIds??[]){
  const g=c.garrisons[gid];
  if(g?.eventType==='SERVER_GAIN'&&g.effectType==='SERVER_ONCE_GOLD')pending+=g.bb?.count??0;
  if(g?.eventType==='SERVER_CHESS_SOLD'&&g.effectType==='SERVER_SELL_CHESS_GAIN_SPECIAL_GOODS'){
   const pool=g.bbStr?.['pool'+o.own.shop.level]??g.bbStr?.max_pool;
   const tier=/^pool_chess_shop_(\d+)_reward$/.exec(pool??'');
   if(tier){
    const sales=Object.values(c.chess).filter(v=>!v.isGolden&&!v.isHidden&&v.visible!==false&&v.tier===Number(tier[1])).map(v=>v.sellPrice??1);
    if(sales.length)extra+=Math.min(...sales);
   }
  }
 }
 const items=f.gainItems.reduce((n,i)=>n+(itemFinance(i,c)?.min??0),0);
 return {cash:f.sale+(future?pending:0)+extra+items,refreshes:f.freeOnGain+f.freeOnSell};
}
function compileReward(o,c,ctx,stats,memory={}){
 const offer=o.own.shop.rewardOffer;if(!offer)return null;
 const targets=new Set(ctx.demand.search.rewardTargetIds||ctx.demand.search.targetIds),outcomes=new Map((ctx.demand.phoneOutcomes||[]).map(x=>[x.id,x.value]));
 let ranked=offer.slots.flatMap((s,idx)=>{
  if(!s||s.sold)return[];const r=c.chess[s.id];if(!r)return[{idx,value:1}];
  stats.rosterEvaluations++;const q=projectVisibleGain(o,{uid:-982000-idx,id:s.id,kind:'chess',items:[]},c).observation;
  const next=ctx.evaluate(q),base=(ctx.options.route==='kazimierz'?isPagerReward(offer):offer.source==='item')?(outcomes.get(r.baseId)||0)*100:targets.has(r.baseId)?100:ctx.demand.cards.some(x=>x.id===r.baseId)?55:0;
  const foreignCore=r.bonds.some(b=>c.bonds[b]?.isCore&&b!==ctx.profile.homeId),contest=competitionFor({id:s.id},o,c)*(ctx.options.competitionWeight??.65),foreignCost=foreignCore&&!r.bonds.includes(ctx.profile.homeId)?1:0;
  const investorNames=new Set(people(o).filter(p=>pieceBonds(p,c).includes('investShip')).map(p=>c.chess[p.id]?.canonicalFullName));
  const firstInvestor=ctx.options.route==='siracusa'&&ctx.options.tempoK>=.5&&r.tier===5&&r.bonds.includes('investShip')&&investorNames.size<3&&!investorNames.has(r.canonicalFullName)?125:0;
  const needed=base>0||firstInvestor>0||(ctx.profile.buyKeys||[]).includes(r.canonicalFullName)&&!people(o).some(p=>c.chess[p.id]?.baseId===r.baseId);
  return[{idx,id:s.id,needed,value:base+firstInvestor+next.score-ctx.best.score-contest-foreignCost,rosterGain:next.score-ctx.best.score,firstInvestor,competitionCost:contest,foreignCoreCost:foreignCost}];
 }).sort((a,b)=>b.value-a.value||a.idx-b.idx);
 if(ctx.options.tempoK===1&&!ctx.options.legacyK1Roster&&offer.source==='merge'&&!ranked.some(r=>r.needed)){
  ranked=ranked.map(r=>({...r,redemption:rewardRedemption(o,c,r.id)})).sort((a,b)=>
   b.redemption.cash-a.redemption.cash||b.redemption.refreshes-a.redemption.refreshes||b.value-a.value);
 }
 ranked=rankBeaconReward(o,c,ctx,ranked);
 ranked=prioritizeKazStarterReward(o,c,ctx.options.route,ranked);
 ranked=prioritizeK1ProducerReward(o,c,ctx.options,ranked);
 if(ctx.inventoryPriority){
  // A free choice can still consume the reward slot; prefer any remaining
  // alternative once the income card is already gold.
  if(ctx.inventoryPriority.gold.has('琳琅诗怀雅')){
   const alternatives=ranked.filter(r=>c.chess[r.id]?.canonicalFullName!=='琳琅诗怀雅');
   if(alternatives.length)ranked=alternatives;
  }
  const scores=ctx.inventoryPriority.rewardScores(ranked.map(row=>row.id).filter(id=>c.chess[id]),offer.source);
  const priority=r=>scores.get(r.id)??0;
  if(offer.source==='merge'&&!ranked.some(r=>priority(r)>0)){
   for(const row of ranked)row.redemption=rewardRedemption(o,c,row.id);
   ranked.sort((a,b)=>b.redemption.cash-a.redemption.cash||b.redemption.refreshes-a.redemption.refreshes);
  }else ranked.sort((a,b)=>priority(b)-priority(a));
  if(ctx.options.route==='kazimierz')ranked=prioritizeKazStarterReward(o,c,ctx.options.route,ranked);
  adviseReward617(o,c,ctx,ranked,priority,rewardRedemption);
  if(isPagerReward(offer)){
   const goal=memory.recruitChoice?.estimate?.producerGoal;
   if(goal)ranked.sort((a,b)=>Number(c.chess[b.id]?.baseId===goal)-Number(c.chess[a.id]?.baseId===goal));
  }
 }
 if(process.env.STRONGHOLD_OPS553==='1'){
  const owned=people(o),gold=new Set(owned.filter(p=>c.chess[p.id]?.isGolden).map(p=>c.chess[p.id]?.baseId));
  if(isPagerReward(offer)){
   const pair=row=>owned.filter(p=>!c.chess[p.id]?.isGolden&&c.chess[p.id]?.baseId===c.chess[row.id]?.baseId).length>0;
   if(ranked.some(row=>!gold.has(c.chess[row.id]?.baseId)&&pair(row)))
    ranked.sort((a,b)=>Number(gold.has(c.chess[a.id]?.baseId))-Number(gold.has(c.chess[b.id]?.baseId)));
  }
  // Pinecone's ordinary grant is tier one; her gold grant is tier five.
  // Only the low-tier cash-out page bypasses long-term identity scoring.
  if(offer.label==='松果'&&offer.tier===1){
   for(const row of ranked)row.redemption=rewardRedemption(o,c,row.id);
   const groups=normalGroups(o,c);
   const s=ctx.demand.search;
   const chase=Number(process.env.SP_REV560)>=17&&ctx.inventoryPriority&&
    !s.forbiddenMergeShopTiers?.includes(o.own.shop.level)&&
    (s.rewardTier||s.tier)===nativeRewardTier(c,o.own.shop.level);
   const finishes=row=>Number(!!chase&&(groups.get(row.id)?.length??0)+1===(c.config.economy.mergeCountOverrides?.[row.id]||c.config.economy.mergeCount||3));
   ranked.sort((a,b)=>finishes(b)-finishes(a)||b.redemption.cash-a.redemption.cash||b.redemption.refreshes-a.redemption.refreshes||b.value-a.value);
  }
 }
 const intent=ctx.inventoryPriority?.needs?.intent;
 if(intent&&isPagerReward(offer)&&intent.last){
  const rank=row=>{
   const card=c.chess[row.id];if(!card)return 0;
   const n=card.canonicalFullName,held=intent.amount(n);
   if(intent.complete(n))return 3;
   if(!held.gold&&ctx.inventoryPriority.score(card,true)>=180)return 4;
   if(held.regular>=2)return 2;
   return intent.turnIn(n)&&card.bonds.includes(ctx.profile.homeId)?1:0;
  };
  ranked.sort((a,b)=>rank(b)-rank(a));
 }
 return{idx:ranked[0]?.idx??0,ranked,source:offer.source};
}
export function prioritizeK1ProducerReward(o,c,options,ranked){
 if(options.tempoK!==1||options.legacyK1Roster||o.public.round>=(o.public.bossRound??14))return ranked;
 const held=new Set(people(o).map(p=>c.chess[p.id]?.canonicalFullName));
 let wanted=[];
 if(options.branch==='chiave'){
  const gold=new Set(people(o).filter(p=>c.chess[p.id]?.isGolden).map(p=>c.chess[p.id].canonicalFullName));
  wanted=[...(!held.has('琳琅诗怀雅')?['琳琅诗怀雅']:[]),...(!gold.has('忍冬')?['忍冬']:[]),...(!gold.has('铃兰')?['铃兰']:[])];
  const available=ranked.filter(r=>{
   const n=c.chess[r.id]?.canonicalFullName;
   return !(['琳琅诗怀雅','忍冬','铃兰'].includes(n)&&gold.has(n));
  });
  if(available.length)ranked=available;
 }
 if(options.branch==='jessica'&&o.own.shop?.level===3)
   wanted=['歌蕾蒂娅','白面鸮'].filter(n=>!held.has(n));
 if(options.branch==='duyaoye')wanted=['溯光星源','夕'].filter(n=>!held.has(n));
 if(options.branch==='pepe'&&(options.sargonBuild??'precision-swift')==='precision-swift')wanted=['莱恩哈特','缇缇'].filter(n=>!held.has(n));
 if(options.branch==='pith'&&!o.public.disabledBonds?.includes('raidShip')&&!held.has('瑕光')&&!held.has('史尔特尔'))wanted=['瑕光','史尔特尔'];
 // Pith's first actual terminal and Gladiia still precede a side producer
 // when they occur on the very same free page.
 if(options.branch==='pith'&&wanted.length)wanted=['克莱门莎','歌蕾蒂娅',...wanted].filter(n=>!held.has(n));
 if(!wanted.length)return ranked;
 const missing=ranked.filter(row=>wanted.includes(c.chess[row.id]?.canonicalFullName));
 if(!missing.length)return ranked;
 if(['pith','jessica','chiave'].includes(options.branch))missing.sort((a,b)=>wanted.indexOf(c.chess[a.id].canonicalFullName)-wanted.indexOf(c.chess[b.id].canonicalFullName));
 return [...missing,...ranked.filter(row=>!missing.includes(row))];
}
// Use exactly the existing roster score scale in the transaction contract.
// Only the candidates change. The last pre-battle selection still runs separately.
function shopPreview616(q,c,options){
 const mode=previewMode(q,options);
 if(!mode||q.own.shop.rewardOffer)return routeLineup(q,c,options);
 const drafts=drafts616(q,c,options,mode);
 const previewOptions=options.branch==='emperor'&&indomComplete(q)?{...options,indomCappedPreview616:true}:options;
 let top=null,winner=null;
 const seen=new Set();
 for(const d of drafts){
  const key=d.ids.slice().sort((a,b)=>a-b).join(',');
  if(seen.has(key)||!d.ids.length)continue;
  seen.add(key);
  const ref={selectedUids:d.ids,components:{foundation196:{scheme:d.kind,requirements:d.goals}}};
  const row=fixedRoster201(q,c,previewOptions,ref);
  if(row.fieldValid===false||!Number.isFinite(row.score)||row.score<=-1e6)continue;
  if(!top||row.score>top.score){top=row;winner=d;}
 }
 return top?{...top,stock616:{mode,winner,drafts}}:routeLineup(q,c,options);
}
export function inferStrategy(o,c,options,memory={},onFrame=null){return fastCover199(()=>fastAlliance199(()=>withMembershipCache199(()=>inferUncached199(o,c,options,memory,onFrame))));}
function inferUncached199(o,c,options,memory={},onFrame=null){
 const start=performance.now(),stats={routeEvaluations:0,rosterEvaluations:0,modelEvaluations:0,modelCacheHits:0,modelMs:0,frames:0},frames=[],steps=[];
 // Hypothetical construction milestones must NEVER mutate live route memory.
 // Only an actually reached frame is committed by the controller afterward.
 options=structuredClone(options);memory=structuredClone(memory);
 // This cache is private to one strategy call. It cannot leak an old wave,
 // hidden state or a counterfactual purchase into a later real observation.
 const evaluations=new Map(),evaluate=q=>{
  const key=JSON.stringify([q,options]);
  if(evaluations.has(key)){stats.modelCacheHits++;return evaluations.get(key);}
  // Terminal liquidation is irreversible. The opening inventory of the
  // boss transaction keeps the full evaluator. Only its what-ifs run fast.
  const exact=o.own.shop.rewardOffer||q===currentFrame&&o.public.round>=(o.public.bossRound??14);
  const begin=performance.now(),result=exact?routeLineup(q,c,options):shopPreview616(q,c,options);stats.modelEvaluations++;stats.modelMs+=performance.now()-begin;
  evaluations.set(key,result);return result;
 };
 let q=structuredClone(o),ctx=null,inputs=null,currentFrame=q;
 for(let i=0;i<=o.own.shop.slots.length;i++){
  currentFrame=q;
  ctx=context(q,c,options,memory,stats,evaluate);const f=compileFrame(q,c,ctx,options,memory,stats);
  // Retirement is strategy history, not an economic ban: operators remain free
  // to buy the same type for liquid storage or a worthwhile merge.
  if(memory.retiredPurchaseIds?.length)f.purchases=f.purchases.filter(p=>!memory.retiredPurchaseIds.includes(p.id));
  if(sharedNeeds()&&ctx.inventoryPriority){
   // Reviewers may propose a small supplement. They cannot rewrite the rule
   // roster, sale authority, tier plan or an already named purchase.
   const proposal=structuredClone(f);
   reviewShopFrame(q,c,options,memory,proposal,i>0);
   const extra=proposal.purchases.filter(x=>!f.purchases.some(p=>p.slot===x.slot));
   const requests=options.studentRequests558??(i===0?spare588(q,c,f,ctx.inventoryPriority,memory):[]);
   if(extra.length||requests.length)reviewSupplement558(q,c,f,ctx.inventoryPriority,[...requests,...extra]);
  }else reviewShopFrame(q,c,options,memory,f,i>0);
  f.purchaseCounts={transition:memory.transitionBuys||0,counter:memory.counterBuys||0};
  if(!inputs)inputs=encodeStrategyInputs(o,c,options,ctx.profile);
  f.afterSlots=steps.map(x=>x.slot);frames.push(f);
  onFrame?.(q,f,memory.retainedAcquisitions??[],options.gainLedger?.count,{
   refreshes:options.refreshLedger?.count,transitionBuys:memory.transitionBuys||0,counterBuys:memory.counterBuys||0});
  const next=f.purchases.find(p=>!p.deferMerge);if(!next)break;
  const uid=-881000-i,projection=projectVisibleGain(q,{uid,id:next.chessId,kind:'chess',items:[]},c);
  steps.push({...next,virtualUid:uid,afterFrame:frames.length,merge:projection.projection.autoMergePossible});
  // A merge is a structural event; the native reward must be revealed before
  // asking strategy again. Do not invent its result in subsequent frames.
  if(projection.projection.autoMergePossible)break;
  // Predict the bookkeeping of this known purchase as well as its inventory.
  // Otherwise later frames could spend a one-per-PREP repair allowance twice,
  // even though a fresh strategy call would see that allowance already used.
  if(next.purpose==='transition')memory.transitionBuys=(memory.transitionBuys||0)+1;
  if(next.purpose==='counter')memory.counterBuys=(memory.counterBuys||0)+1;
  if(next.acquire!=='pair')memory.retainedAcquisitions=[...(memory.retainedAcquisitions||[]),{uid,round:o.public.round,purpose:next.purpose}];
  q=projection.observation;
  // Charge only the known quote. Do not project sales, free gains or the next page.
  if(process.env.STRONGHOLD_OPS556==='1')q.own.funds=Math.max(0,q.own.funds-next.price);
  q.own.shop={...q.own.shop,slots:q.own.shop.slots.map((s,j)=>j===next.slot?{...s,sold:true}:s)};
 }
 stats.frames=frames.length;stats.elapsedMs=performance.now()-start;
 return validateContract({version:CONTRACT_VERSION,valueScale:VALUE_SCALE,
  id:`${o.public.round}:${o.observationId}`,round:o.public.round,level:o.own.shop.level,
  inputs,frames,steps,stats});
}



