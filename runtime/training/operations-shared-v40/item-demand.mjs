import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining} from './opportunities.mjs';

export function phoneTarget(o,c,item,targetIds){
 const targets=new Set(targetIds.filter(id=>c.chess[id]?.tier<=o.own.shop.level));let chance=0,recipient;
 for(const p of assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]&&(p.items||[]).length<2)){
  const bonds=pieceBonds(p,c),pool=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId)&&r.bonds.some(b=>bonds.includes(b)));
  if(pool.some(r=>remaining(o,r.baseId)===null))continue;
  const total=pool.reduce((s,r)=>s+remaining(o,r.baseId),0),hit=pool.filter(r=>targets.has(r.baseId)).reduce((s,r)=>s+remaining(o,r.baseId),0);
  const prob=total?hit/total:0,draw=item.name==='寻呼模块'?3:1,atLeastOne=1-(1-prob)**draw;
  if(atLeastOne>chance){chance=atLeastOne;recipient=p.uid;}
 }
 return {chance,recipient,evidence:'public-stock proxy; multi-offer probability uses independent-draw approximation, not a guaranteed reward'};
}

// Explicit route equipment/phone requests, not a generic bonus for every item.
export function itemDemand(o,c,{route,profile,best}){
 const all=assets(o),pieces=all.filter(p=>p.kind==='chess'&&c.chess[p.id]),selected=new Set(best.selectedUids);
 const items=[...all.filter(p=>p.kind==='item'),...pieces.flatMap(p=>p.items||[])];
 const count=re=>items.filter(it=>re.test(c.items[it.id]?.name||'')).length;
 const safe=pieces.filter(p=>(p.items||[]).length<2),out=[];
 for(const offer of o.own.shop.slots){
  const r=c.items[offer?.id];if(!offer||offer.sold||offer.kind!=='item'||!r)continue;
  const gravelOwned=safe.some(p=>c.chess[p.id].canonicalFullName==='砾');
  const gravelPending=profile.readiness?.gravelRequired&&profile.stage==='gravel-indom'&&profile.targets.some(r=>r.canonicalFullName==='砾');
  if(route==='kazimierz'&&r.name==='源石溶剂'&&count(/源石溶剂/)<1&&(gravelOwned||gravelPending))
   out.push({id:r.id,purpose:'sacrifice-cycle',priority:80,reason:gravelOwned?'砾已有：提高主动掉血速度，只买首个溶剂；第二个合金不加扣血速度':'高K正在找砾：预留首瓶溶剂，优先于金币；没有砾时保持在备战席，不给过渡角色使用'});
  if(route==='kjerag'&&/不融冰/.test(r.name)&&count(/不融冰/)<4&&safe.some(p=>selected.has(p.uid)&&['空弦','隐德来希','灵知','凛御银灰'].includes(c.chess[p.id].canonicalFullName)))
   out.push({id:r.id,purpose:'cold-starter',priority:90,reason:'已持有可出场挂冰者，补实际控制启动装备；不是纯属性装备'});
  if(['简易通讯机','寻呼模块'].includes(r.name)&&!items.some(it=>['简易通讯机','寻呼模块'].includes(c.items[it.id]?.name))){
   const targets=new Set(profile.targets.filter(r=>r.tier<=o.own.shop.level).map(r=>r.baseId));
   if(!targets.size)continue;
   const {chance,recipient}=phoneTarget(o,c,r,[...targets]);
   if(chance>=.25)out.push({id:r.id,purpose:'key-access-phone',priority:65,recipient,keyChanceProxy:chance,reason:'当前本同盟约牌库有目标；根据公开副本量比较电话渠道，结果仍由原生抽取'});
  }
 }
 return out;
}
