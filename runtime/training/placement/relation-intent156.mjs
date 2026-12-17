// Public-state planning potentials. Imaginary poses are used ONLY by the pure
// preparation ledger, never applied to Match, a tactical scorer or a network.
import {data} from './environment.mjs';
import {frontOf} from './relations-v127.mjs';
import {layerGainRoom} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
import {layerGainRoom as probabilityRoom} from '../operations-cover/layer-cap.mjs';
const split=x=>String(x||'').split(',').filter(Boolean);
const bonds=(p,g,i)=>g.bbStr?.bond_type==='bond_self'?p.bonds[i].filter(x=>p.active.includes(x)):split(g.bbStr?.bond_id).filter(x=>p.active.includes(x));
export const intentHolds156=(a,b,e)=>!a||!b||(e.spatial==='adjacent'?Math.abs(+a.key.split(',')[0]-b.key.split(',')[0])+Math.abs(+a.key.split(',')[1]-b.key.split(',')[1])===1:frontOf(...a.key.split(',').map(Number),a.dir,e.k??1).join(',')===b.key);
export const edgeAtoms156=e=>[e,...(e.requires||[]).flatMap(edgeAtoms156)];
export const optionHolds156=(layout,e)=>edgeAtoms156(e).every(a=>intentHolds156(layout[a.source],layout[a.target],a));
export function compileIntents156(p,ep){
 const groups=[],unknown=[],horizon=p.s.wave.timeLimit||90;
 const profiles=p.recs.map((_,i)=>ep.fp.profile(i,p.base[i],false));
 function value(gains){
  return Object.entries(gains).reduce((total,[id,count])=>{
   const before=p.s.layers[id]||0;
   const effective=Math.min(layerGainRoom(before,count),probabilityRoom(id,before),p.s.weights.bondGainCaps?.[id]??Infinity);
   return total+Math.max(0,effective)*(p.s.weights.bonds?.[id]??p.s.weights.layer??1);
  },0);
 }
 function virtual(source,target,k=1){
  const l=p.recs.map((_,j)=>({key:'0,'+(20+j*2),dir:'RIGHT'}));l[source]={key:'0,0',dir:'RIGHT'};
  if(target!=null)l[target]={key:frontOf(0,0,'RIGHT',k).join(','),dir:'RIGHT'};return l;
 }
 function events(i,g){
  const r=profiles[i],cap=g.bb?.max_add_count_per_battle;
  if(/event_selfdead$/.test(g.effectKey))return 0; // No unlimited-death fantasy.
  if(/event_onstart$/.test(g.effectKey))return 1;
  if(/event_useskill$/.test(g.effectKey)){
   if(!r.timing||['NEVER','MANUAL'].includes(r.triggerRule)||!Number.isFinite(r.firstReady)||r.firstReady>horizon)return 0;
   const period=r.cooldown>0?r.cooldown:Infinity;
   return Math.min(Number.isFinite(cap)?cap/Math.max(1,g.bb.bond_add_count||1):Infinity,1+Math.floor((horizon-r.firstReady)/period));
  }
  // Other finite events remain a documented upper-opportunity proxy.
  if(Number.isFinite(cap))return cap/Math.max(1,g.bb.bond_add_count||1);
  if(/consume_ammo$/.test(g.effectKey))return r.ammo?Math.floor(horizon/Math.max(.1,r.stats.interval||r.stats.bat||1)/Math.max(1,g.bb.consume_count||1)):0;
  return 0;
 }
 for(let source=0;source<p.gs.length;source++)for(const g of p.gs[source]){
  const key=g.effectKey,options=[];
  if(key==='SERVER_ADD_BOND_POSITION'||key.startsWith('SERVER_FRONT_SAME_EFFECT_')||(['SERVER_TRIGGER_ANOTHER','SERVER_TRIGGER_FRONT_COUNT'].includes(key)&&(g.bbStr.scope==='front'||key==='SERVER_TRIGGER_FRONT_COUNT'))){
   const type=key==='SERVER_ADD_BOND_POSITION'?'position':key.startsWith('SERVER_FRONT_SAME_EFFECT_')?'copy':'trigger';
   for(let target=0;target<p.recs.length;target++)if(target!==source){
    const steps=key==='SERVER_TRIGGER_FRONT_COUNT'?Math.min(8,g.bb.count||1):1;
    for(let step=1;step<=steps;step++){
     const k=type==='position'&&g.bbStr.dir==='behind'?-1:step;
     const l=virtual(source,target,k),empty=virtual(source,null),fact=p.staticGrowth(l,{onlyUnit:source,onlyEvent:g.eventType,copyTargets:type==='copy'?{[source]:target}:null}),base=p.staticGrowth(empty,{onlyUnit:source,onlyEvent:g.eventType,copyTargets:type==='copy'?{[source]:-1}:null});
     const gains=Object.fromEntries(new Set([...Object.keys(fact.gains),...Object.keys(base.gains)]).values().map(id=>[id,(fact.gains[id]||0)-(base.gains[id]||0)]));
     const weight=Math.max(0,value(gains)+(fact.talentReward||0)-(base.talentReward||0));
     if(weight>0)options.push({source,target,k,type,spatial:'front',weight,gains,garrisonId:g.garrisonId,potential:'ideal-prep-ledger; row requirements assumed feasible',unknown:fact.unknown});
    }
   }
  }else if(key==='act1autochess_gar_event_addition_cnt'){
   for(let target=0;target<p.recs.length;target++)if(target!==source){
    const gains={};for(const child of p.gs[target].filter(x=>x.eventType==='IN_BATTLE'&&x.effectType==='ADD_BOND'))for(const id of bonds(p,child,target))gains[id]=(gains[id]||0)+events(target,child)*(g.bb.extra_cnt||1);
    const weight=value(gains);if(weight>0)options.push({source,target,k:1,type:'battle',spatial:'front',weight,gains,garrisonId:g.garrisonId,potential:'finite ideal event opportunities; survival/contact not assumed actual'});
   }
  }else if(key==='ADD_BOND'&&g.battleRuneKey==='give_garrison_to_front'){
   const child=data.garrisons[g.bbStr.give_garrison_id];if(child)for(let target=0;target<p.recs.length;target++)if(target!==source){const gains=Object.fromEntries(bonds(p,child,target).map(id=>[id,events(target,child)*(child.bb.bond_add_count||1)])),weight=value(gains);if(weight>0)options.push({source,target,k:1,type:'grant',spatial:'front',weight,gains,garrisonId:g.garrisonId,potential:'finite recipient skill events'});}
  }else if(/consume_ammo$/.test(key)&&g.bbStr.range_id==='x-5'){
   for(let target=0;target<p.recs.length;target++)if(target!==source&&profiles[target].ammo){const count=Math.floor(horizon/Math.max(.1,profiles[target].stats.interval||profiles[target].stats.bat||1)/Math.max(1,g.bb.consume_count||1))*(g.bb.bond_add_count||1),gains=Object.fromEntries(bonds(p,g,source).map(id=>[id,count])),weight=value(gains);if(weight>0)options.push({source,target,type:'ammo',spatial:'adjacent',weight,gains,garrisonId:g.garrisonId,potential:'primary ammo neighbor only; ideal contact'});}
  }
  if(options.length)groups.push(options.sort((a,b)=>b.weight-a.weight||a.target-b.target));
  else if(['SERVER_FRONT_SAME_EFFECT_PREP_FIN','SERVER_TRIGGER_ANOTHER','act1autochess_gar_event_addition_cnt','ADD_BOND'].includes(key))unknown.push({source,garrisonId:g.garrisonId,key,reason:'no positive supported objective opportunity; not proof of uselessness'});
 }
 return {groups,profiles,unknown,scope:'Ideal potentials choose construction order only. Real complete-board objective unchanged.'};
}
