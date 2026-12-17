import {applySkillOpportunities} from './skill-opportunity.mjs';
import {activeSeconds} from './kit-timing.mjs';
export function bossSkillOpportunities(p,profiles,layout,targets){
 const bossIds=new Set(targets.filter(t=>t.boss).map(t=>t.id));
 const escorts={...p,model:{...p.model,routes:p.model.routes.filter(rt=>!rt.enemies?.length||rt.enemies.some(e=>!bossIds.has(e.key)))}};
 const ordinary=applySkillOpportunities(escorts,profiles,layout),horizon=p.s.wave.timeLimit||240;
 return ordinary.map((r,i)=>{
  if(!r.timing)return r;
  const rule=r.damageTrigger?'TAKE_DAMAGE':r.triggerRule||'DEFAULT',grid=['ACTIVE_RANGE','SKILL_RANGE','CUSTOM_RANGE'].includes(rule)?r.triggerRange:r.initial;
  let first=r.firstCast,bossContact=false;
  if(!['NEVER','MANUAL','TAKE_DAMAGE'].includes(rule)&&!r.triggerHeal&&!r.triggerAllies)for(const t of targets.filter(t=>t.boss)){
   if(t.flying&&!r.baseAir&&!r.triggerAir&&!['SKILL_RANGE','CUSTOM_RANGE'].includes(rule))continue;
   let elapsed=t.profileTime||0;for(const sample of t.samples){if(sample.keys.some(k=>grid.has(k))){first=Math.min(first,Math.max(r.firstReady,elapsed));bossContact=true;break;}elapsed+=sample.weight;}
  }
  const uptime=Number.isFinite(first)?activeSeconds(first,r.duration,r.cooldown,horizon)/horizon:0;
  const original=profiles[i],scale=original.uptime>0?uptime/original.uptime:0;
  const healPhases=original.healPhases.map(h=>({...h,weight:h.contactPhase==='on'?h.weight*scale:h.weight}));
  return {...r,firstCast:first,uptime,healPhases,bossTrigger:bossContact,triggerOpportunity:Number.isFinite(first)};
 });
}
