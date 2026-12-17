import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {ordinaryEquipmentValue,conversionSlotReserved} from '../operations-alliance/capacity-v71.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

export function surplusEquipment(o,c,d,best,options){
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),items=[...all.filter(p=>p.kind==='item'),...people.flatMap(p=>p.items||[])],out=[];
 for(const [slot,s]of o.own.shop.slots.entries()){
  const r=c.items[s?.id];if(!s||s.sold||s.kind!=='item'||!r||s.price>o.own.funds||r.itemType!=='EQUIP'||itemFinance(s.id,c)||r.canGiveBond||r.requiresBondId||r.params?.damage>0||r.params?.max_hp<0||/灼燃维式重锤/.test(r.name))continue;
  const usefulSide=r.giveBondId==='raidShip'&&d.explanation?.side?.includes('raidShip')&&!items.some(i=>c.items[i.id]?.giveBondId===r.giveBondId);
  const receivers=people.filter(p=>best.selectedUids.includes(p.uid)&&(p.items||[]).length<2&&!(d.economy.kaz?.high&&c.chess[p.id]?.canonicalFullName==='砾')&&!conversionSlotReserved(o,c,p,{id:s.id},options));
  const value=Math.max(0,...receivers.map(p=>ordinaryEquipmentValue(o,c,p,{id:s.id},{best})));
  if(!value&&!usefulSide)continue;
  // Wearing owned equipment and paying for new equipment are separate choices.
  // This is a conservative admission threshold on heuristic combat scores,
  // NOT an assertion that score points equal gold. Explicit key equipment is
  // handled by itemDemand, and a useful side-conversion garment retains its
  // separate construction purpose. A weak stat item cannot consume a whole
  // search budget merely because its marginal stat score is positive.
  const minimumScore=Math.max(1,s.price);
  if(!usefulSide&&value<minimumScore)continue;
  if(!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
  out.push({action:{t:'g.buy',slot},value:value+(usefulSide?1:0),purchaseApproval:{kind:usefulSide?'route-conversion':'ordinary-strength',minimumScore,score:value},reason:usefulSide?'主线动作本轮无法兑现：用余钱预留一件有效突袭转职装备，禁止为此卖人':'找牌与理财本轮无法继续：仅购买达到策略购买门槛的战力装备，不额外筹资'});
 }
 return out.sort((a,b)=>b.value-a.value)[0]||null;
}

export function storedGarmentUse(o,c,d,best,options){
 const all=assets(o),loose=all.filter(p=>p.kind==='item'),people=all.filter(p=>p.kind==='chess');
 for(const it of loose){
  const r=c.items[it.id];if(!r?.giveBondId||r.params?.damage>0||r.params?.max_hp<0||/灼燃维式重锤/.test(r.name))continue;
  // Keep an actual future conversion partner loose; ordinary shield use is
  // independent of whether its covenant is part of the final composition.
  if(r.giveBondId==='kazimierzShip'||r.giveBondId==='raidShip')continue;
  const xs=people.filter(p=>best.selectedUids.includes(p.uid)&&p.items.length<2&&!(d.economy.kaz?.high&&c.chess[p.id]?.canonicalFullName==='砾')&&!conversionSlotReserved(o,c,p,it,options)).map(p=>({p,value:ordinaryEquipmentValue(o,c,p,it,{best})})).sort((a,b)=>b.value-a.value);
  if(xs[0]?.value>0)return{action:{t:'g.equip',itemUid:it.uid,targetUid:xs[0].p.uid},reason:'非目标盟约衣服按实际属性给合适前排或输出；不为标签留空装备位'};
 }
 return null;
}
