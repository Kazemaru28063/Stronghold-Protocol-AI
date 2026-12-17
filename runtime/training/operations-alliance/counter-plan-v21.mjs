import {calibrateAirField,calibrateAirReserve} from './air-effectiveness-v131.mjs';
import {assets} from './identity.mjs';
import {visibleCounterNeeds as originalNeeds,counterKit as originalKit,counterCoverage as originalCoverage,counterFieldScore as originalField} from '../operations-cover/counter-plan.mjs';
export function visibleCounterNeeds(o,c){
 const base=originalNeeds(o,c),tags=o.public.factions||[],now=(o.own.nextEnemies||[]),has=tag=>now.some(e=>(c.enemies[e.enemyKey]?.acTypes||[]).includes(tag));
 return{...base,timesKnown:tags.includes('TIMES')||has('TIMES'),timesNow:has('TIMES'),timesAirNow:now.some(e=>e.fly&&(c.enemies[e.enemyKey]?.acTypes||[]).includes('TIMES')),elementKnown:tags.includes('ELEMENT')||has('ELEMENT'),elementNow:has('ELEMENT'),dotNow:has('DOT'),reflectionNow:has('REFLECTION')};
}
export function counterKit(p,c){
 const base=originalKit(p,c),r=c.chess[p.id];if(!r)return{...base,hitGround:0,hitAir:0,elementMedic:0};
 const can=['phys','arts','true'].includes(r.dmgType),speed=(r.stats?.aspd||100)/100/Math.max(.4,r.stats?.bat||1.6),hits=Math.min(3,r.skill?.bb?.['attack@times']||r.skill?.bb?.['attack@attack_times']||1);
 // Tinman's ground skill has useful repeated hits but a real startup/blackout.
 const broad=(r.rangeGrid||[]).length>=6;
 const hitGround=r.canonicalFullName==='锡人'?(r.isGolden?2.2:1.5):can?Math.min(1.5,speed*hits)*(broad?1:.2):0;
 const revealConditional=r.canonicalFullName==='凛御银灰'&&['skchr_svash2_2','skchr_svash2_3'].includes(r.skill?.skillId);
 return{...base,reveal:base.reveal|| (revealConditional?.35:0),revealConditional:!!revealConditional,hitGround,hitAir:r.canonicalFullName==='锡人'?.15:r.canHitFly?hitGround:0,elementMedic:r.subProfessionId==='wandermedic'?1:0,hitScope:'public base cadence plus reviewed Tinman ground skill; no claim of guaranteed hit count'};
}
export function counterCoverage(ps,c){const base=originalCoverage(ps,c),kits=ps.map(p=>counterKit(p,c));return{...base,kits,hitGround:kits.map(k=>k.hitGround).sort((a,b)=>b-a).slice(0,2).reduce((s,n)=>s+n,0),hitAir:kits.map(k=>k.hitAir).sort((a,b)=>b-a).slice(0,2).reduce((s,n)=>s+n,0),elementMedic:Math.min(1,kits.reduce((s,k)=>s+k.elementMedic,0))};}
export function reserveCounterValue(o,c,options={}){const needs=visibleCounterNeeds(o,c),coverage=counterCoverage(assets(o).filter(p=>p.kind==='chess'),c),scale=options.counterExtrasScale??1,value=Math.min(needs.airGoal,coverage.primary)*5+Math.min(needs.revealGoal,coverage.reveal)*7+scale*((needs.timesKnown?Math.min(2.5,coverage.hitGround)*2.5:0)+(needs.elementKnown?coverage.elementMedic*3:0));return calibrateAirReserve(o,c,assets(o).filter(p=>p.kind==='chess'),options,{value,needs,coverage,counterExtrasScale:scale});}
export function counterOption(before,after,c,options={}){const a=reserveCounterValue(before,c,options),b=reserveCounterValue(after,c,options);return{gain:b.value-a.value,before:a.coverage,after:b.coverage,needs:a.needs,counterExtrasScale:a.counterExtrasScale};}
export function counterFieldScore(o,c,ps,options={}){const base=originalField(o,c,ps),needs=visibleCounterNeeds(o,c),coverage=counterCoverage(ps,c),unmet=[...base.unmet],scale=options.counterExtrasScale??1;let value=base.value;
 if(needs.stealthNow&&coverage.reveal>base.coverage.reveal){value+=(coverage.reveal-base.coverage.reveal)*9;unmet.push({id:'conditional-reveal',status:'Silverash skill contact only; Ines still preferred'});}
 if(needs.timesNow){const hits=needs.timesAirNow?coverage.hitAir:coverage.hitGround,gap=Math.max(0,2-hits);value+=scale*(Math.min(2,hits)*2-gap*7);if(gap>0)unmet.push({id:'effective-hit-count',available:hits,required:2,status:'startup/contact unverified'});}
 if(needs.elementNow){value+=scale*coverage.elementMedic*3;if(!coverage.elementMedic)unmet.push({id:'elemental-recovery',status:'ordinary HP healing does not remove elemental buildup'});}
 return calibrateAirField(o,c,ps,options,{...base,value,needs,coverage,unmet});
}
