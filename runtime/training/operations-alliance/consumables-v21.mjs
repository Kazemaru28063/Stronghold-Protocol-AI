import {kazContract} from './mechanisms-v21.mjs';
// Human equipment actions. Random rewards are evaluated from public candidates.
import {assets} from './identity.mjs';
import {pieceBonds,memberCounts} from './membership.mjs';
import {routeSpec} from './routes-v21.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
const supported=new Set(['简易通讯机','拟态物质','寻呼模块','紧急调度券','随身身份牌','人事部文档']);
function cardValue(id,o,c,best,options){
 const r=c.chess[id];if(!r)return 0;const spec=routeSpec(o,options),held=assets(o).filter(p=>p.kind==='chess'),same=held.filter(p=>c.chess[p.id]?.baseId===r.baseId),key=spec.keys.find(k=>k.name===r.canonicalFullName),k=options.tempoK||0;
 const selected=best.selectedUids.some(uid=>same.some(p=>p.uid===uid)),normals=same.filter(p=>!c.chess[p.id].isGolden).length;
 const phase=options.route==='kazimierz'?kazContract(o,c):null,completion=phase?(phase.missing.includes(r.canonicalFullName)?8:phase.missing.some(id=>r.bonds.includes(id))?5:0):0;
 return completion+.65+(key?key.value*(.06+.18*k):0)+(normals>=2?3:normals&&selected?1.3:0)+(spec.home&&r.bonds.includes(spec.home)&&!same.length?.7:0);
}
export function sameBondOpportunity(o,c,target,best,options={},rewardMode="phone"){
 const bonds=new Set(pieceBonds(target,c)),level=rewardMode==='mimic'?6:o.own.shop.level,exact=rewardMode!=='mimic'&&o.stockEstimate?.kind==='exact-public',pool=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isDiy&&!r.isHidden&&r.tier<=level&&r.bonds.some(b=>bonds.has(b))&&!o.public.bannedChess?.includes(r.baseId));
 const rows=pool.map(r=>({id:r.baseId,name:r.canonicalFullName,weight:exact?Math.max(0,o.stockEstimate.remainingById[r.baseId]||0):1,value:cardValue(r.chessId,o,c,best,options)})).filter(r=>r.weight>0),total=rows.reduce((s,r)=>s+r.weight,0);
 return{mean:total?rows.reduce((s,r)=>s+r.weight*r.value,0)/total:0,candidates:rows.length,copies:total,stock:rewardMode==='mimic'?'native-identity-uniform-ignore-stock':exact?'public-exact':'unknown-uniform-proxy',bonds:[...bonds],level,scope:rewardMode==='mimic'?'Native Mimic: <=6, identity-uniform, grant can exceed stock but acquired copy still occupies pool':'Native <=current-level same-bond reward; no future draw accessed'};
}
function targetValues(o,c,item,best,options){
 const all=assets(o),safe=all.filter(p=>p.kind==='chess'&&c.chess[p.id]&&p.items.length<2),groups=normalGroups(o,c),spec=routeSpec(o,options),counts=memberCounts(o,c,best.selectedUids),out=[];
 if(!supported.has(item.name))return out;
 if(['寻呼模块','拟态物质','简易通讯机'].includes(item.name)&&o.own.shop.rewardOffer)return out;
 for(const p of safe){let value=0,evidence={};
  if(['简易通讯机','拟态物质','寻呼模块'].includes(item.name)){
   const chance=sameBondOpportunity(o,c,p,best,options,item.name==='拟态物质'?'mimic':'phone'),r=c.chess[p.id],pair=(groups.get(r.baseId)||[]).length>=2;
   value=item.name==='拟态物质'&&pair?6+cardValue(p.id,o,c,best,options):chance.mean*(item.name==='寻呼模块'?1.3:1);evidence={...chance,normalPairCanMerge:item.name==='拟态物质'&&pair};
  }else if(item.name==='紧急调度券'){
   const offers=o.own.shop.slots.filter(s=>s?.kind==='chess'&&!s.sold&&(o.stockEstimate?.kind!=='exact-public'||o.stockEstimate.remainingById[c.chess[s.id]?.baseId]>0));value=offers.length?offers.reduce((s,r)=>s+cardValue(r.id,o,c,best,options),0)/offers.length:0;evidence={displayedChoices:offers.length};
  }else if(item.name==='随身身份牌'){
   value=pieceBonds(p,c).reduce((s,b)=>s+(counts[b]?.active?(b===spec.home?2:spec.side.includes(b)?1.2:['steadShip','deputShip'].includes(b)&&options.tempoK===0?1.5:.1):0),0);evidence={activeBonds:pieceBonds(p,c).filter(b=>counts[b]?.active)};
  }else if(item.name==='人事部文档')value=(o.own.deployCap||8)<9?5:0;
  if(value>0)out.push({p,value,evidence});
 }return out.sort((a,b)=>b.value-a.value);
}
export function consumableCandidates(o,c,{best,options={}}){
 const out=[];for(const item of assets(o).filter(p=>p.kind==='item')){
  const rec=c.items[item.id];if(!rec||!supported.has(rec.name))continue;const t=targetValues(o,c,rec,best,options)[0];if(!t)continue;
  const action={t:'g.equip',itemUid:item.uid,targetUid:t.p.uid};if(checkAction(o,action,c).plausible)out.push({action,value:6+t.value*2,reason:'使用已持有的'+rec.name+'：同盟约找牌／已有对子／有效层数；随机结果由原生结算',consumableIntent:{name:rec.name,target:t.p.uid,publicExpectedValue:t.value,evidence:t.evidence,noEquipmentReplacement:true}});
 }return out;
}
export function consumableShopValue(o,c,itemId,{best,options={}}){const rec=c.items[itemId];return rec&&supported.has(rec.name)?targetValues(o,c,rec,best,options)[0]?.value||0:0;}
