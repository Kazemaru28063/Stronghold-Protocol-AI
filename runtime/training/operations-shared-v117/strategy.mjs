import {refreshAttention} from './refresh-attention.mjs';
import {refreshDirective} from './refresh-directive.mjs';
import {coreHorizon} from './core-horizon.mjs';
import {refineRoleLifecycle} from './role-lifecycle.mjs';
import {performance} from 'node:perf_hooks';
import {assets} from '../operations-cover/identity.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {buildStrategyDemand} from './strategy-demand.mjs';
import {applyConstructionPlan} from './construction.mjs';
import {equipmentPolicy} from '../operations-shared-v77e/item-risk.mjs';
import {filterRecruitRequests} from '../operations-shared-v77e/recruit-items.mjs';
import {routeLineup} from '../operations-alliance/policy-v117.mjs';
import {CONTRACT_VERSION,VALUE_SCALE,validateContract} from './contract.mjs';
import {compileEquipment} from './strategy-equipment.mjs';
import {makeStrategicUtility} from './strategy-utility.mjs';
import {encodeStrategyInputs} from './strategy-input.mjs';
import {KAZ_HELPERS,kazLayerWeight} from '../operations-alliance/kaz-production-v82i.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {teamPreferences} from '../operations-cover/team-preferences.mjs';

