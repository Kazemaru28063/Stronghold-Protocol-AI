// Read-only observations of native full leader fights. The engine and its RNG
// are untouched; observations guide proposals, never replace settlement.
import {evaluateBoss} from './boss-environment.mjs';
import {bodyKeys} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/body.js';

const tacticDescriptions={boss_1:'截杀死亡集群、拦截飞弹，并隔开高攻击落点与主要火力。',boss_8:'处理死亡集群和飞弹，同时利用剑、锤传递伤害，隔开落点。',boss_2:'覆盖移动本体；为高防御受击位提供持续治疗，检查连射期间存活。',boss_9:'覆盖可传递伤害的碎铳之簧与移动本体，照顾锁定目标并减少连线波及。',boss_3:'远距离处理余音，避免脉冲在主阵线中爆发，保留打本体的火力。',boss_10:'处理双核心的余音压力，远离脉冲；无敌的弦不计直接输出价值。',boss_4:'优先治疗高防御受击位，检查全场伤害、触手眩晕及阶段变化；崩坍按单体伤害处理。',boss_5:'覆盖巡回路线，以相互有火力支援的阻挡位承接闪现前后压力。',boss_6:'分散十字范围，检查装备压力及第二阶段的火力和存活。',boss_7:'减少关键角色同列受击，为眩晕与第二阶段减伤保留备用火力。'};
export const bossTactics=Object.freeze(Object.fromEntries(Object.entries({
 boss_1:{name:'胄',priorities:['drone-interception','shell-interception','atk-decoy-spacing'],shape:'square',radius:1},
 boss_8:{name:'隐秘胄',priorities:['drone-interception','shell-interception','blade-transfer','atk-decoy-spacing'],shape:'square',radius:1},
 boss_2:{name:'铳',priorities:['mobile-leader-cover','def-decoy-healing','ramp-survival'],shape:'point',radius:0},
 boss_9:{name:'隐秘铳',priorities:['spring-transfer','mobile-leader-cover','def-decoy-healing','link-spacing'],shape:'line',radius:.5},
 boss_3:{name:'管',priorities:['ranged-echo-clear','echo-pulse-distance','leader-fire'],shape:'circle',radius:1.6},
 boss_10:{name:'隐秘管',priorities:['ranged-echo-clear','echo-pulse-distance','dual-echo-pressure','leader-fire'],shape:'circle',radius:1.6},
 boss_4:{name:'昆图斯',priorities:['def-decoy-healing','global-healing','tentacle-avoidance','phase-race'],shape:'point',radius:0},
 boss_5:{name:'卢西恩',priorities:['patrol-cover','successive-blockers','blink-crossfire'],shape:'circle',radius:2},
 boss_6:{name:'阿利斯泰尔',priorities:['cross-spacing','equipment-pressure','second-phase-fire'],shape:'plus',radius:1},
 boss_7:{name:'萨米的意志',priorities:['column-spacing','stun-redundancy','second-phase-fire'],shape:'column',radius:0}
}).map(([id,v])=>[id,{...v,description:tacticDescriptions[id]}])));

