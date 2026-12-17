import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining} from './opportunities.mjs';

export {phoneTarget} from './phone-value.mjs';
import {phoneTarget,phoneOutcomes} from './phone-value.mjs';

// Explicit route equipment/phone requests, not a generic bonus for every item.
export function itemDemand(o,c,{route,profile,best}){
 const all=assets(o),pieces=all.filter(p=>p.kind==='chess'&&c.chess[p.id]),selected=new Set(best.selectedUids);
 const items=[...all.filter(p=>p.kind==='item'),...pieces.flatMap(p=>p.items||[])];
 const count=re=>items.filter(it=>re.test(c.items[it.id]?.name||'')).length;
 const safe=pieces.filter(p=>(p.items||[]).length<2),out=[];
 const outcomes=phoneOutcomes(o,c,profile);
 for(const offer of o.own.shop.slots){
  const r=c.items[offer?.id];if(!offer||offer.sold||offer.kind!=='item'||!r)continue;
  const gravelOwned=safe.some(p=>c.chess[p.id].canonicalFullName==='砾');
  const gravelPending=profile.readiness?.gravelRequired&&profile.stage==='gravel-indom'&&profile.targets.some(r=>r.canonicalFullName==='砾');
  if(route==='kazimierz'&&profile.readiness?.gravelRequired&&r.name==='源石溶剂'&&count(/源石溶剂/)<1&&(gravelOwned||gravelPending))
   out.push({id:r.id,purpose:'sacrifice-cycle',priority:100,retain:true,reason:gravelOwned?'砾已有：提高主动掉血速度，只买首个溶剂；第二个合金不加扣血速度':'高K正在找砾：预留首瓶溶剂，优先于金币；没有砾时保持在备战席，不给过渡角色使用'});
  if(route==='kjerag'&&/不融冰/.test(r.name)&&count(/不融冰/)<4&&safe.some(p=>selected.has(p.uid)&&['空弦','隐德来希','灵知','凛御银灰'].includes(c.chess[p.id].canonicalFullName)))
   out.push({id:r.id,purpose:'cold-starter',priority:90,retain:true,reason:'已持有可出场挂冰者，补实际控制启动装备；不是纯属性装备'});
  if(route==='kazimierz'&&r.giveBondId==='kazimierzShip'&&profile.transfer?.wantGarment)out.push({id:r.id,purpose:'transfer-partner',priority:83,retain:profile.transfer.orbs>0,reason:'为转职球和有效外援预留竞技旗，不盲目购买第二套'});
  if(['简易通讯机','寻呼模块'].includes(r.name)&&!items.some(it=>['简易通讯机','寻呼模块'].includes(c.items[it.id]?.name))){
   const targets=new Set(profile.targets.filter(r=>r.tier<=o.own.shop.level).map(r=>r.baseId));
   const estimate=phoneTarget(o,c,r,[...targets],{outcomes,price:offer.price});
   if(estimate.accepted)out.push({id:r.id,purpose:'key-access-phone',priority:65,recipient:estimate.recipient,keyChanceProxy:estimate.chance,phoneEstimate:estimate,reason:estimate.reason+'；与当前可用刷新渠道比较成本'});
  }
 }
 return out;
}
