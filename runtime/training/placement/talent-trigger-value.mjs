// Explicit, versioned reward for a production talent firing. No roll result,
// future card identity, inventory price or random reward quality enters this score.
// Old scenarios remain byte-for-byte score compatible unless they opt in.
export const talentTriggerVersion='production-v145';
export const productionTriggerWeights=Object.freeze({
 garrison_39_a:4,garrison_39_b:8, // Gladiia: one/two draws per trigger.
 garrison_37_a:5,garrison_37_b:5, // Yu: same draw, elite removes row condition.
 garrison_94_a:3,garrison_94_b:6, // Pepe: one/two equipment draws.
});
export const productionEffectKeys=new Set(['SERVER_POOL_CHAR','SERVER_MOST_BOND','SERVER_POOL_EQUIP']);
export function triggerWeight(g,weights={}){
 if(weights.talentTriggerVersion!==talentTriggerVersion)return 0;
 const value=weights.talentTriggerWeights?.[g?.garrisonId]??productionTriggerWeights[g?.garrisonId]??0;
 return Number.isFinite(value)?Math.max(0,value):0;
}
export function withTalentTriggerScoring(s){
 if(['boss','hidden'].includes(s.kind)||s.weights?.talentTriggerVersion)return s;
 return {...s,weights:{...s.weights,talentTriggerVersion,talentTriggerWeights:{...productionTriggerWeights}}};
}
export function triggerReward(events,weights={}){
 return (events||[]).reduce((n,e)=>n+triggerWeight(e,weights)*Math.max(0,e.count??1),0);
}
// Mirrors native rowCondition, including the documented Ptilopsis exception.
// Both original and copier earn the donor talent's weight; the copier does not
// need three in her row when copying Gladiia/Yu in this engine.
export function productionCondition(g,{onBoard,rowCount,charId,copiedFromCharId}={}){
 if(!productionEffectKeys.has(g?.effectKey))return false;
 const condition=g.bbStr?.conditionkey;
 if(condition==='character_target_inboard'&&!onBoard)return false;
 if(condition!=='character_same_row')return true;
 if(g.eventType==='SERVER_PREP_START'&&charId==='char_128_plosis'&&['char_474_glady','char_2026_yu'].includes(copiedFromCharId))return true;
 return !!onBoard&&rowCount>=(g.bb?.check_count||0);
}
export function predictedProductionTrigger(p,layout,g,i,copiedFrom=null){
 const pos=layout[i],row=pos?.key.split(',')[0];
 const eligible=productionCondition(g,{onBoard:!!pos,rowCount:layout.filter(x=>x?.key.split(',')[0]===row).length,
  charId:p.recs[i]?.charId,copiedFromCharId:copiedFrom==null?null:p.recs[copiedFrom]?.charId});
 return eligible?{garrisonId:g.garrisonId,effectKey:g.effectKey,source:i,copiedFrom,event:g.eventType,count:1,score:triggerWeight(g,p.s.weights)}:null;
}
// Observe only this isolated Match's native dispatcher. The frozen engine and
// global handler registry are untouched. Eligibility is checked at invocation,
// before any random card is drawn. Copies are observed as the actual donor hook,
// so the wrapper itself never receives an additional duplicate reward.
export function observeProductionTriggers(e,weights={}){
 const events=[],dispatcher=e.m.dispatcher,original=dispatcher._call;
 if(weights.talentTriggerVersion!==talentTriggerVersion)return {events,restore(){}};
 dispatcher._call=function(ps,key,handler,hook,source,ev,repeat=1){
  const g=source?.garrison;
  if(ps===e.ps&&productionEffectKeys.has(g?.effectKey)&&['onRoundStart','onPrepEnd'].includes(hook)){
   const loc=ps.find(source.piece?.uid),pos=loc?.area==='board'?String(loc.key??'').split(','):[],row=loc?.row??Number(pos[0]);
   const rowCount=[...ps.board.entries()].filter(([tile,p])=>p?.kind==='chess'&&Number(tile.split(',')[0])===row).length;
   const gd=ps.gd||e.m.gd;
   if(productionCondition(g,{onBoard:loc?.area==='board',rowCount,charId:gd.chess(source.piece?.id)?.charId,copiedFromCharId:gd.chess(source.copiedFrom?.id)?.charId}))
    events.push({garrisonId:g.garrisonId,effectKey:g.effectKey,sourceUid:source.piece?.uid,copiedFromUid:source.copiedFrom?.uid??null,event:g.eventType,count:repeat,score:triggerWeight(g,weights)*repeat});
  }
  return original.call(this,ps,key,handler,hook,source,ev,repeat);
 };
 return {events,restore(){dispatcher._call=original;}};
}
