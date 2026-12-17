// Covenant-independent counter preparation. Only briefing tags and the already
// revealed composition are inputs; this module never reads a wave or timeline.
import {assets} from './identity.mjs';
import {hasIntrinsicStealth} from '../operations-common/enemy-capabilities.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function visibleCounterNeeds(o,c){
 const enemies=o.own.nextEnemies||[],tags=o.public.factions||[];
 // Factions describe the draw pool. Some members only regenerate or attack;
 // current-field reveal requires an intrinsic stealth kit on a visible enemy.
 const flying=enemies.filter(e=>e.fly),invisible=enemies.some(e=>hasIntrinsicStealth(e.enemyKey));
 return{airKnown:tags.includes('FLY')||flying.length>0,airNow:flying.length>0,airCount:flying.reduce((n,e)=>n+(e.count||1),0),
  stealthKnown:tags.includes('INVISIBLE')||invisible,stealthNow:invisible,
  airGoal:tags.includes('FLY')||flying.length?2:0,revealGoal:tags.includes('INVISIBLE')||invisible?1:0,
  provenance:{briefing:'m.public.factions, displayed by public/js/screens/briefing.js',current:'aggregated m.private.nextEnemies; no future round or exact spawn time'},
  status:'conditional-roster-preparation-not-zero-leak-certificate'};
}
export function counterKit(p,c){
 const r=c.chess[p.id];if(!r)return{uid:p.uid,primaryAir:0,supportAir:0,reveal:0};
 const damage=['phys','arts','true'].includes(r.dmgType),range=r.rangeGrid||[],reach=Math.max(0,...range.map(x=>x[1]||0));
 const longRange=reach>=2&&range.length>=6;
 // Short-range shot protectors, agents, burst stuns and attack-healers help,
 // but adding several such labels must not invent two sustained AA shooters.
 const primary=damage&&r.canHitFly&&longRange&&['SNIPER','CASTER','SUPPORT'].includes(r.profession)&&r.subProfessionId!=='bard';
 const strength=clamp((r.stats?.atk||0)/Math.max(.5,r.stats?.bat||1.6)/400,.45,1.4);
 const primaryAir=primary?(r.isGolden?1.15:1):0;
 const supportAir=!primary&&damage&&r.canHitFly?(longRange?.35:.2):0;
 // Native Ines sentry reveals without waiting for her selected skill. This
 // is an explicit checked ability, not an assumption about all vanguards.
 const reveal=r.baseId==='chess_char_4_04_a'?1:0;
 return{uid:p.uid,name:r.canonicalFullName,primaryAir,supportAir,airStrength:primary?strength:0,reveal,source:'locked-base-attack-eligibility-and-range; Ines native sentry',skillTiming:'not-certified'};
}
export function counterCoverage(ps,c){
 const kits=ps.map(p=>counterKit(p,c)),primary=kits.reduce((s,k)=>s+k.primaryAir,0),support=Math.min(.6,kits.reduce((s,k)=>s+k.supportAir,0));
 return{primary,support,air:primary+support,shooters:kits.filter(k=>k.primaryAir>0).length,reveal:Math.min(1,kits.reduce((s,k)=>s+k.reveal,0)),kits};
}
export function reserveCounterValue(o,c){
 const needs=visibleCounterNeeds(o,c),coverage=counterCoverage(assets(o).filter(p=>p.kind==='chess'),c);
 return{value:Math.min(needs.airGoal,coverage.primary)*5+Math.min(needs.revealGoal,coverage.reveal)*7,needs,coverage};
}
export function counterOption(before,after,c){
 const a=reserveCounterValue(before,c),b=reserveCounterValue(after,c);
 return{gain:b.value-a.value,before:a.coverage,after:b.coverage,needs:a.needs};
}
export function counterFieldScore(o,c,ps){
 const needs=visibleCounterNeeds(o,c),coverage=counterCoverage(ps,c),unmet=[];let value=0;
 if(needs.airNow){
  const goal=o.public.round>=4?2:1,gap=Math.max(0,goal-coverage.air);
  value+=Math.min(goal,coverage.air)*4-gap*15;
  if(gap>.01)unmet.push({id:'sustained-anti-air',required:goal,available:coverage.air,shooters:coverage.shooters,status:'roster-potential-not-range-certificate'});
 }
 if(needs.stealthNow){value+=coverage.reveal*9;if(!coverage.reveal)unmet.push({id:'reveal',status:'no-verified-native-reveal; blocking-alone-not-certified'});}
 return{value,needs,coverage,unmet};
}