export function observeBossTactics(s,deployments,seed,{observe=null}={}){
 const fields=[];
 const result=evaluateBoss(s,deployments,seed,{observe:b=>{
  const units=new Map(),targets=new Map(),damage=new Map(),hazards=new Map(),field={units,targets,damage,hazards};fields.push(field);let damageSource=null;
  const nativeDamage=b.dealDamage.bind(b);b.dealDamage=(source,target,dmg)=>{const prior=damageSource;damageSource=source;try{if(source?.side==='ally'&&source.kind==='op'&&target?.isBoss)ensure(source).bossPackets=(ensure(source).bossPackets||0)+1;return nativeDamage(source,target,dmg);}finally{damageSource=prior;}};
  const fx=b.fx.bind(b);b.fx=(kind,p)=>{
   if(kind==='hitCap'&&damageSource?.side==='ally'&&damageSource.kind==='op'){const u=ensure(damageSource);u.cancelledBossHits=(u.cancelledBossHits||0)+1;u.cancelledBossAmount=(u.cancelledBossAmount||0)+(p.n||0);}
   if(kind==='tentacle'||kind==='column'||kind==='link'&&p.kind==='faithLink'||kind==='telegraph'&&p.kind==='royalDecree'){
    let h={kind,shape:kind==='column'?'column':kind==='link'?'line':kind==='tentacle'?'circle':'plus',x:p.x,y:p.y,r:p.r||0,count:0};
    if(kind==='link'){const a=b.enemies.find(e=>e.id===p.from),z=b.enemies.find(e=>e.id===p.to);if(a&&z)h={...h,x:a.x,y:a.y,tx:z.x,ty:z.y,r:.5};}
    if(Number.isFinite(h.x)&&Number.isFinite(h.y)&&(h.shape!=='line'||Number.isFinite(h.tx))){const k=[h.kind,h.x,h.y,h.tx,h.ty].map(v=>typeof v==='number'?v.toFixed(1):v).join(':');if(!hazards.has(k))hazards.set(k,h);hazards.get(k).count++;}
   }return fx(kind,p);
  };
  const own=u=>{const seat=Number(u.ownerId?.slice(1));return Number.isInteger(seat)?seat:null;};
  const ensure=u=>{
   if(u?.side!=='ally'||u.kind!=='op')return null;
   if(!units.has(u.uid)){const seat=own(u);units.set(u.uid,{uid:u.uid,seat,name:u.name,key:(u.homeR+7)+','+(seat%2?20-u.homeC:u.homeC),available:0,disabled:0,deaths:[],skills:0,attacks:0,incoming:0,byEnemy:{}});}
   return units.get(u.uid);
  };
  for(const u of b.allyUnits)ensure(u);
  b.on('death',c=>{const u=ensure(c.unit);if(u)u.deaths.push({time:b.time,reason:c.reason});});
  b.on('skillStart',c=>{const u=ensure(c.unit);if(u){u.skills++;u.firstSkill??=b.time;}});
  b.on('attack',c=>{const u=ensure(c.attacker);if(u){u.attacks++;u.firstAttack??=b.time;}});
  b.on('damaged',c=>{
   const u=ensure(c.target);if(u&&c.amount>0){u.incoming+=c.amount;const id=c.source?.defId||'unsourced';u.byEnemy[id]=(u.byEnemy[id]||0)+c.amount;}
   if(c.target?.side==='enemy'&&c.amount>0){const src=c.credit||c.source;if(src?.side==='ally'){const id=c.target.defId,k=src.uid+'|'+id;damage.set(k,(damage.get(k)||0)+c.amount);}}
  });
  const step=b.step.bind(b);let next=0,lastSample=0;
  b.step=()=>{
   const t=b.time;step();const dt=b.time-t;
   for(const u of b.allyUnits){const x=ensure(u);if(!x)continue;if(u.alive&&u.deployed&&!u.hidden){x.available+=dt;if(u.status?.stun||u.status?.frozen)x.disabled+=dt;}}
   if(b.time<next)return;next=b.time+2;const duration=Math.max(dt,b.time-lastSample);lastSample=b.time;
   for(const e of b.enemies){if(!e.alive||!e.deployed||e.hidden)continue;
    const id=e.defId,keys=bodyKeys(e).map(k=>[Math.floor(k/21),k%21].join(','));
    const k=id+'|'+Number(e.isFlying)+'|'+keys.join(';');if(!targets.has(k))targets.set(k,{id,name:e.name,key:keys[0],keys,flying:!!e.isFlying,boss:!!e.isBoss,part:e.tag==='part',duration:0,first:b.time,last:b.time,hp:e.s.maxHp,atk:e.s.atk,def:e.s.def,res:e.s.res,interval:e.s.interval,range:e.s.rangeRadius||e.base.rangeRadius||0});const q=targets.get(k);q.duration+=duration;q.last=b.time;
   }
  };
  observe?.(b);
 }});
 return {rule:bossTactics[s.bossId],result,fields:fields.map(f=>({units:[...f.units.values()],targets:[...f.targets.values()],hazards:[...f.hazards.values()],damage:[...f.damage].map(([key,amount])=>{const [uid,id]=key.split('|');return {uid:Number(uid),id,amount};})}))};
}
