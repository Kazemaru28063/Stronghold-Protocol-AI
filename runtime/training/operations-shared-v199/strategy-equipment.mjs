import {assignSide556} from './secondary-556.mjs';
import {advancedEquipment} from './advanced-equipment.mjs';
import {strategicReserveValue} from '../operations-alliance/beacon-v127.mjs';
import {transferChoice} from './transfer-choice.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {ordinaryEquipmentValue,conversionChoices,conversionSlotReserved,equipmentReserveValue} from '../operations-alliance/capacity-v71.mjs';
import {specialEquipmentCandidates,copyCandidates} from '../operations-alliance/equipment-v71.mjs';
import {consumableCandidates} from '../operations-alliance/consumables-v21.mjs';
import {sideConversion,equipmentRecovery} from '../operations-shared-v77e/equipment-recovery.mjs';
import {surplusEquipment} from './surplus-equipment.mjs';
import {projectedEquipment} from './projected-equipment.mjs';

// Equipment recipients are a strategy head. Operations only checks the cached
// recipient remains legal, and chooses WHEN to equip to free storage.
export function compileEquipment(o,c,ctx,options,stats){
 const {best}=ctx,all=assets(o),people=all.filter(p=>p.kind==='chess'),held=all.filter(p=>p.kind==='item');
 const possible=new Map(held.map(it=>[it.id,it]));
 for(const [slot,s]of o.own.shop.slots.entries())if(s&&!s.sold&&s.kind==='item'&&c.items[s.id])possible.set(s.id,possible.get(s.id)||{uid:-887100-slot,id:s.id,kind:'item',items:[]});
 const assignments=[],actions=[],reservedSlots=[],replacements=[];
 const add=(it,uid,value,reason,extra={})=>{if(value>0)assignments.push({itemId:it.id,itemUid:it.uid<0?null:it.uid,targetUid:uid,value,reason,...extra});};
 for(const it of possible.values()){
  const item=c.items[it.id];if(!item||itemFinance(it.id,c))continue;
  const q=it.uid>=0?o:{...o,own:{...o.own,temp:[...o.own.temp,it]}};
  for(const p of people){
   if(p.items.length>=2){
    if(best.selectedUids.includes(p.uid)&&item.itemType==='EQUIP'&&!item.canGiveBond&&!item.giveBondId&&!item.requiresBondId){
     for(const old of p.items.filter(old=>equipmentReserveValue(old,c)<30)){
      const after={...p,items:p.items.filter(x=>x.uid!==old.uid)};
      const gain=ordinaryEquipmentValue(q,c,after,it,{best})-ordinaryEquipmentValue(q,c,after,old,{best});
      if(gain>0)replacements.push({itemId:it.id,itemUid:it.uid<0?null:it.uid,targetUid:p.uid,replaceUid:old.uid,value:gain,reason:'容量紧张：策略指定用较强装备替换较弱装备，保留转职与专属装备'});
     }
    }
    continue;
   }
   if(conversionSlotReserved(q,c,p,it,options))continue;
   const v=ordinaryEquipmentValue(q,c,p,it,{best});if(v>0)add(it,p.uid,v+(best.selectedUids.includes(p.uid)?5:0),'策略按实际属性和技能回转选择装备接收者');
  }
  const specials=projectedEquipment(q,ctx,(native,local)=>specialEquipmentCandidates(native,c,{best:local.best,options,evaluate:local.evaluate}));
  for(const x of specials){
   if(x.action.t==='g.equip'&&x.action.itemUid===it.uid)add(it,x.action.targetUid,x.value,x.reason,{intent:x.equipmentIntent||null});
   else if(it.uid>=0&&x.action.t!=='g.equip')actions.push(x);
  }
  const side=projectedEquipment(q,ctx,(native,local)=>sideConversion(native,c,local.demand,local.best,options));
  if(side?.action.itemUid===it.uid)add(it,side.action.targetUid,25,side.reason,{conversion:true});
 }
 // Commit both halves to the same carrier. A generic stat item must not take
 // the second slot between the two deterministic equipment operations.
 const evaluated=projectedEquipment(o,ctx,(native,local)=>transferChoice(native,c,local));
 const conv=evaluated?null:conversionChoices(o,c,{best,options})[0];
 if(evaluated){
  for(const [i,it] of evaluated.items.entries())add(it,evaluated.targetUid,110-i,'比较转职后阵容：允许备战席输出获得本家身份后替换上场',{conversion:true,transferGain:evaluated.value,wasSelected:evaluated.wasSelected});
  reservedSlots.push({uid:evaluated.targetUid,itemIds:evaluated.items.map(it=>it.id)});
 }
 if(conv){
  const partner=held.find(it=>it.uid!==conv.it.uid&&(c.items[conv.it.id].canGiveBond?c.items[it.id]?.giveBondId===conv.home:c.items[it.id]?.canGiveBond));
  add(conv.it,conv.p.uid,100,'策略指定同一外援完成已有转职组合',{conversion:true});
  if(partner)add(partner,conv.p.uid,99,'完成策略预留的另一半转职装备',{conversion:true});
  reservedSlots.push({uid:conv.p.uid,itemIds:[conv.it.id,...(partner?[partner.id]:[])]});
 }
 const recovery=projectedEquipment(o,ctx,(native,local)=>equipmentRecovery(native,c,local.demand,local.best,options));if(recovery)actions.push({...recovery,value:30,recovery:true});
 actions.push(...projectedEquipment(o,ctx,(native,local)=>copyCandidates(native,c,{best:local.best,evaluate:local.evaluate})),...projectedEquipment(o,ctx,(native,local)=>consumableCandidates(native,c,{best:local.best,options})).filter(x=>!['紧急调度券','简易通讯机','寻呼模块'].includes(x.consumableIntent?.name)));
 // Only rank offered surplus goods here; affordability and spending order are
 // rechecked by operations. No sale is authorized by this item score.
 const rich={...o,own:{...o.own,funds:Math.max(100,o.own.funds)}};
 const surplus=surplusEquipment(rich,c,ctx.demand,best,options);
 const compiled={assignments:assignments.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid),actions:actions.sort((a,b)=>(b.value||0)-(a.value||0)),replacements:replacements.sort((a,b)=>b.value-a.value||a.targetUid-b.targetUid),reservedSlots,
  surplus:surplus?[surplus]:[],reserveValues:Object.fromEntries([...possible.values()].map(it=>[it.id,strategicReserveValue(c.items[it.id],equipmentReserveValue(it,c))]))};
 advancedEquipment(o,c,ctx,options,compiled);
 if(process.env.STRONGHOLD_OPS556==='1')assignSide556(o,c,ctx,compiled);
 return compiled;
}


