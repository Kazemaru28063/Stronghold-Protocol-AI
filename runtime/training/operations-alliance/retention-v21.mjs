import {routeOfferIntent} from './route-intent-v21.mjs';
import {inspectMergeGoal} from './long-plan-v21.mjs';
import {semanticContext,routeKeyValue} from './semantics-v21.mjs';
import {assets} from './identity.mjs';
import {routeSpec,ROUTES} from './routes-v21.mjs';
import {normalGroups} from '../operations-cover/economy-rules.mjs';
import {visibleCounterNeeds,counterKit,counterCoverage} from './counter-plan-v21.mjs';
// Bounded final check. No full action enumeration after the search deadline.
export function finalRetention(o,c,options={},lastDecision=null){
 const intent=inspectMergeGoal(options.longPlan,o,c);if(intent.active)return{hold:true,action:o.own.shop.frozen?null:{t:'g.freeze'},targets:intent.live,reason:'持续保留跨回合升本碰牌目标',longPlan:intent.goal};
 const groups=normalGroups(o,c),keys=new Set((options.tempoK===0?ROUTES.mixed:routeSpec(o,options)).keys.filter(k=>routeKeyValue(k,semanticContext(o,c,options))>=2).map(k=>k.name)),all=assets(o),selected=new Set(lastDecision?.assessment?.selectedUids||[]),needs=visibleCounterNeeds(o,c),coverage=counterCoverage(all.filter(p=>p.kind==='chess'),c),targets=[];
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.kind!=='chess'||!c.chess[s.id])continue;const r=c.chess[s.id],copies=groups.get(r.baseId)||[],usefulPair=copies.length>=2&&copies.some(p=>selected.has(p.uid)),notElite=!all.some(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName===r.canonicalFullName&&c.chess[p.id].isGolden),kit=counterKit({id:s.id},c);
  const counterpart=lastDecision?.candidates?.find(x=>x.offer?.id===s.id&&x.offer?.action?.slot===slot),intent=routeOfferIntent(o,c,r,options),valuable=intent.value>0||(counterpart?.value||0)>0||keys.has(r.canonicalFullName)&&notElite||usefulPair||needs.airKnown&&coverage.shooters<2&&kit.primaryAir||needs.stealthKnown&&coverage.reveal<1&&kit.reveal;
  if(valuable&&(s.price>o.own.funds||usefulPair&&!o.own.hand.some(x=>!x)))targets.push({slot,id:s.id,name:r.canonicalFullName,price:s.price,usefulPair,routeIntent:intent});
 }
 const hold=targets.length>0,action=hold!==o.own.shop.frozen?{t:'g.freeze'}:null;
 return{hold,action,targets,reason:hold?'保留买不起的关键牌／有效对子／公开对策':'当前无必须保留目标，恢复自动刷新'};
}