const people=o=>assets(o).filter(p=>p.kind==='chess');
const remove=(o,uid)=>({...o,own:{...o.own,...Object.fromEntries(['board','hand','temp'].map(z=>[z,o.own[z].map(p=>p?.uid===uid?null:p).filter(p=>z!=='board'||p)]))}});
const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>x[k]!==undefined).map(k=>[k,structuredClone(x[k])]));
const searchKeys=['phase','allowUpgrade','allowDeferredBridgePurchase','maxLevel','spendSpecialBeforeUpgrade','refreshPriority','minUsefulPurchasePrice','purchaseReserve','specialRefresh','maxRefreshesPerPrep','allowPaidRefresh','accessFirst','priorityAccess','preferUpgradeOverReserve','forbiddenMergeShopTiers','suppressTriples','accumulation','earlyThree'];
const economyKeys=['allow','allowDeferredReturn','allowHolding','reserveCash','holdBlockedIds','openingCoin','protectedEquipmentSlots','production'];
const criticalIds=new Set(['opening-holder','recovery','anti-air','effective-hit-count','sustained-anti-air','reveal','elemental-recovery']);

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
 refineRoleLifecycle(o,c,ctx,options,memory);
 return ctx;
}
function saleSequence(o,c,ctx,options,stats,utility,recoveryUids=[]){
 const d=ctx.demand,all=people(o),protectedSet=new Set(d.economy.protectedStructureUids||[]);
 const eligible=new Set([...(d.economy.disposableUids||[]),...(d.economy.coreSaleUids||[]),...(d.economy.upgradeSaleUids||[]),...recoveryUids]);
 // A strategy-authorized release remains authorized irrespective of whether
 // operations later uses it for a purchase, upgrade or a capacity shortage.
 // Pair option value is intentionally not part of strategic role usefulness.
 for(const p of all)if(p.uid<0)protectedSet.add(p.uid);
 const valueRows=all.map(p=>{
  const economicBody=d.economy.economicBodyUids?.includes(p.uid);
  const canSell=eligible.has(p.uid)&&!protectedSet.has(p.uid),selected=ctx.best.selectedUids.includes(p.uid);
  // Kept units never compete with purchases for funding, so do not run an
  // expensive remove-and-reselect for them. Their useful/protected flag is
  // exact strategy consent; the displayed magnitude is a labelled role proxy.
  const role=ctx.best.roles.find(x=>x.uid===p.uid)||{};
  let loss=selected?Math.max(1,(role.ground||0)+(role.air||0)+(role.tank||0)+(role.regen||0)+(role.control||0)):1,currentLoss=loss,futureLoss=0,extraCritical=[];
  if(canSell){stats.rosterEvaluations++;const q=remove(o,p.uid),after=ctx.evaluate(q);loss=Math.max(0,utility.total(o,ctx.best)-utility.total(q,after));currentLoss=Math.max(0,ctx.best.currentScore-after.currentScore);futureLoss=Math.max(0,ctx.best.futureScore-after.futureScore);extraCritical=after.unmetNeeds.filter(n=>criticalIds.has(n.id)&&!ctx.best.unmetNeeds.some(x=>x.id===n.id)).map(n=>n.id);}
  if(economicBody){loss=0;futureLoss=0;}
  return{economicBody,uid:p.uid,id:p.id,baseId:c.chess[p.id]?.baseId,loss,currentLoss,futureLoss,selected,canSell,extraCritical,valuation:canSell?'roster-removal':'protected-role-proxy'};
 });
 const candidates=valueRows.filter(v=>v.canSell).sort((a,b)=>a.loss-b.loss||a.uid-b.uid),sales=[];
 let q=o,best=ctx.best,cumulativeLoss=0;
 for(const row of candidates){
  const p=people(q).find(p=>p.uid===row.uid);if(!p)continue;
  // Never use a hypothetical future purchase to justify selling the last
  // currently owned deployment body or the strategy's fixed protected units.
  if(people(q).length<=1)break;
  const after=remove(q,p.uid);stats.rosterEvaluations++;
  const next=ctx.evaluate(after),sequenceLoss=row.economicBody?0:Math.max(0,utility.total(q,best)-utility.total(after,next));
  // Operations may skip an earlier sale. Retain both estimates and quote the
  // conservative one instead of assuming that an unsold predecessor vanished.
  const standaloneLoss=row.loss,loss=Math.max(standaloneLoss,sequenceLoss);
  cumulativeLoss+=loss;
  sales.push({...row,loss,standaloneLoss,sequenceLoss,cumulativeLoss,order:sales.length,reason:'strategy-cumulative-removal',hasEquipment:!!p.items?.length});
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
  return[{...r,slot,chessId:s.id,price:s.price,value,valueParts:{rosterGain,constructionGain},urgency,urgencyLabel:r.urgency||'normal',suggestedOrder:0}];
 // Recommendation and magnitude answer different questions. Preserve the
 // teacher's construction order (key/member/repair), then prefer the cheaper
 // equivalent route. A large immediate roster delta must not silently turn a
 // useful but expensive substitute into the next construction objective.
 // The common marginal value remains the consent budget for liquidation.
 }).sort((a,b)=>b.urgency-a.urgency||(b.priority||0)-(a.priority||0)||a.price-b.price||b.value-a.value||a.slot-b.slot).map((x,i)=>({...x,suggestedOrder:i}));
}
function compileFrame(o,c,ctx,options,memory,stats){
 const d=ctx.demand,utility=makeStrategicUtility(c,ctx),purchases=purchaseRequests(o,c,ctx,stats,utility),equipment=compileEquipment(o,c,ctx,options,stats);
 const horizon=coreHorizon(o,c,ctx.profile,options,d);
 for(const p of purchases)p.currentCore=horizon.currentCorePending&&ctx.profile.targets.some(r=>r.baseId===p.id&&r.tier<=o.own.shop.level);
 const sales=saleSequence(o,c,ctx,options,stats,utility,equipment.actions.filter(a=>a.recovery&&a.action.t==='g.sell').map(a=>a.action.uid));
 // A third copy with a deliberately deferred reward is still wanted, but it
 // must not terminate the predicted ordinary-buy sequence. Keep its request
 // visible to the economic planner while predicting other useful purchases.
 const groups=normalGroups(o,c),rewardTier=Math.min(6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
 const wantedRewardTier=horizon.nextCoreTier||nextRewardTier(o,c,d);
 for(const p of purchases){
  p.causesMerge=!c.chess[p.chessId]?.isGolden&&(groups.get(p.id)||[]).length+1>=(c.config.economy.mergeCountOverrides?.[p.id]||c.config.economy.mergeCount||3);
  const starterMerge=p.currentCore&&['siracusa','sargon'].includes(options.route);
  p.deferMerge=p.causesMerge&&p.urgencyLabel!=='now'&&(d.search.forbiddenMergeShopTiers?.includes(o.own.shop.level)||!starterMerge&&wantedRewardTier>rewardTier&&p.allowDeferredMerge!==false);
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
  const onField=owned.some(p=>p.selected&&!p.economicBody),home=!!ctx.profile.homeId&&r.bonds.includes(ctx.profile.homeId);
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
  const investment=!blocked.has(r.baseId)&&!competingSkadi&&(useful||home&&owned.length>0||side||repeat.has(r.canonicalFullName)||completeUsefulPair||helperInvestment);
  values[r.baseId]={useValue:useful||onField?Math.max(request?.value||0,owned.reduce((s,p)=>Math.max(s,p.loss),0),old?.priority/10||0,1):0,
   investment,investmentReason:blocked.has(r.baseId)?'retired':competingSkadi?'teammate-aegir-first-copy-kept':helperInvestment?'active-production-recipient':continuingBridge?'committed-visible-merge':completeUsefulPair?'visible-useful-merge':useful?'strategy-needed':home&&owned.length?'held-home':side?'fielded-preferred-side':repeat.has(r.canonicalFullName)?'repeat-producer':'none',production:growth.has(r.baseId)||repeat.has(r.canonicalFullName)||helperInvestment,
   retain:targets.has(r.baseId)||repeat.has(r.canonicalFullName),purpose:old?.purpose||'none'};
 }
 const currentAvailable=(d.search.targetIds||[]).some(id=>c.chess[id]?.tier<=o.own.shop.level);
 const fallbackAvailable=(d.search.fallbackTargetIds||[]).some(id=>c.chess[id]?.tier<=o.own.shop.level);
 let refreshControl=refreshDirective(o,{...d,search:{...d.search,currentAccess:currentAvailable}},memory);
 // Explicit fixture/experiment override, still subject to real economic gates.
 if([-1,0,1].includes(options.refreshControlOverride))refreshControl=options.refreshControlOverride;
 const search=pick(d.search,searchKeys);
 Object.assign(search,{currentCoreTier:horizon.currentCoreTier,currentCorePending:horizon.currentCorePending,nextCoreTier:horizon.nextCoreTier,coreSearchMode:horizon.coreSearchMode});
 search.tier=d.search.tier;search.currentAccess=currentAvailable;search.fallbackAccess=fallbackAvailable;
 search.rewardTier=wantedRewardTier;
 // One numeric next key tier; the separate current search access booleans
 // express a route's directed/free refresh channel, not target identities.
 search.goalUrgency=d.search.phase==='seek-key'?7:5;
 const futureKind=d.search.allowUpgrade&&d.search.tier>o.own.shop.level?'access':d.search.phase==='build-bridge'?'bridge':'stay';
 const reward=compileReward(o,c,ctx,stats);
 const economy=pick(d.economy,economyKeys);
 economy.reservePolicy={enabled:true,preferOpeningCoin:options.tempoK>=.5||!!d.economy.openingCoin,
  deadline:d.equipmentPolicy.deadline,accessPending:!!d.search.allowUpgrade,
  bridgeReady:d.search.phase==='build-bridge'&&!!ctx.profile.bridgeMode,retainEconomicPairs:true};
 return{attention:refreshAttention(o,c,ctx),nextKeyTier:d.search.tier,holdForStrength:!!d.repair&&!d.repair.delayable||purchases.some(p=>p.urgencyLabel==='now'),refreshControl,search,
  stageId:d.stageId,purchases,...sales,cardValues:values,items:structuredClone(d.items),personalChoice:o.own.personalChoice?{idx:0,reason:'first-visible-fallback'}:null,
  repair:d.repair?structuredClone(d.repair):null,economy,
  phoneOutcomes:structuredClone(d.phoneOutcomes||[]),equipmentPolicy:structuredClone(d.equipmentPolicy),
  equipment,reward,afterPurchases:{kind:futureKind,targetTier:d.search.tier},
  selectedUids:[...ctx.best.selectedUids],assessment:ctx.best,
  explanation:structuredClone(d.explanation),constructionProgress:structuredClone(d.constructionProgress||null)};
}
function ordinaryHelperCopies(owned,c){return owned.reduce((n,p)=>n+(c.chess[p.id]?.isGolden?3:1),0);}
function compileReward(o,c,ctx,stats){
 const offer=o.own.shop.rewardOffer;if(!offer)return null;
 const targets=new Set(ctx.demand.search.rewardTargetIds||ctx.demand.search.targetIds),outcomes=new Map((ctx.demand.phoneOutcomes||[]).map(x=>[x.id,x.value]));
 const ranked=offer.slots.flatMap((s,idx)=>{
  if(!s||s.sold)return[];const r=c.chess[s.id];if(!r)return[{idx,value:1}];
  stats.rosterEvaluations++;const q=projectVisibleGain(o,{uid:-982000-idx,id:s.id,kind:'chess',items:[]},c).observation;
  const next=ctx.evaluate(q),base=offer.source==='item'?(outcomes.get(r.baseId)||0)*100:targets.has(r.baseId)?100:ctx.demand.cards.some(x=>x.id===r.baseId)?55:0;
  return[{idx,id:s.id,value:base+next.score-ctx.best.score}];
 }).sort((a,b)=>b.value-a.value||a.idx-b.idx);
 return{idx:ranked[0]?.idx??0,ranked,source:offer.source};
}
export function inferStrategy(o,c,options,memory={}){
 const start=performance.now(),stats={routeEvaluations:0,rosterEvaluations:0,modelEvaluations:0,modelCacheHits:0,modelMs:0,frames:0},frames=[],steps=[];
 // Hypothetical construction milestones must NEVER mutate live route memory.
 // Only an actually reached frame is committed by the controller afterward.
 options=structuredClone(options);memory=structuredClone(memory);
 // This cache is private to one strategy call. It cannot leak an old wave,
 // hidden state or a counterfactual purchase into a later real observation.
 const evaluations=new Map(),evaluate=q=>{
  const key=JSON.stringify([q,options]);
  if(evaluations.has(key)){stats.modelCacheHits++;return evaluations.get(key);}
  const begin=performance.now(),result=routeLineup(q,c,options);stats.modelEvaluations++;stats.modelMs+=performance.now()-begin;
  evaluations.set(key,result);return result;
 };
 let q=structuredClone(o),ctx=null,inputs=null;
 for(let i=0;i<=o.own.shop.slots.length;i++){
  ctx=context(q,c,options,memory,stats,evaluate);const f=compileFrame(q,c,ctx,options,memory,stats);
  f.purchaseCounts={transition:memory.transitionBuys||0,counter:memory.counterBuys||0};
  if(!inputs)inputs=encodeStrategyInputs(o,c,options,ctx.profile);
  f.afterSlots=steps.map(x=>x.slot);frames.push(f);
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
  q=projection.observation;q.own.shop={...q.own.shop,slots:q.own.shop.slots.map((s,j)=>j===next.slot?{...s,sold:true}:s)};
 }
 stats.frames=frames.length;stats.elapsedMs=performance.now()-start;
 return validateContract({version:CONTRACT_VERSION,valueScale:VALUE_SCALE,
  id:`${o.public.round}:${o.observationId}`,round:o.public.round,level:o.own.shop.level,
  inputs,frames,steps,stats});
}


