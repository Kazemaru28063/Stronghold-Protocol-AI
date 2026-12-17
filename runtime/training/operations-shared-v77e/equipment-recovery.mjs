import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {conversionChoices,conversionSlotReserved} from '../operations-alliance/capacity-v71.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

export function sideConversion(o,c,d,best,options,requiredItems=null){
 if(!d.explanation?.side?.includes('raidShip'))return null;
 const all=assets(o),loose=all.filter(p=>p.kind==='item'),out=[];
 for(const p of all.filter(p=>p.kind==='chess'&&best.selectedUids.includes(p.uid)&&p.items.length<2&&!pieceBonds(p,c).includes('raidShip'))){
  if(!['玛恩纳','史尔特尔','耀骑士临光','隐德来希','锏'].includes(c.chess[p.id]?.canonicalFullName))continue;
  for(const it of loose){const r=c.items[it.id];if(!r?.canGiveBond&&r?.giveBondId!=='raidShip')continue;
   if(requiredItems&&!requiredItems.has(it.uid))continue;
   if(conversionSlotReserved(o,c,p,it,options))continue;
   const partner=i=>r.canGiveBond?c.items[i.id]?.giveBondId==='raidShip':c.items[i.id]?.canGiveBond;
   const complete=p.items.some(partner);if(!complete&&(p.items.length||!loose.some(i=>i.uid!==it.uid&&partner(i))))continue;
   const action={t:'g.equip',itemUid:it.uid,targetUid:p.uid};if(checkAction(o,action,c).plausible)out.push({action,complete,reason:'在同一有效输出身上完成已有突袭转职组合，减少专门占位户口'});
  }
 }
 return out.sort((a,b)=>Number(b.complete)-Number(a.complete))[0]||null;
}

// Recovery is demand driven: never liquidate an equipment carrier merely to
// clean the bench. The new recipient and both conversion halves must be owned.
export function equipmentRecovery(o,c,d,best,options){
 const all=assets(o),people=all.filter(p=>p.kind==='chess'),free=o.own.hand.filter(p=>!p).length;
 const keep=new Set(d.economy.protectedStructureUids||[]);
 for(const carrier of people){
  if(!carrier.items.length||best.selectedUids.includes(carrier.uid)||keep.has(carrier.uid))continue;
  const handSlot=o.own.hand.some(p=>p?.uid===carrier.uid)?1:0;
  if(free+handSlot<carrier.items.length)continue;
  const q=structuredClone(o);for(const z of ['board','hand','temp'])q.own[z]=q.own[z].map(p=>p?.uid===carrier.uid?null:p).filter(p=>z!=='board'||p);
  for(const it of carrier.items){const idx=q.own.hand.findIndex(p=>!p);if(idx>=0)q.own.hand[idx]={...it,kind:'item'};else q.own.temp.push({...it,kind:'item'});}
  const hammer=carrier.items.some(it=>/灼燃维式重锤/.test(c.items[it.id]?.name))&&people.some(p=>c.chess[p.id]?.canonicalFullName==='烛煌'&&best.selectedUids.includes(p.uid)&&p.items.length<2);
  const recovered=new Set(carrier.items.map(it=>it.uid));
  const next=conversionChoices(q,c,{best,options}).find(x=>recovered.has(x.it.uid))||sideConversion(q,c,d,best,options,recovered);
  const usesRecovered=next&&(next.it?recovered.has(next.it.uid):recovered.has(next.action.itemUid));
  if(!hammer&&!usesRecovered)continue;
  const action={t:'g.sell',uid:carrier.uid};if(checkAction(o,action,c).plausible)return{action,reason:'目标干员与装备组合已齐、返还空间足够：出售临时载体回收装备，原生返还后再装给核心'};
 }
 return null;
}
