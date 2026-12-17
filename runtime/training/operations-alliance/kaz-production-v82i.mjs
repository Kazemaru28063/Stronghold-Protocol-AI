import {probabilityLayerCap} from '../operations-cover/layer-cap.mjs';
import {pieceBonds} from './membership.mjs';
import {assets} from './identity.mjs';
export const KAZ_HELPERS=['空弦','断崖','引星棘刺'];
const clamp=x=>Math.max(0,Math.min(1,x));
// Keep the pre-existing 20-second pressure horizon; it is an opportunity prior,
// not a prediction that this receiver will be targeted for 20 seconds.
const PRESSURE_WINDOW=20;
const countOf=e=>Math.max(0,e.count??1);
const flying=(e,enemy)=>e.fly??(enemy.isFlyEnemy||enemy.stats?.motion==='FLY');
// ai.js enemyAttack/attackTargets: MELEE only hits its blocker; a non-melee
// enemy with positive range can target a deployed ground operator regardless
// of the ENEMY's motion. Gravel cannot block flying enemies (blocking.js).
// Current content canTarget exclusions reject flying allies, not ground Gravel.
// This public-data prior does not execute content, infer target priority, or
// promise contact. Conditional phases, splash and status effects need combat.
export function gravelThreat(e,c){
 const enemy=c.enemies[e.enemyKey]||{},st=enemy.stats||{},fly=!!flying(e,enemy),type=st.dmgType??enemy.dmgType;
 const atk=Math.max(0,st.atk||0),range=Math.max(0,st.rangeRadius||0),way=enemy.applyWay;
 const base={enemyKey:e.enemyKey,count:countOf(e),fly,type,atk,range,applyWay:way};
 if(!atk||type==='none'||type==='heal'||way==='NONE')return {...base,eligible:false,reason:'no-damaging-attack'};
 if(!['MELEE','RANGED','ALL'].includes(way))return {...base,eligible:false,reason:'unknown-attack-mode'};
 if(fly&&(way==='MELEE'||!range))return {...base,eligible:false,reason:'no-ground-blocker-or-ranged-reach'};
 // fly.js sets noAttack for these two one-shot abilities. Both deal 100% ATK
 // once: boomb then leaves, nhfly dives and self-destructs. Amortize ONE hit
 // over the existing window, never fictitious repeated attacks at stats.bat.
 const once=['enemy_1040_bombd','enemy_1269_nhfly'].includes(e.enemyKey);
 return {...base,eligible:true,mode:once?'one-shot':'normal-attack',interval:once?PRESSURE_WINDOW:Math.max(.5,st.bat||1.6),reason:once?'native-one-shot-ground-damage':fly?'ranged-can-target-ground':'ground-contact-or-range'};
}
// Strategic reward only. The native revival formula still reaches 100% at 205.
// Do not reward surplus Indom or incidental Skillful layers in this route.
export function kazLayerWeight(id,counts){
 if(!counts[id]?.active||counts[id]?.disabled)return 0;
 if(id==='kazimierzShip')return 1;
 if(id==='raidShip')return .65;
 if(id==='indomShip'){const l=counts[id].layers||0;return l>=probabilityLayerCap(id)?0:l<150?2:.35*(probabilityLayerCap(id)-l)/55;}
 // Incidental Precision is outside this fixed route and has no layer value.
 return 0;
}
export function kazProductionContext(o,c,ps,counts){
 const allEnemies=o.own.nextEnemies||[],ground=allEnemies.filter(e=>!flying(e,c.enemies[e.enemyKey]||{}));
 const groundCount=ground.reduce((s,e)=>s+countOf(e),0),total=allEnemies.reduce((s,e)=>s+countOf(e),0);
 const threats=allEnemies.map(e=>gravelThreat(e,c)),attackers=threats.filter(e=>e.eligible);
 const pressureCount=attackers.reduce((s,e)=>s+e.count,0),airAttackers=attackers.filter(e=>e.fly).reduce((s,e)=>s+e.count,0);
 const gravel=ps.filter(p=>c.chess[p.id]?.canonicalFullName==='砾');
 const fallback=Object.values(c.chess).find(r=>!r.isGolden&&r.canonicalFullName==='砾');
 const receivers=gravel.length?gravel:[{id:fallback.chessId,items:[]}];
 const receiverPressure=p=>{const r=c.chess[p.id],hp=r.stats.maxHp,def=r.stats.def*(1+(r.skill?.bb?.def||0)*.5),res=r.stats.res||0;
  const incoming=pressureCount?attackers.reduce((s,e)=>{const damage=e.type==='arts'?e.atk*(1-res/100):e.type==='true'?e.atk:Math.max(e.atk*.05,e.atk-def);return s+e.count*damage/e.interval;},0)/pressureCount:0;
  const solvent=(p.items||[]).some(it=>c.items[it.id]?.name==='源石溶剂');
  const dps=incoming*Math.min(2,Math.max(1,pressureCount/10))+(solvent?60:0);
  const pressure=total?clamp((PRESSURE_WINDOW*dps/hp-.2)/1.8):.5;
  return {uid:p.uid,solvent,estimatedIncomingDps:dps,pressure,deathOpportunity:pressure*(solvent?1:total?pressureCount/total:1)};
 };
 const perGravel=receivers.map(receiverPressure);
 // Blemishine's movement prior is about the public wave, not which Gravel
 // happens to be selected. A fixed ordinary, unequipped reference preserves
 // the existing weak/strong-wave scale without letting an extra fragile
 // Gravel lower the value of an unchanged Blemishine. This is still a prior,
 // not a native raid-movement or healing prediction.
 const raidMovementPressure=receiverPressure({id:fallback.chessId,items:[]}).pressure;
 const pressure=perGravel.reduce((n,x)=>n+x.pressure,0)/perGravel.length,dps=perGravel.reduce((n,x)=>n+x.estimatedIncomingDps,0)/perGravel.length;
 const revive=counts.indomShip?.active?Math.min(1,(c.bonds.indomShip.bb.base_prob||0)+(c.bonds.indomShip.bb.prob_per_stack||0)*(counts.indomShip.layers||0)):0;
 // Do not advertise Blemishine's movement on an air-only wave: Raid requires
 // a ground target. Without either movement or death opportunity, abstain.
 const preferredProducer=groundCount?pressure>=.5?'砾':'瑕光':perGravel.some(x=>x.deathOpportunity>0)?'砾':null;
 return {pressure,perGravel,raidMovementPressure,deathOpportunity:perGravel.reduce((n,x)=>n+x.deathOpportunity,0)/perGravel.length,groundShare:total?groundCount/total:1,groundCount,groundTargetThreatCount:pressureCount,airGroundAttackThreatCount:airAttackers,threats,visibleEnemyCount:total,estimatedIncomingDps:dps,reviveProbability:revive,
  preferredProducer,scope:'Visible-wave opportunity prior; not a guarantee of contact, death, raid movement or survival. Native combat decides.'};
}
export function positionalGrowth(p,g,ps,counts,c,spec,o){
 const native=ps.filter(x=>['砾','瑕光'].includes(c.chess[x.id]?.canonicalFullName));
 const all=assets(o).filter(x=>x.kind==='chess'&&['砾','瑕光'].includes(c.chess[x.id]?.canonicalFullName));
 const availableExtra=all.filter(x=>!ps.some(y=>y.uid===x.uid));
 // A helper's transferable Kaz/Raid/Indom value survives after Indom150.
 // Its own incidental Skillful is deliberately worth zero.
 const weight=x=>pieceBonds(x,c).reduce((n,id)=>n+kazLayerWeight(id,counts),0);
 const candidates=ps.filter(x=>x.uid!==p.uid).map(x=>({x,value:weight(x)})).sort((a,b)=>b.value-a.value);
 const target=candidates[0],scale=(g.bb?.count||3)/3;
 const fallback=native.length>=3&&availableExtra.length?.35:1;
 const homeValue=(pieceBonds(p,c).includes('kazimierzShip')?.4:0)+(target&&pieceBonds(target.x,c).includes('kazimierzShip')?.65:0);
 const value=(weight(p)*.4+(target?.value||0)*.65)*scale*fallback;
 return {value,homeValue:homeValue*scale*fallback,sideValue:value-homeValue*scale*fallback,targetUid:target?.value?target.x.uid:null,skillfulValue:0,availableNativeExtras:availableExtra.length,fallbackScale:fallback,scope:'One legal front/behind recipient still required; no separate Skillful reward'};
}
// The strongest instance is the single-producer baseline already represented
// by the route's normal terms. Only the remaining instances get the existing
// duplicate coefficients. Sorting values (never UIDs or inventory order) is
// permutation-invariant and cannot inflate the old order-dependent maximum.
export function additionalProduction(values){return [...values].sort((a,b)=>b-a).slice(1).reduce((n,v,i)=>n+v*(i===0?1:.65),0);}
export function kazGrowth(o,c,ps,counts,options={}){
 if(options.route!=='kazimierz'||!counts.kazimierzShip?.active)return {value:0,phase:'inactive'};
 const name=p=>c.chess[p.id].canonicalFullName,gravel=ps.filter(p=>name(p)==='砾'),blem=ps.filter(p=>name(p)==='瑕光'),far=ps.filter(p=>name(p)==='远牙');
 const high=options.tempoK>=.5||options.kazMode==='indom',indom=high&&counts.indomShip?.active,raid=counts.raidShip?.active;
 const context=kazProductionContext(o,c,ps,counts),layers=counts.indomShip?.layers||0;
 const opportunity=context.deathOpportunity;
 const repeatGravel=indom?additionalProduction(gravel.map(p=>(layers>=150?5:3)*(.25+.75*(context.perGravel.find(x=>x.uid===p.uid)?.deathOpportunity||0)))):0;
 const repeatBlem=raid?additionalProduction(blem.map(p=>(c.chess[p.id].isGolden?1.5:1)*(2.2+2*(1-context.raidMovementPressure))*context.groundShare)):0;
 // Far grants one rightmost recipient per row. Estimate distinct recipients,
 // not average roster pressure: an extra low-pressure Gravel cannot remove
 // the existing solvent Gravel's opportunity. Geometry is still unverified.
 // The ordinary fallback is a pressure reference, never a deployed receiver.
 const receiverCycles=[
  ...(indom&&gravel.length?context.perGravel.map(x=>1+x.deathOpportunity*Math.min(7,2/Math.max(.25,1-context.reviveProbability))):[]),
  ...(raid?blem.map(()=>context.groundShare?3*context.groundShare:0):[]),
 ].filter(x=>x>0).sort((a,b)=>b-a);
 const cycles=receiverCycles[0]||0;
 const grants=far.map(p=>({cap:c.chess[p.id].isGolden?48:24,amount:c.chess[p.id].isGolden?8:4})).sort((a,b)=>b.amount-a.amount);
 const grantValue=grants.slice(0,receiverCycles.length).reduce((v,g,i)=>v+4+Math.min(g.cap,receiverCycles[i]*g.amount)*.25,0);
 return {value:repeatGravel+repeatBlem+grantValue,phase:layers<150?'indom-startup':'kaz-and-raid',repeatValue:repeatGravel+repeatBlem,repeatGravel,repeatBlem,grantValue,producerCount:gravel.length+blem.length,context,assumedCycles:cycles,receiverCycles,skillfulValue:0,scope:'Distinct production instances; actual deployment events and per-unit caps require native verification'};
}
