import {assets} from './identity.mjs';
import {routeName} from './routes.mjs';
import {pieceBonds} from './membership.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {reservedHammer,disposableCarrier,ordinaryEquipmentValue,conversionChoices,conversionSlotReserved} from './capacity-v71.mjs';
const name=(p,c)=>c.chess[p.id]?.canonicalFullName;
const clone=(o)=>structuredClone(o);
function hitRate(p,c){const r=c.chess[p.id],s=r.skill||{},bb=s.bb||{},multi=Math.min(5,bb['attack@max_target']||r.trait?.bb?.['attack@max_target']||1);if(r.subProfessionId==='bard'||r.profession==='MEDIC'||r.subProfessionId==='dollkeeper')return 0;return(r.stats?.aspd||100)/100/Math.max(.3,r.stats?.bat||1.6)*Math.sqrt(multi)*(name(p,c)==='空弦'?1.5:1);}
function utility(o,c,p,it,{best,options}){
 const r=c.chess[p.id],item=c.items[it.id],route=routeName(o,options),selected=best.selectedUids.includes(p.uid);
 if(!selected)return 0;
 if(conversionSlotReserved(o,c,p,it,options))return 0;
 if(item.name==='源石溶剂'&&route==='kazimierz'&&name(p,c)==='砾')return p.items.some(x=>c.items[x.id]?.name==='源石溶剂')?0:7;
 if(/博士投影/.test(item.name))return r.isGolden?0:2+(best.roles.find(x=>x.uid===p.uid)?.ground||0)*2+(name(p,c)==='锡人'?3:0);
 if(/不融冰/.test(item.name))return hitRate(p,c)*(route==='kjerag'?2.5:1)+(route==='kjerag'&&name(p,c)==='空弦'?3:0);
 if(/灼燃维式重锤/.test(item.name))return name(p,c)==='烛煌'?10+(best.roles.find(x=>x.uid===p.uid)?.ground||0)*1.5:0;
 return ordinaryEquipmentValue(o,c,p,it,{best});
}
export function specialEquipmentCandidates(o,c,{best,options={},evaluate}){
 const all=assets(o),loose=all.filter(p=>p.kind==='item'&&c.items[p.id]?.itemType==='EQUIP'),pieces=all.filter(p=>p.kind==='chess'&&c.chess[p.id]),out=[];
 // A conversion is one two-slot transaction. Prefer an existing half-pair;
 // after the first ordinary equip the next observation completes that carrier.
 const conversion=conversionChoices(o,c,{best,options})[0];
 if(conversion){const {p,it,value,complete,home}=conversion,action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};if(checkAction(o,action,c).plausible)return[{action,value:12+value,reason:complete?'完成同一外援的转职球与本家装备，兑现阵营身份':'为有效外援保留完整两槽，开始已持有的转职球与本家装备组合',equipmentIntent:{item:it.id,target:p.uid,route:routeName(o,options),conversionHome:home,completesPair:complete,predictedUtility:value}}];}
 for(const it of loose){const item=c.items[it.id];if(!item.canGiveBond&&!item.giveBondId&&!(item.params?.sp_each_person>0)&&!/^chess_item_6_07_e_[ab]$/.test(it.id)&&!/博士投影|源石溶剂|灼燃维式重锤/.test(item.name))continue;
  const targets=pieces.filter(p=>p.items.length<2).map(p=>({p,value:utility(o,c,p,it,{best,options})})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
  for(const {p,value}of targets.slice(0,2)){const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};if(!checkAction(o,action,c).plausible)continue;
   out.push({action,value:5+value,reason:'实际装备分配：'+item.name+'交给'+name(p,c)+'，核算转职组合、攻击频率与缺失等阶',equipmentIntent:{item:it.id,target:p.uid,route:routeName(o,options),predictedUtility:value,instantMembership:item.canGiveBond||item.giveBondId?pieceBonds({...p,items:[...p.items,it]},c):null}});
  }
 }
 // Selling is the human operation for recovering worn gear. Offer it only
 // when a legal, owned replacement exists and the field loss is bounded.
 const route=routeName(o,options);
 const hammerTarget=pieces.find(p=>name(p,c)==='烛煌'&&best.selectedUids.includes(p.uid)&&p.items.length<2);
 if(hammerTarget)for(const old of pieces.filter(p=>p.uid!==hammerTarget.uid&&p.items.some(it=>reservedHammer(it,c))&&disposableCarrier(o,c,p,best,options))){
  const action={t:'g.sell',uid:old.uid};if(checkAction(o,action,c).plausible)out.push({action,value:12,reason:'烛煌已到手：出售临时储备载体回收重锤，下一步按原生装备动作交给烛煌',equipmentIntent:{recoverFrom:old.uid,target:hammerTarget.uid,returnedItems:old.items.map(it=>it.id)}});
 }
 if(route==='kjerag'&&evaluate){for(const old of pieces.filter(p=>p.items.some(i=>/不融冰/.test(c.items[i.id]?.name)))){
  const target=pieces.filter(p=>p.uid!==old.uid&&p.items.length===0&&best.selectedUids.includes(p.uid)&&hitRate(p,c)>hitRate(old,c)*1.7).sort((a,b)=>hitRate(b,c)-hitRate(a,c))[0];
  if(!target||!checkAction(o,{t:'g.sell',uid:old.uid},c).plausible)continue;
  const q=clone(o);for(const z of ['board','hand','temp'])q.own[z]=q.own[z].map(p=>p?.uid===old.uid?null:p).filter((p,i)=>z==='board'?p:true);const after=evaluate(q),loss=best.currentScore-after.currentScore;
  if(loss<2)out.push({action:{t:'g.sell',uid:old.uid},value:2+hitRate(target,c)-hitRate(old,c)-Math.max(0,loss),reason:'出售过渡挂冰者回收装备，已有更高频出场启动器可承接',equipmentIntent:{recoverFrom:old.uid,target:target.uid,returnedItems:old.items.map(i=>i.id),lostCurrentScore:loss}});
 }}
 return out;
}
export function copyCandidates(o,c,{best,evaluate}){
 const all=assets(o),out=[];for(const it of all.filter(p=>p.kind==='item'&&p.id==='chess_item_6_02_m'))for(const p of o.own.board.filter(p=>p.kind==='chess'&&c.chess[p.id])){
  const r=c.chess[p.id],tin=r.canonicalFullName==='锡人'&&r.isGolden,value=(best.roles.find(x=>x.uid===p.uid)?.ground||0)+(best.roles.find(x=>x.uid===p.uid)?.tank||0)+(best.roles.find(x=>x.uid===p.uid)?.regen||0);
  if(value<.5)continue;for(const dir of ['RIGHT','DOWN','LEFT','UP']){const action={t:'g.art',itemUid:it.uid,row:p.row,col:p.col,dir};if(checkAction(o,action,c).plausible)out.push({action,value:10+value*2+(tin?5:0)+p.items.length,reason:'夕画卷复制实际有效角色；优先已装备精锐锡人，也允许坦奶控制救场',copyTarget:p.uid});}
 }return out;
}
export function shopItemValue(o,c,itemId,context){const item=c.items[itemId];if(!item)return 0;const best=context.best,options=context.options||{};
 // Only the actually offered item is added; its counterpart must already be
 // owned, with enough slots on the same useful carrier.
 const uid=-987171,q=clone(o);q.own.temp=[...(q.own.temp||[]),{uid,id:itemId,kind:'item',items:[]}];
 const conversion=conversionChoices(q,c,{best,options}).filter(x=>x.it.uid===uid).map(x=>x.value);
 return Math.max(0,...conversion,...assets(o).filter(p=>p.kind==='chess'&&p.items.length<2).map(p=>utility(o,c,p,{id:itemId},{best,options})));
}
