// Public marginal features only. Existing board candidates go in the common
// formation, not in both the inventory and hypothetical candidate slot.
import {features588} from '../shop510/opening544/cover588.mjs';
export function positionView(o,field,card){
 return {...o,own:{...o.own,board:field,hand:[],temp:[],shop:{...o.own.shop,slots:[{kind:'chess',id:card.id}]}}};
}
export function seatFeatures(o,c,field,card){
 const view=positionView(o,field,card);
 const f=features588(view,c,0),r=c.chess[card.id];
 const scaled=Math.min(2,Math.max(0,(o.public.round-3)/4));
 const fast=100/Math.max(40,100*(r.stats?.bat||1));
 const air=f.fly, melee=+(r.position==='MELEE');
 const extra={gold:+!!r.isGolden,melee,fast,flyHit:+!!(r.canHitFly&&r.dmgType!=='heal'),
  healer:+(r.dmgType==='heal'||r.profession==='MEDIC'),hp:(r.stats?.maxHp??0)/1800,
  physical:+(r.dmgType==='physical'),effective:f.dps*(r.dmgType==='arts'?1:Math.max(.05,1-f.def*500/Math.max(1,r.stats?.atk||0))),
  active:f.buffed||0,distinct:+!f.duplicate};
 Object.assign(f,extra);
 for(const k of ['healer','heal','dps','block','fast','hp','effective','arts','flyHit','armor','melee','tier','active']){
  for(const [n,v] of Object.entries({air,pressure:f.pressure,noHeal:f.noHeal,stage:scaled,noBlock:f.noBlock,weak:f.weak,atk:f.atk,elite:f.elite}))
   f[k+'*'+n]=(f[k]||0)*v;
 }
 return f;
}
