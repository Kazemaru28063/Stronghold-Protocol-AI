import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from './membership.mjs';
import {philaeOpportunity} from './conditional-kits-v127s.mjs';
import {responsibility196} from './responsibility-v196.mjs';
const people=o=>assets(o).filter(x=>x.kind==='chess');
export function philaeStartup197(p,o,c,selected=people(o)){
 const r=c.chess[p.id];if(r?.skill?.skillId!=='skchr_philae_2')return null;
 const bs=pieceBonds(p,c),shared=selected.filter(x=>x.uid!==p.uid&&pieceBonds(x,c).some(b=>bs.includes(b))).length;
 const food=(p.items||[]).reduce((v,it)=>v+(c.items[it.id]?.params?.sp_each_person||0)*(1+shared),0);
 const rate=Math.max(.1,r.stats.spRecovery||1),before=Math.max(0,r.skill.spCost-r.skill.initSp)/rate;
 const after=Math.max(0,r.skill.spCost-r.skill.initSp-food)/rate;
 const base=philaeOpportunity(r,o,c),enhanced=philaeOpportunity({...r,skill:{...r.skill,initSp:r.skill.initSp+food}},o,c);
 return {before,after,deploySp:food,shared,base,enhanced,scope:'native food sharing rule; no geometry/contact guarantee and no assumed rage bonus'};
}
export function sargonContext197(o,c,options,ctx,memory={}){
 if(options.route!=='sargon')return;
 const d=ctx.demand,p=ctx.profile,all=people(o),held=n=>all.filter(x=>c.chess[x.id]?.canonicalFullName===n),timing=responsibility196(o,options);
 const philae=held('菲莱'),level=o.own.shop.level;
 const foodOwned=assets(o).some(x=>c.items[x.id]?.params?.sp_each_person>0)||all.some(x=>x.items?.some(it=>c.items[it.id]?.params?.sp_each_person>0));
 const starterUnits=all.reduce((n,x)=>n+(['莎草','至简'].includes(c.chess[x.id]?.canonicalFullName)?c.chess[x.id].isGolden?2:1:0),0);
 const wantOutput=!philae.length&&o.public.round<13&&(timing.phase==='cover'||timing.start-o.public.round<=3);
 const wantStartup=philae.length&&!foodOwned&&o.public.round<13;
 const needs=[];
 if(starterUnits<2)needs.push({purpose:'stacking',names:['莎草','至简'],why:'缺少可上场的本家技能事件启动器'});
 if(wantOutput)needs.push({purpose:'combat',names:['菲莱'],why:'准备中期地面输出及元素爆发'});
 if(wantStartup)needs.push({purpose:'startup',names:['卡涅利安'],why:'获得作战粮，为已持有菲莱减少首次技能等待'});
 if(p.targetNames?.length)needs.push({purpose:'key',names:p.targetNames,why:'当前玩法声明的下一构筑目标'});
 const lookup=n=>Object.values(c.chess).find(r=>!r.isGolden&&r.canonicalFullName===n);
 const available=r=>r&&!o.public.bannedChess?.includes(r.baseId)&&o.stockEstimate?.remainingById?.[r.baseId]!==0;
 const wanted=needs.flatMap(n=>n.names.map(lookup).filter(r=>available(r)&&r.tier<=level).map(r=>({...n,record:r})));
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.kind!=='chess')continue;const r=c.chess[s.id],need=wanted.find(x=>x.record.baseId===r?.baseId);if(!need)continue;
  if(need.purpose==='combat'||need.purpose==='startup'){
   const old=d.cards.find(x=>x.id===r.baseId);
   const request={id:r.baseId,purpose:need.purpose==='startup'?'side-member':'home-member',acquire:'use',priority:need.purpose==='combat'?90:80,urgency:'normal',allowDeferredMerge:true};
   if(!old)d.cards.push(request);else if(old.priority<request.priority)Object.assign(old,request);
  }
 }
 const direct=wanted.filter(x=>x.purpose!=='key'),stackRepeat=all.some(x=>['莎草','至简','菲莱','缇缇','莱恩哈特'].includes(c.chess[x.id]?.canonicalFullName)&&c.chess[x.id].tier<=level);
 // Keep the numeric next-key contract. Fallback IDs are already part of it;
 // current output/startup needs do not pretend to be six-tier mandatory keys.
 d.search.fallbackTargetIds=[...new Set([...(d.search.fallbackTargetIds||[]),...direct.map(x=>x.record.baseId)])];
 const huntingLeonhardt=p.stage==='precision-swift-producer'&&level===4;
 const huntTiti=level===4&&p.stage==='titi'&&d.explanation?.goal138?.reason==='precision-swift-first-Titi';
 const spend=direct.length>0||!!d.repair||huntingLeonhardt||huntTiti;
 if(o.own.bandId==='band_pepe'){
  const hasSpecial=(o.own.shop.freeRefreshes||0)>0; // audit only; native consumes its own refresh channels
  if(spend){d.search.specialRefresh='use';d.search.spendSpecialBeforeUpgrade=false;}
  else if([2,4].includes(level)){d.search.specialRefresh='save';d.search.spendSpecialBeforeUpgrade=false;}
  // No blanket force to exhaust special charges at 3/5 after local needs end.
  else d.search.spendSpecialBeforeUpgrade=false;
  if(!spend&&!p.primaryMissing&&d.search.tier>level&&level<(d.search.maxLevel??6)&&!d.holdForStrength)d.search.allowUpgrade=true;
  d.explanation.pepe197={spendCurrent:spend,hasOrdinaryFreeCharge:hasSpecial,knownSpecialCredits:memory.specialRefreshes??null,creditKnowledge:'observed own level-up/refresh history only',reason:spend?'本级有明确补强或启动需求':'保留找后续核心的机会'};
 }
 d.explanation.refreshNeed197={needs:needs.map(({record,...x})=>x),current:direct.map(x=>({id:x.record.baseId,name:x.record.canonicalFullName,purpose:x.purpose})),stackRepeat,goalTier:d.search.tier,phase:timing.phase};
 const food=Object.values(c.items).find(x=>!x.isGolden&&x.params?.sp_each_person>0);
 if(wantStartup&&food&&o.own.shop.slots.some(x=>x&&!x.sold&&x.id===food.id)){
  d.items=d.items.filter(x=>x.id!==food.id);d.items.push({id:food.id,purpose:'philae-startup',priority:90,retain:false,reason:'减少已持有菲莱首次技能等待；实际覆盖仍由布阵决定'});
 }
}
export function startupEquipment197(o,c,ctx,result){
 if(ctx.options.route!=='sargon')return result;
 const all=people(o),on=new Set(ctx.best.selectedUids),targets=all.filter(x=>on.has(x.uid)&&c.chess[x.id]?.canonicalFullName==='菲莱'&&x.items.length<2);
 if(!targets.length)return result;
 for(const row of result.assignments){if(!c.items[row.itemId]?.params?.sp_each_person)continue;const p=targets.find(x=>x.uid===row.targetUid);if(p){row.value=Math.max(row.value,75);row.reason='作战粮为菲莱启动提供确定部署技力；不假定越早开越好';}}
 const foods=[...assets(o).filter(x=>x.kind==='item'),...o.own.shop.slots.filter(x=>x&&!x.sold&&x.kind==='item')].filter(x=>c.items[x.id]?.params?.sp_each_person>0);
 for(const food of foods)for(const p of targets)if(!result.assignments.some(r=>r.itemId===food.id&&r.targetUid===p.uid))result.assignments.push({itemId:food.id,itemUid:food.uid??null,targetUid:p.uid,value:75,reason:'作战粮补齐菲莱首次技能启动'});
 result.assignments.sort((a,b)=>b.value-a.value);
 return result;
}
