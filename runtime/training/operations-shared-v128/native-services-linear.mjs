import {isStrategicConsumable} from '../operations-alliance/beacon-v127.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {bankingDecision} from './banking.mjs';
import {recruitItemService,recruitSearchPurchase,recruitStoragePurchase} from './recruit-items.mjs';

function equipmentAction(o,c,d,{capacity=false}={}){
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item');
 const legal=a=>checkAction(o,a,c).plausible,reserved=new Map((d.equipment?.reservedSlots||[]).map(x=>[x.uid,x.itemIds]));
 for(const row of d.equipment?.assignments||[]){
  const it=loose.find(it=>it.id===row.itemId&&(row.itemUid==null||it.uid===row.itemUid)),p=people.find(p=>p.uid===row.targetUid);
  if(!it||!p||p.items.length>=2||reserved.has(p.uid)&&!reserved.get(p.uid).includes(it.id))continue;
  const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};
  if(legal(action))return{action,reason:row.reason,equipmentPlan:row};
 }
 for(const row of d.equipment?.actions||[]){
  if(row.action.t==='g.sell'&&!d.economy.disposableUids.includes(row.action.uid))continue;
  if(legal(row.action))return row;
 }
 if(!capacity)return null;
 // Temporary storage is logistics, never a new combat recipient decision.
 const carriers=people.filter(p=>d.economy.disposableUids.includes(p.uid)&&p.items.length<2&&!reserved.has(p.uid));
 for(const it of loose){const r=c.items[it.id];if(!r||r.itemType!=='EQUIP'||isStrategicConsumable(r)||itemFinance(it.id,c)||r.params?.damage>0||r.params?.max_hp<0)continue;
  const p=carriers[0];if(p){const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};if(legal(action))return{action,reason:'容量紧张：装备暂存策略允许出售的储备角色，保留回收机会'};}
 }
 for(const row of d.equipment?.replacements||[]){
  const it=loose.find(it=>it.id===row.itemId&&(row.itemUid==null||it.uid===row.itemUid)),p=people.find(p=>p.uid===row.targetUid);
  if(!it||!p||reserved.has(p.uid)||!p.items.some(x=>x.uid===row.replaceUid))continue;
  const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid,replaceUid:row.replaceUid};
  if(legal(action))return{action,reason:row.reason,equipmentPlan:row};
 }
 return null;
}
export function capacityFromContract(o,c,d,{incomingId,allowBoardFill=false}={}){
 if(!d||o.own.hand.some(p=>!p)&&!o.own.temp.some(Boolean))return null;
 const equipment=equipmentAction(o,c,d,{capacity:true});if(equipment)return equipment;
 const all=assets(o),reserved=new Set(d.economy.protectedStructureUids);
 all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===incomingId).forEach(p=>reserved.add(p.uid));
 const candidates=d.saleValues.flatMap(s=>{const p=all.find(p=>p.uid===s.uid);return p&&['hand','temp'].includes(p.zone)&&!p.items?.length&&!reserved.has(p.uid)?[{s,p}]:[];})
  .sort((a,b)=>Number(!!a.p.items?.length)-Number(!!b.p.items?.length)||a.s.order-b.s.order);
 for(const {s,p}of candidates){const action={t:'g.sell',uid:p.uid};if(checkAction(o,action,c).plausible)return{action,reason:'满席：按策略允许出售顺序释放容量，优先无装备储备',saleConsent:s};}
 // The cheap PREP filler can still have a retired card on the board while
 // its selected replacement waits in hand. Selling that explicitly released
 // zero-loss body lets the normal fillBoard callback deploy a hand unit and
 // release a slot; its old location must not turn it into an unsellable core.
 const selected=new Set(d.selectedUids||[]);
 if(allowBoardFill&&all.some(p=>p.kind==='chess'&&['hand','temp'].includes(p.zone)&&selected.has(p.uid))){
  for(const s of d.saleValues){const p=all.find(p=>p.uid===s.uid);
   if(!p||p.zone!=='board'||selected.has(p.uid)||reserved.has(p.uid)||p.items?.length||s.loss>0)continue;
   const action={t:'g.sell',uid:p.uid};if(checkAction(o,action,c).plausible)return{action,reason:'满席：出售策略已弃用的零损失场上占位，随后常规补位腾出备战席',saleConsent:s,capacityViaBoardFill:true};
  }
 }
 // A cash item can release a bench slot without selling a protected core.
 // This is a last-resort capacity expense, not normal end-of-round cashing.
 const coins=all.filter(p=>p.kind==='item'&&['hand','temp'].includes(p.zone)&&itemFinance(p.id,c)?.kind==='cash'&&itemFinance(p.id,c).min>0)
  .sort((a,b)=>itemFinance(a.id,c).min-itemFinance(b.id,c).min||a.uid-b.uid);
 for(const coin of coins)for(const p of all.filter(p=>p.kind==='chess'&&p.items.length<2)){
  const action={t:'g.equip',itemUid:coin.uid,targetUid:p.uid};
  if(checkAction(o,action,c).plausible)return{action,reason:'满席且无获准出售角色：兑现最小金币腾位，保留核心与装备',capacityCash:itemFinance(coin.id,c).min};
 }
 const everyoneFull=all.filter(p=>p.kind==='chess').every(p=>p.items.length>=2);
 if(everyoneFull){const it=all.filter(p=>p.kind==='item'&&!isStrategicConsumable(c.items[p.id])&&!itemFinance(p.id,c)&&(d.equipment?.reserveValues[p.id]??30)<30).sort((a,b)=>(d.equipment.reserveValues[a.id]||0)-(d.equipment.reserveValues[b.id]||0))[0];
  if(it&&checkAction(o,{t:'g.destroy',uid:it.uid},c).plausible)return{action:{t:'g.destroy',uid:it.uid},reason:'全部装备槽已满且无合法出售：舍弃最低保留价值的普通装备'};
 }
 return null;
}
export function nativeServicesLinear(o,c,d,decision){
 const wrap=(action,reason,extra={})=>({...decision,action,reason,requestedAction:undefined,unsupported:undefined,economic:undefined,purchaseRequest:undefined,funding:undefined,completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,...extra});
 if(decision.state.trade)return decision;
 if(o.own.personalChoice)return wrap({t:'g.choice',idx:d.personalChoice?.idx??0,choiceId:o.own.personalChoice.id},'执行策略对已揭示个人选项的选择');
 if(o.own.shop.rewardOffer){
  const idx=d.reward?.idx;if(idx==null)return wrap(null,'missing-strategy-reward-choice');
  const action={t:'g.reward',idx};if(checkAction(o,action,c).plausible)return wrap(action,'执行策略对已揭示奖励的选择',decision.state.recruitChoice?{acquisitionIntent:decision.state.recruitChoice}:{});
  const fix=capacityFromContract(o,c,d,{incomingId:c.chess[o.own.shop.rewardOffer.slots[idx]?.id]?.baseId,allowBoardFill:true});return fix?wrap(fix.action,fix.reason):wrap(null,'reward-capacity-unresolved',{requestedAction:action});
 }
 if(decision.legality?.reason==='HAND_FULL'){
  const s=decision.requestedAction?.t==='g.buy'?o.own.shop.slots[decision.requestedAction.slot]:null;
  const fix=capacityFromContract(o,c,d,{incomingId:c.chess[s?.id]?.baseId,allowBoardFill:true});return fix?wrap(fix.action,fix.reason):decision;
 }
 const ctx={best:d.assessment,profile:{repeatNames:[]},options:{}};
 const recruit=recruitItemService(o,c,d,decision,ctx);if(recruit)return wrap(recruit.action,recruit.reason,recruit);
 const recruitBuy=recruitSearchPurchase(o,c,d,decision,ctx);if(recruitBuy)return wrap(recruitBuy.action,recruitBuy.reason,recruitBuy);
 const all=assets(o),safe=all.filter(p=>p.kind==='chess'&&p.items.length<2);
 for(const it of all.filter(p=>p.kind==='item')){const f=itemFinance(it.id,c),p=safe.find(p=>!d.equipment?.reservedSlots?.some(x=>x.uid===p.uid));
  if(f&&f.kind!=='cash'&&p)return wrap({t:'g.equip',itemUid:it.uid,targetUid:p.uid},'运营立即启用已买收入玩偶；收入只计下回合');
 }
 // Defer combat allocation until the known financial series has finished.
 if(!decision.action||decision.action.t==='g.freeze'){const equip=equipmentAction(o,c,d);if(equip)return wrap(equip.action,equip.reason,equip);}
 // An explicitly approved zero-price Beacon action may precede the next
 // blind refresh. No model call here: only resolve the cached held item UID.
 if(['g.refresh','g.freeze'].includes(decision.action?.t)){
  const rows=(d.equipment?.assignments||[]).filter(x=>x.beacon);
  if(rows.length){const use=equipmentAction(o,c,{...d,equipment:{...d.equipment,assignments:rows,actions:[],replacements:[]}});if(use)return wrap(use.action,use.reason,use);}
 }
 const bank=bankingDecision(o,c,d,decision);if(bank)return wrap(bank.action,bank.reason,{economic:bank.economic});
 const reserve=recruitStoragePurchase(o,c,d,decision,ctx);if(reserve)return wrap(reserve.action,reserve.reason,reserve);
 // Exhausting the planner's action list is not itself purchase consent.
 // Never let a fallback spend the budget reserved for a frozen acquisition,
 // and require the strategy's explicit purchase admission (not equip utility).
 if(!decision.action&&!decision.requestedAction&&!decision.acquisitionGoal&&!decision.state.bridge)
  for(const x of d.equipment?.surplus||[])if(x.purchaseApproval&&checkAction(o,x.action,c).plausible)return wrap(x.action,x.reason,{itemPurchaseIntent:x.purchaseApproval});
 return decision;
}


