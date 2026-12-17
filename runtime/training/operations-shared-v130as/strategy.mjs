import {createStrategyInference} from '../operations-common/strategy-inference.mjs';
import {strategyTransactions} from '../operations-common/strategy-transactions.mjs';
const {saleSequence,purchaseRequests}=strategyTransactions({"counterReserve": true, "capacityRelease": true, "instanceEconomy": true, "purchaseCounter": false});
import {releaseSurplusRoles} from '../operations-common/surplus-roles.mjs';
import {applyStageGoals} from '../operations-alliance/stage-goals-v138.mjs';
import {compileBeaconPlan,rankBeaconReward} from '../operations-alliance/beacon-v127.mjs';
import {refreshAttention} from './refresh-attention.mjs';
import {refreshDirective} from './refresh-directive.mjs';
import {coreHorizon} from './core-horizon.mjs';
import {refineRoleLifecycle} from './role-lifecycle.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {chessFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {buildStrategyDemand} from './strategy-demand.mjs';
import {applyConstructionPlan} from './construction.mjs';
import {equipmentPolicy} from '../operations-shared-v77e/item-risk.mjs';
import {filterRecruitRequests} from '../operations-shared-v77e/recruit-items.mjs';
import {routeLineup} from '../operations-alliance/policy-v129as.mjs';
import {CONTRACT_VERSION,VALUE_SCALE,validateContract} from './contract.mjs';
import {compileEquipment} from './strategy-equipment.mjs';
import {makeStrategicUtility} from './strategy-utility.mjs';
import {encodeStrategyInputs} from './strategy-input.mjs';
import {KAZ_HELPERS,kazLayerWeight} from '../operations-alliance/kaz-production-v82i.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {teamPreferences,competitionFor} from '../operations-cover/team-preferences.mjs';

const people=o=>assets(o).filter(p=>p.kind==='chess');
const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>x[k]!==undefined).map(k=>[k,structuredClone(x[k])]));
const searchKeys=['phase','allowUpgrade','allowDeferredBridgePurchase','maxLevel','spendSpecialBeforeUpgrade','refreshPriority','minUsefulPurchasePrice','purchaseReserve','specialRefresh','allowPaidRefresh','accessFirst','priorityAccess','preferUpgradeOverReserve','forbiddenMergeShopTiers','suppressTriples','accumulation','earlyThree','accessBudget','accessContinuation','siracusaFiveGate'];
const economyKeys=['allow','allowDeferredReturn','allowHolding','reserveCash','holdBlockedIds','openingCoin','protectedEquipmentSlots','production'];

export function upgradeHold209(d,purchases){return !!d.holdForStrength||!!d.repair&&!d.repair.delayable||purchases.some(p=>p.urgencyLabel==='now');}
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
 refineRoleLifecycle(o,c,ctx,options,memory);applyStageGoals(o,c,ctx,options,memory);
 releaseSurplusRoles(o,c,ctx,options,memory);
 return ctx;
}
function compileFrame(o,c,ctx,options,memory,stats){
 const d=ctx.demand,utility=makeStrategicUtility(c,ctx),purchases=purchaseRequests(o,c,ctx,stats,utility),equipment=compileEquipment(o,c,ctx,options,stats);
 const horizon=coreHorizon(o,c,ctx.profile,options,d);
 for(const p of purchases)p.currentCore=horizon.currentCorePending&&ctx.profile.targets.some(r=>r.baseId===p.id&&r.tier<=o.own.shop.level);
 const sales=saleSequence(o,c,ctx,options,stats,utility,equipment.actions.filter(a=>a.recovery&&a.action.t==='g.sell').map(a=>a.action.uid));
 const beacon=compileBeaconPlan(o,c,ctx,options,{sales:sales.sales,memory});
 equipment.assignments.push(...beacon.assignments);equipment.assignments.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid);
 Object.assign(equipment.reserveValues,beacon.reserveValues);equipment.beacon=beacon;
 if(beacon.protectUids.length){const keep=new Set(beacon.protectUids);sales.sales=sales.sales.filter(x=>!keep.has(x.uid));sales.protectedUids=[...new Set([...sales.protectedUids,...keep])];}
 // A third copy with a deliberately deferred reward is still wanted, but it
 // must not terminate the predicted ordinary-buy sequence. Keep its request
 // visible to the economic planner while predicting other useful purchases.
 const groups=normalGroups(o,c),rewardTier=Math.min(6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset??1));
 const wantedRewardTier=d.explanation?.goal138?.tier||horizon.nextCoreTier||nextRewardTier(o,c,d);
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
 const holdForStrength=upgradeHold209(d,purchases);
 if(holdForStrength){search.allowUpgrade=false;search.accessFirst=false;search.priorityAccess=null;}
 const futureKind=search.allowUpgrade&&d.search.tier>o.own.shop.level?'access':d.search.phase==='build-bridge'?'bridge':'stay';
 const reward=compileReward(o,c,ctx,stats);
 const economy=pick(d.economy,economyKeys);
 economy.reservePolicy={enabled:true,preferOpeningCoin:options.tempoK>=.5||!!d.economy.openingCoin,
  deadline:d.equipmentPolicy.deadline,accessPending:!!search.allowUpgrade,
  bridgeReady:d.search.phase==='build-bridge'&&!!ctx.profile.bridgeMode,retainEconomicPairs:true};
 return{attention:refreshAttention(o,c,ctx),nextKeyTier:d.search.tier,holdForStrength,refreshControl,search,
  stageId:d.stageId,purchases,...sales,cardValues:values,items:structuredClone([...d.items,...beacon.purchases]),personalChoice:o.own.personalChoice?{idx:0,reason:'first-visible-fallback'}:null,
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
 let ranked=offer.slots.flatMap((s,idx)=>{
  if(!s||s.sold)return[];const r=c.chess[s.id];if(!r)return[{idx,value:1}];
  stats.rosterEvaluations++;const q=projectVisibleGain(o,{uid:-982000-idx,id:s.id,kind:'chess',items:[]},c).observation;
  const next=ctx.evaluate(q),base=offer.source==='item'?(outcomes.get(r.baseId)||0)*100:targets.has(r.baseId)?100:ctx.demand.cards.some(x=>x.id===r.baseId)?55:0;
  const foreignCore=r.bonds.some(b=>c.bonds[b]?.isCore&&b!==ctx.profile.homeId),contest=competitionFor({id:s.id},o,c)*(ctx.options.competitionWeight??.65),foreignCost=foreignCore&&!r.bonds.includes(ctx.profile.homeId)?1:0;
  const investorNames=new Set(people(o).filter(p=>pieceBonds(p,c).includes('investShip')).map(p=>c.chess[p.id]?.canonicalFullName));
  const firstInvestor=ctx.options.route==='siracusa'&&ctx.options.tempoK>=.5&&r.tier===5&&r.bonds.includes('investShip')&&investorNames.size<3&&!investorNames.has(r.canonicalFullName)?125:0;
  return[{idx,id:s.id,value:base+firstInvestor+next.score-ctx.best.score-contest-foreignCost,rosterGain:next.score-ctx.best.score,firstInvestor,competitionCost:contest,foreignCoreCost:foreignCost}];
 }).sort((a,b)=>b.value-a.value||a.idx-b.idx);
 ranked=rankBeaconReward(o,c,ctx,ranked);
 return{idx:ranked[0]?.idx??0,ranked,source:offer.source};
}
export const inferStrategy=createStrategyInference({context,compileFrame,routeLineup,encodeStrategyInputs,CONTRACT_VERSION,VALUE_SCALE,validateContract,legacyRetiredPurchaseFilter:true});
