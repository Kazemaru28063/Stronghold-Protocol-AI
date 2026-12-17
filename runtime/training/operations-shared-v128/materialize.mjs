import {boundStageGoal} from '../operations-alliance/stage-goals-v138.mjs';
import {isBeacon} from '../operations-alliance/beacon-v127.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {maintainContractPairs} from './pair-portfolio.mjs';
import {phoneTarget} from './phone-value.mjs';
import {acquisitionRisk} from './item-risk.mjs';

// Cheap reconciliation of an already inferred plan with real cash/UIDs. This
// function contains no route/model evaluation and cannot invent sale consent.
export function materializeContract(o,c,f,plan,memory,{bought=new Set()}={}){
 const people=assets(o).filter(p=>p.kind==='chess'),live=new Set(people.map(p=>p.uid));
 const sales=f.sales.filter(x=>live.has(x.uid)),protectedSet=new Set(f.protectedUids.filter(uid=>live.has(uid)));
 const known=new Set([...sales.map(x=>x.uid),...protectedSet]);
 for(const p of people)if(!known.has(p.uid)){
  const v=f.cardValues[c.chess[p.id]?.baseId];
  // The shop score was already supplied before this economic purchase. New
  // unknown/random cards invalidate upstream; useful planned buys stay kept.
  const bank=memory.bankAcquisitions?.some(x=>x.uid===p.uid&&x.round===o.public.round);
  if(v&&(v.useValue===0||bank)&&!p.items?.length)sales.push({uid:p.uid,id:p.id,baseId:c.chess[p.id]?.baseId,loss:0,cumulativeLoss:0,order:sales.length,economicBody:true,reason:'previously-scored-economic-body'});
  else protectedSet.add(p.uid);
 }
 const visible=f.purchases.filter(p=>!bought.has(p.slot)&&o.own.shop.slots[p.slot]?.id===p.chessId&&!o.own.shop.slots[p.slot]?.sold);
 const next=plan.steps.find(s=>!bought.has(s.slot)&&o.own.shop.slots[s.slot]?.id===s.chessId&&!o.own.shop.slots[s.slot]?.sold);
 const request=next&&visible.find(x=>x.slot===next.slot&&x.chessId===next.chessId);
 // Already scored alternatives may be purchased out of the recommended
 // order. A deferred third copy remains visible for freeze/upgrade planning.
 // Future-only requests (not in this frame) cannot be bought early.
 const cards=visible.filter(p=>p.deferMerge||plan.steps.some(s=>s.slot===p.slot&&s.chessId===p.chessId)).map(p=>({...p,urgency:p.urgencyLabel,strategicValue:p.value,strategicUrgency:p.urgency,funding:'commitment'}));
 const groups=normalGroups(o,c),unitValues=f.unitValues.filter(x=>live.has(x.uid));
 const d={version:'stronghold.operations.demand/2',contractVersion:plan.version,stageId:f.stageId,refreshControl:f.refreshControl,holdForStrength:f.holdForStrength,
  inputEncoding:{version:plan.inputs?.version,catalogFingerprint:plan.inputs?.catalogFingerprint,unitRows:plan.inputs?.units?.length||0,enemyRows:plan.inputs?.enemies?.length||0,learnedScorer:false},
  search:{...structuredClone(f.search),bridgeIds:[...groups.keys()].filter(id=>f.cardValues[id]?.investment),growthIds:Object.entries(f.cardValues).filter(([,v])=>v.production).map(([id])=>id)},
  cards,items:structuredClone(f.items||[]),repair:f.repair,phoneOutcomes:f.phoneOutcomes,equipmentPolicy:f.equipmentPolicy,
  cardValues:f.cardValues,unitValues,saleValues:sales,protectedUids:[...protectedSet],reward:f.reward,personalChoice:f.personalChoice,equipment:f.equipment,
  selectedUids:f.selectedUids.filter(uid=>live.has(uid)),assessment:f.assessment,afterPurchases:plan.frames.at(-1).afterPurchases,
  economy:{...structuredClone(f.economy),disposableUids:sales.map(x=>x.uid),coreSaleUids:[],upgradeSaleUids:[],protectedStructureUids:[...protectedSet],releaseToTeamUids:(f.economy.releaseToTeamUids||[]).filter(uid=>sales.some(x=>x.uid===uid)),releasePairUids:[],saleValues:sales},
  explanation:f.explanation,constructionProgress:f.constructionProgress};
 // Later-only needs remain behind their predecessor's hypothetical frame.
 d.purchaseSequence=plan.steps.filter(s=>!bought.has(s.slot)).map(s=>({slot:s.slot,id:s.id,value:s.value,urgency:s.urgency}));
 d.economy.reserveCash=Math.max(d.economy.reserveCash||0,plan.steps.filter(s=>!bought.has(s.slot)&&s.slot!==request?.slot&&!o.own.shop.slots[s.slot]?.sold).reduce((n,s)=>n+(o.own.shop.slots[s.slot]?.price||0),0));
 d.search.investmentBlockedIds=Object.entries(f.cardValues).filter(([,v])=>!v.investment).map(([id])=>id);
 boundStageGoal(o,d);
 maintainContractPairs(o,c,d,memory);
 // A cached first purchase may leave another identical shop slot visible.
 // Holding the approved Beacon satisfies the request without another model call.
 if(assets(o).some(p=>p.kind==='item'&&isBeacon(c.items[p.id])))d.items=d.items.filter(x=>x.purpose!=='beacon-key-access');
 // Reprice economic acquisition items after the pair portfolio is known.
 // No roster callback or second strategy inference crosses this boundary.
 const phoneNames=new Set(['简易通讯机','寻呼模块']);
 d.items=d.items.filter(x=>!phoneNames.has(c.items[x.id]?.name));
 if(!assets(o).some(p=>p.kind==='item'&&phoneNames.has(c.items[p.id]?.name)))for(const s of o.own.shop.slots){
  const r=c.items[s?.id];if(!s||s.sold||!phoneNames.has(r?.name)||d.equipmentPolicy?.blockedPurchaseIds?.includes(r.id))continue;
  const estimate=phoneTarget(o,c,r,[],{outcomes:d.phoneOutcomes,price:s.price,cardValues:d.cardValues,rewardTier:d.search.rewardTier,forbiddenMergeShopTiers:d.search.forbiddenMergeShopTiers});
  const receiver=people.find(p=>p.uid===estimate.recipient);
  if(estimate.accepted&&receiver&&acquisitionRisk(o,c,d,r,receiver,memory,d.equipmentPolicy).safe)d.items.push({id:r.id,purpose:'key-access-phone',priority:65,recipient:receiver.uid,phoneEstimate:estimate,reason:estimate.reason+'；含当前有效对子碰奖励的机会价值，不承诺命中key'});
 }
 return d;
}


