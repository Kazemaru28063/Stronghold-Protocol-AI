import {assets} from '../operations-cover/identity.mjs';
// Strategy-owned historical judgement; observe only the reached, real frame.
// Never commit retirement from hypothetical future purchase frames.
export function createRetirementLedger(){
 const retired=new Map();
 return {apply(o,c,f){
  // A zero resale cost applies to this inventory only. Never let a previous
  // frame authorize the sale of the last remaining member of a group.
  if(process.env.STRONGHOLD_OPS558==='1')return f;
  const live=assets(o).filter(p=>p.kind==='chess');
  // In-place promotion (e.g. Doctor Projection) retains the native UID but
  // changes the card. A judgement about the old ordinary body cannot retire
  // the newly promoted card; use the strategy's already refreshed judgement.
  for(const p of live)if(retired.has(p.uid)&&retired.get(p.uid).id!==p.id)retired.delete(p.uid);
  for(const s of f.sales||[])if(s.economicBody&&s.loss===0&&s.uid>=0&&live.some(p=>p.uid===s.uid))retired.set(s.uid,{...s});
  for(const p of live){
   const prior=retired.get(p.uid);if(!prior)continue;
   const row={...prior,id:p.id,baseId:c.chess[p.id]?.baseId,loss:0,currentLoss:0,futureLoss:0,canSell:true,economicBody:true,reason:'locked-retired-instance',hasEquipment:!!p.items?.length};
   const index=f.sales.findIndex(s=>s.uid===p.uid);
   if(index>=0)f.sales[index]={...f.sales[index],...row};
   else {const at=f.sales.findIndex(s=>s.loss>0);f.sales.splice(at<0?f.sales.length:at,0,row);}
   f.protectedUids=f.protectedUids.filter(uid=>uid!==p.uid);
   f.unitValues=f.unitValues.filter(s=>s.uid!==p.uid);f.unitValues.push(row);
  }
  let total=0;f.sales=f.sales.map((s,order)=>({...s,order,cumulativeLoss:(total+=s.loss)}));
  return f;
 },observeSale(before,after,action,c){
  if(action?.t!=='g.sell'||!retired.has(action.uid))return false;
  const old=assets(before).find(p=>p.uid===action.uid),live=assets(after);
  if(!old||live.some(p=>p.uid===action.uid))return false;
  // Retiring one physical copy does not ban future copies of its card type.
  // Reacquisition can be liquid banking, a new useful merge, or a changed need.
  // Keep the existing cache invalidation after a retired sale, but no type ban.
  return true;
 },get purchaseExclusions(){return [];},get size(){return retired.size;}};
}
