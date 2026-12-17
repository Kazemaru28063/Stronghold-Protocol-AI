import {assets} from '../operations-cover/identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {equipmentRecovery as prior} from '../operations-shared-v77e/equipment-recovery.mjs';
import {transferChoice} from './transfer-choice.mjs';
export {sideConversion} from '../operations-shared-v77e/equipment-recovery.mjs';

// Strategy-local counterfactual: selling a worn carrier returns the actual
// items. A plan is approved only if an owned receiver can improve the roster;
// no equipment is destroyed, no future purchase is assumed.
export function equipmentRecovery(o,c,d,best,options,ctx){
 if(options.route!=='yan'||!ctx?.evaluate)return prior(o,c,d,best,options);
 const all=assets(o),allowed=new Set(d.economy.disposableUids||[]),out=[];
 const free=o.own.hand.filter(p=>!p).length;
 for(const carrier of all.filter(p=>p.kind==='chess'&&p.items?.length&&allowed.has(p.uid))){
  if(free+Number(o.own.hand.some(p=>p?.uid===carrier.uid))<carrier.items.length)continue;
  const q=structuredClone(o);
  for(const zone of ['board','hand','temp'])q.own[zone]=q.own[zone].map(p=>p?.uid===carrier.uid?null:p).filter(p=>zone!=='board'||p);
  for(const item of carrier.items){const at=q.own.hand.findIndex(p=>!p);if(at<0)throw Error('equipment-recovery capacity mismatch');q.own.hand[at]={...item,kind:'item'};}
  const beforeTransfer=ctx.evaluate(q),next=transferChoice(q,c,{...ctx,best:beforeTransfer});
  if(!next||!next.items.some(it=>carrier.items.some(old=>old.uid===it.uid)))continue;
  const ids=new Set(next.items.map(it=>it.uid));
  for(const zone of ['board','hand','temp'])q.own[zone]=q.own[zone].map(p=>p?.uid===next.targetUid?{...p,items:[...(p.items||[]),...next.items]}:ids.has(p?.uid)?null:p);
  const after=ctx.evaluate(q),gain=after.score-best.score;
  if(gain<=.15)continue;
  const action={t:'g.sell',uid:carrier.uid};
  if(checkAction(o,action,c).plausible)out.push({action,value:gain,recipient:next.targetUid,reason:'已有更合适的炎身份/产层接收者：策略核算出售载体返装、再转职后的整体提升',recoveryGain:gain});
 }
 return out.sort((a,b)=>b.value-a.value)[0]||null;
}
