import {kazContract} from './mechanisms-v21.mjs';
import {repeatDemand} from './repeat-goals-v26.mjs';
import {fixedPreference} from './fixed-preferences-v25.mjs';
import {semanticContext,routeKeyValue,transitionTeaching} from './semantics-v21.mjs';
import {assets,combatBondDisabled} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {routeSpec,routeName,tempoWeights} from './routes-v21.mjs';
import {role} from '../operations-cover/needs.mjs';
import {visibleCounterNeeds,counterCoverage,counterKit} from './counter-plan-v21.mjs';
import {baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {tieredRewardUtility} from './reward-probability.mjs';
import {expectedBestDraws} from './shop-opportunity-v25.mjs';
export function allianceObjectives(o,c,options={}){
 const route=routeName(o,options),spec=routeSpec(o,options),k=options.tempoK??0,w=tempoWeights(k),all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),names=new Set(all.map(p=>c.chess[p.id].canonicalFullName)),home=spec.home;
 const records=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&!o.public.bannedChess?.includes(r.baseId));
 const owned=id=>new Set(all.filter(p=>pieceBonds(p,c).includes(id)).map(p=>c.chess[p.id].canonicalFullName)).size;
 const remain=id=>o.stockEstimate?.kind==='exact-public'?Math.max(0,o.stockEstimate.remainingById[id]||0):1,goals=new Map();
 const add=(r,value,group,reason)=>{if(!r||value<=0||remain(r.baseId)<=0)return;const g=goals.get(r.baseId);if(!g||g.value<value)goals.set(r.baseId,{id:r.baseId,name:r.canonicalFullName,tier:r.tier,value,group,reason});};
 const byName=n=>records.find(r=>r.canonicalFullName===n),future=.1+.9*k;
 const context=semanticContext(o,c,options),openingK=fixedPreference(o,c,options).transition,heldRoles=all.map(p=>role(p,c,o)),tank=heldRoles.reduce((n,r)=>n+r.tank,0),heal=heldRoles.reduce((n,r)=>n+r.direct+r.regen,0);
 for(const r of records){
  if(names.has(r.canonicalFullName))continue;
  if(openingK>0&&r.tier<=3){
   if(r.bonds.includes('steadShip')&&owned('steadShip')<3)add(r,(owned('steadShip')>=2?8:5)*openingK,'opening:stead','靠近K0的坚守教学目标');
   if(r.bonds.includes('deputShip')&&owned('deputShip')<3)add(r,(owned('deputShip')>=2?6:5)*openingK,'opening:deput','靠近K0的助力教学目标');
  }
  if(r.tier<=Math.min(4,o.own.shop.level+1)){
   const q=role({id:r.chessId,uid:-1,items:[]},c,o);
   if(tank<.7&&q.tank>.5)add(r,(.7-tank)*6*q.tank*(1-.6*k),'need:tank','当前可见承伤缺口；不是坚守身份奖励');
   if(heal<.7&&q.direct+q.regen>.4)add(r,(.7-heal)*7*(q.direct+q.regen)*(1-.5*k),'need:heal','当前可见回复缺口');
  }
 }
 for(const originalKey of spec.keys){const key={...originalKey,value:routeKeyValue(originalKey,context)};const r=byName(key.name);if(!r)continue;const held=all.filter(p=>c.chess[p.id].canonicalFullName===key.name),gold=held.some(p=>c.chess[p.id].isGolden);
  if(!held.length)add(r,key.value*future,'key:'+key.name,'长期路线的'+key.kind+'关键牌');
  else if(!gold)add(r,key.value*future*.4,'elite:'+key.name,'已有有效关键牌的精锐机会');
  const repeat=repeatDemand(o,c,r,route);if(repeat.missing&&repeat.value)add(r,(repeat.value+key.value*.25)*future,'repeat:'+key.name,'可独立上场的重复叠层／控制实例；不增加盟约人数');
 }
 if(home&&!combatBondDisabled(o,home))for(const r of records.filter(r=>r.bonds.includes(home)&&!names.has(r.canonicalFullName))){
  const n=owned(home),thresholds=c.bonds[home].thresholds||[],next=thresholds.find(t=>t>n),close=next&&next-n<=2;
  if(next)add(r,(route==='yan'&&next===6?3.5:n<(thresholds[0]||3)?(close?4:1.2):(close?3:1))*future,'members:'+next,'有用本家门槛的可选补齐；不预支整套战力');
 }
 if(route==='kazimierz'){const phase=kazContract(o,c);for(const r of records){if(phase.missing.includes(r.canonicalFullName))add(r,16,'route:required:'+r.canonicalFullName,'卡西米尔路线发动角色');for(const id of ['indomShip','raidShip'])if(phase.missing.includes(id)&&r.bonds.includes(id)&&!names.has(r.canonicalFullName)&&r.tier<=phase.maxSearchLevel)add(r,id==='indomShip'?14:12,'route:required:'+id,'补齐必须开启的不屈／突袭，不是通用身份奖励');}}
 const needs=visibleCounterNeeds(o,c),coverage=counterCoverage(all,c);
 for(const r of records){if(names.has(r.canonicalFullName))continue;const q=counterKit({id:r.chessId},c);
  if(needs.airKnown&&coverage.shooters<2&&q.primaryAir)add(r,needs.airNow?12:5,'counter:air','公开飞行特训需要保留并使用对空');
  if(needs.stealthKnown&&coverage.reveal<1&&q.reveal)add(r,needs.stealthNow?12:5,'counter:stealth','公开隐匿特训需要反隐');
  if(needs.timesKnown&&coverage.hitGround<2.5&&q.hitGround>=1.2)add(r,(needs.timesNow?9:5)*(options.counterExtrasScale??1),'counter:hits','公开频次特训需要多hit；锡人有初动与空窗且不包办对空');
  if(needs.elementKnown&&!coverage.elementMedic&&q.elementMedic)add(r,(needs.elementNow?7:3)*(options.counterExtrasScale??1),'counter:element','元素损伤准备真实元素医疗');
 }
 // One speed package for Aegir; Sargon prioritizes Precision, not diluted speed identities.
 if(route==='aegir'){
  const raid=owned('raidShip')>=2,skillful=owned('skillfulShip')>=2;
  for(const [id,g]of goals)if(['空弦','断崖','白面鸮'].includes(g.name)&&raid)goals.set(id,{...g,value:g.value*.35});
  for(const [id,g]of goals)if(['瑕光','伊内丝'].includes(g.name)&&skillful)goals.set(id,{...g,value:g.value*.35});
 }
 if(route==='laterano')for(const r of records.filter(r=>r.bonds.includes('preciShip')&&!names.has(r.canonicalFullName)))if(owned('preciShip')<3)add(r,5*future,'side:preci','拉特兰消弹输出配合精准；不预支场外角色的战斗贡献');
 if(route==='sargon')for(const r of records.filter(r=>r.bonds.includes('preciShip')&&!names.has(r.canonicalFullName)))if(owned('preciShip')<3)add(r,4*future,'side:preci','萨尔贡优先精准输出与有效产层');
 if(route==='siracusa'&&o.own.shop.level<=2){for(const [id,g]of goals)if(g.tier>=4)goals.set(id,{...g,value:g.value*.45});}
 if(route==='mixed'){
  const preci=owned('preciShip'),arcane=owned('arcaneShip'),preferred=preci>=2?'preciShip':arcane>=2?'arcaneShip':null;
  for(const r of records.filter(r=>!names.has(r.canonicalFullName)&&(!preferred||r.bonds.includes(preferred))))if(r.bonds.includes('preciShip')||r.bonds.includes('arcaneShip'))add(r,3*future,'mixed:damage','选择一种有效输出方向，保留灵巧迅捷组合');
 }
 const level=o.own.shop.level,at=(l,directed=false)=>{
  const eligible=records.filter(r=>r.tier<=l&&(!directed||r.bonds.includes(home))),total=eligible.reduce((n,r)=>n+remain(r.baseId),0),slots=c.config.modes[o.public.modeId]?.shopSlots?.[String(l)]?.chess||o.own.shop.slots.filter(s=>s?.kind==='chess').length||4;
  const groups=new Map();for(const r of eligible){const g=goals.get(r.baseId);if(!g)continue;if(!groups.has(g.group))groups.set(g.group,[]);groups.get(g.group).push({...g,copies:remain(r.baseId)});}
  let wishListValue=0,hit=0;for(const gs of groups.values()){const n=gs.reduce((s,g)=>s+g.copies,0),mean=gs.reduce((s,g)=>s+g.copies*g.value,0)/Math.max(1,n);wishListValue+=(total?1-(1-n/total)**slots:0)*mean;hit+=n;}
  const quotes=eligible.filter(r=>goals.has(r.baseId)).map(r=>baseQuoteUpper({id:r.baseId,price:0},c)),quote=quotes.length?quotes.reduce((n,x)=>n+x,0)/quotes.length:3;
  const free=o.own.shop.freeRefreshes>0,spend=Math.max(0,o.own.funds-(free?0:o.own.shop.refreshPrice||1));
  // Without current purchase funds one useful offer can still be frozen.
  // Do not price several unaffordable purchases as simultaneously realizable.
  const take=spend>=2*quote?2:1;
  const value=Math.min(wishListValue,expectedBestDraws(eligible.map(r=>({weight:remain(r.baseId),value:goals.get(r.baseId)?.value||0})),slots,take));
  return{level:l,value,wishListValue,purchaseOptions:take,probability:total?1-(1-hit/total)**slots:0,eligibleCopies:total,slots};
 };
 const levels=Array.from({length:o.own.shop.maxLevel||6},(_,i)=>at(i+1)),directedLevels=levels.map(x=>{const homeOnly=at(x.level,true);return o.own.bandId==='band_duyaoy'?{...homeOnly,value:x.value+(homeOnly.value-x.value)/Math.max(1,x.slots),scope:'Yan guarantees at least one home slot, not an entire home shop'}:homeOnly;});
 const ranked=[...goals.values()].map(g=>{const p=levels[g.tier-1],hit=p.eligibleCopies?1-(1-remain(g.id)/p.eligibleCopies)**p.slots:0;return{...g,accessMerit:g.value*Math.sqrt(hit)};}).sort((a,b)=>b.accessMerit-a.accessMerit||b.value-a.value);
 const target=ranked[0],targetLevel=target?.tier||level;
 const rewardAccess=levels.map(({level:l})=>({tier:l,value:tieredRewardUtility(Array.from({length:l},(_,i)=>records.filter(r=>r.tier===l-i).map(r=>({id:r.baseId,weight:remain(r.baseId),value:goals.get(r.baseId)?.value||0}))),3)}));
 const priority=Math.max(0,...ranked.filter(g=>g.tier<=level).map(g=>g.value)),quotes=ranked.filter(g=>g.tier<=level&&g.value>=priority*.7).map(g=>baseQuoteUpper({id:g.id,price:0},c));
 const reserveByLevel=levels.map(x=>{const gs=ranked.filter(g=>g.tier<=x.level),v=Math.max(0,...gs.map(g=>g.value)),targets=gs.filter(g=>g.value>=v*.7);return{level:x.level,priceUpper:Math.max(0,...targets.map(g=>baseQuoteUpper({id:g.id,price:0},c))),priority:v,targets:targets.map(g=>g.name)};});
 const directedReserve=directedLevels.filter(x=>x.level>level).map(x=>({...x,discountedValue:x.value/Math.sqrt(x.level-level)})).sort((a,b)=>b.discountedValue-a.discountedValue)[0]||null;
 return{route,home,homeCount:home?owned(home):0,ready:home?owned(home)>=(c.bonds[home]?.thresholds?.[0]||3):all.length>=6,sideOptions:0,sidePhase:1,targetLevel,targetCard:target?.name||null,topPriority:target?.value||0,top:ranked.slice(0,12),current:levels[level-1],next:levels[Math.min(level,levels.length-1)],levels,directed:directedLevels[level-1],directedLevels,directedReserve,rewardAccess,reservePrice:Math.max(0,...quotes),reserveByLevel,stockConfidence:o.stockEstimate?.kind||'unknown',scope:'public copy-weighted opportunity; future draws not sampled'};
}
