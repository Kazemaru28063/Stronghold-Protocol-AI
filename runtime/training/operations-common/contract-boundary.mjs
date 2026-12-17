import {purchaseAdmission} from './purchase-admission.mjs';
import {cardDemand} from './demand.mjs';

// No route names, strategy evaluation or callbacks cross this boundary.
export function applyAccessBoundary(o,d){
 const tier=d.search.tier,cap=tier<=4?tier:tier-1;
 d.search.maxLevel=Math.min(d.search.maxLevel??6,cap);
 if(o.own.shop.level>=cap||d.holdForStrength)d.search.allowUpgrade=false;
 if(tier>=5||d.holdForStrength){d.search.accessFirst=false;d.search.priorityAccess=null;}
 return d;
}
export function pendingStrategicOffers(o,c,d){
 return o.own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold)return [];
  if(s.kind==='item')return d.items?.some(r=>r.id===s.id&&r.funding==='commitment'&&r.retain)?[slot]:[];
  if(s.kind!=='chess')return [];
  const request=cardDemand(d,c,s.id,slot);
  if(request&&(process.env.STRONGHOLD_NEEDS558==='1'||process.env.STRONGHOLD_OPS558==='1'&&d.stageId?.startsWith('siracusa:chiave-'))){
   const {reason}=purchaseAdmission(o,c,d,s.id);
   if(reason==='completed-copy-target'||reason==='keep-two-separate-prep-end-copies')return [];
  }
  // An optional third copy is reserved by the funded merge plan, if one exists.
  // Only a purchase due in this shop may veto an ordinary refresh here.
  return request&&!request.deferMerge&&request.acquire!=='pair'&&request.purpose!=='bridge-reserve'?[slot]:[];
 });
}
