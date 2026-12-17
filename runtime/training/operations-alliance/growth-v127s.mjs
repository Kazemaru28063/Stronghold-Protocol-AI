import {pendingCountedProduction} from '../operations-common/prep-production.mjs';
import {equipmentProductionValue,bestPrepStartCopy,ordinaryGrowthHorizon} from '../operations-common/equipment-production.mjs';
import {assets} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {castOpportunity} from './role-value.mjs';
import {gainEstimate} from './mechanisms-v21.mjs';
import {fixedPreference} from './fixed-preferences-v127s.mjs';
import {routeSpec} from './routes-v127s.mjs';

// Values use native event metadata. Contact, future purchases and geometry
// remain declared estimates; a proposed recipient is not a successful grant.
export function threeRouteGrowth(o,c,ps,counts,options){
 const spec=routeSpec(o,options),pref=fixedPreference(o,c,options),all=assets(o).filter(p=>p.kind==='chess');
 const hand=all.filter(p=>!ps.some(x=>x.uid===p.uid)).length;
 const looseCount=assets(o).filter(p=>p.kind==='item').length;
 let nextPrepEquipment=0;
 const copyHorizon=options.route==='sargon'&&o.public.round<14?Math.min(1,ordinaryGrowthHorizon(o.public.round)):1;
 const gains=gainEstimate(o,options),spent=Math.max(0,options.spendLedger?.round===o.public.round?options.spendLedger.count:0);
 const refreshed=Math.max(0,options.refreshLedger?.round===o.public.round?options.refreshLedger.count:0);
 const weight=(id,allowInactive=false)=>(counts[id]?.active||allowInactive)&&!counts[id]?.disabled&&[spec.home,...spec.side].includes(id)?pref.bondWeight(id,counts[id]?.count||0)*Math.max(0,Math.min(1,(999-(counts[id]?.layers||0))/30)):0;
 const split=s=>String(s||'').split(',').filter(Boolean),own=p=>pieceBonds(p,c),weighted=ids=>ids.reduce((n,id)=>n+weight(id),0);
 const rows=[],bestTarget=(p,fn)=>ps.filter(x=>x.uid!==p.uid).map(x=>({p:x,...fn(x)})).sort((a,b)=>(b.known+b.future)-(a.known+a.future))[0];
 function simple(g,carrier,mode='current'){
  const bb=g.bb||{},bs=g.bbStr||{},effect=g.effectKey,event=g.eventType;
  let ids=bs.bond?split(bs.bond):bs.bond_type==='bond_self'?own(carrier):bs.bond_id?split(bs.bond_id):own(carrier);
  if(bs.bond_type==='bond_actived_maxstack'){
   const active=Object.entries(counts).filter(([,v])=>v.active&&!v.disabled),top=Math.max(0,...active.map(([,v])=>v.layers||0));
   ids=active.filter(([,v])=>(v.layers||0)===top).map(([id])=>id);
  }
  // Native SERVER_GAIN effects such as Honeysuckle explicitly grant layers
  // without an active bond. This exception is not a generic activation bonus.
  const allowInactive=mode==='trigger'&&event==='SERVER_GAIN'&&String(g.desc||'').includes('无需激活');
  const w=ids.reduce((n,id)=>n+weight(id,allowInactive),0)/(bs.bond_type==='bond_actived_maxstack'?Math.max(1,ids.length):1),scale=.3;
  if(event==='SERVER_GAIN'&&mode!=='trigger')return{known:0,future:0};
  const pending=pendingCountedProduction(g,{gained:gains.observed,spent,refreshed});
  if(pending!==null)return{known:pending*w*scale,future:0};
  const equipment=equipmentProductionValue(o,g,looseCount);if(equipment)return equipment;
  if(effect==='SERVER_ADD_BOND_IN_HAND'){
   const amount=all.filter(x=>!ps.some(p=>p.uid===x.uid)).reduce((n,x)=>n+weighted(own(x)),0)*(bb.count||0)*scale;
   return {known:event==='SERVER_PREP_FIN'?amount:0,future:amount};
  }
  if(effect==='SERVER_ADD_BOND_CHESS_ALL')return{known:event==='SERVER_PREP_FIN'?(bb.count||0)*w*scale:0,future:(bb.count||0)*w*scale};
  if(effect==='SERVER_ADD_BOND')return{known:event==='SERVER_PREP_FIN'?(bb.count||0)*w*scale:0,future:(bb.count||0)*w*scale};
  if(effect==='SERVER_ADD_BOND_METHOD'){
   const amount=bs.add_method==='hand_count'?hand*(bb.multi||1):bs.add_method==='round_gain_char'?(mode==='current'?gains.observed:3)*(bb.multi||1):0;
   return{known:event==='SERVER_PREP_FIN'?amount*w*scale:0,future:(bs.add_method==='round_gain_char'?3*(bb.multi||1):amount)*w*scale};
  }
  if(effect==='SERVER_ADD_BOND_ROUND_COIN_COST')return{known:Math.floor(spent/Math.max(1,bb.count||1))*(bb.layer||0)*w*scale,future:Math.floor(12/Math.max(1,bb.count||1))*(bb.layer||0)*w*scale};
  if(effect==='SERVER_ADD_REFRESH_CNT_MULTIPLIER_BOND_LAYER')return{known:Math.min(bb.max_layer||Infinity,refreshed*(bb.multiplier||1))*w*scale,future:Math.min(bb.max_layer||Infinity,3*(bb.multiplier||1))*w*scale};
  if(event==='IN_BATTLE'&&/useskill/.test(effect)){
   const casts=castOpportunity(o,c,c.chess[carrier.id],ps).expected||0;
   return{known:0,future:Math.min(bb.max_add_count_per_battle||20,casts*(bb.bond_add_count||1))*w*.18};
  }
  if(event==='IN_BATTLE'&&/selfkillenemy/.test(effect)){
   const enemies=(o.own.nextEnemies||[]).reduce((n,e)=>n+(e.count||1),0),record=c.chess[carrier.id];
   // Kill credit is shared, never assume every ally receives every kill.
   const share=record.isGolden&&record.canonicalFullName==='荒芜拉普兰德'?.65:.20;
   return{known:0,future:Math.min(bb.max_add_count_per_battle||100,enemies*share/Math.max(1,bb.check_cnt||1)*(bb.bond_add_count||1))*w*.18};
  }
  if(event==='IN_BATTLE'&&/sleepstun_inrange/.test(effect)){
   const eligible=(o.own.nextEnemies||[]).filter(e=>!c.enemies[e.enemyKey]?.stats?.immunities?.sleep||!c.enemies[e.enemyKey]?.stats?.immunities?.stun).reduce((n,e)=>n+(e.count||1),0);
   return{known:0,future:Math.min(bb.max_add_count_per_battle||24,Math.max(2,eligible*.45)*(bb.bond_add_count||1))*w*.22};
  }
  return{known:0,future:0};
 }
 const gs=p=>(c.chess[p.id].garrisonIds||[]).map(id=>c.garrisons[id]).filter(Boolean);
 for(const p of ps){let known=0,future=0;const relationships=[];
  for(const g of gs(p)){
   const e=g.effectKey,bb=g.bb||{},bs=g.bbStr||{};
   if(e==='SERVER_ADD_BOND_POSITION'){
    const target=bestTarget(p,x=>({known:(bb.count||0)*weighted(own(x))*.3,future:(bb.count||0)*weighted(own(x))*.3}));
    const self=(bb.count||0)*weighted(own(p))*.3;
    known+=self+(target?.known||0)*.8;future+=self+(target?.future||0)*.8;
    if(target)relationships.push({targetUid:target.p.uid,kind:'front-or-behind',certainty:'potential; placement required'});
   }else if(e==='SERVER_FRONT_SAME_EFFECT_PREP_START'){
    const copy=bestPrepStartCopy(ps,p,gs,simple,copyHorizon);
    if(copy){
     future+=copy.future*.8;
     nextPrepEquipment+=copy.nextPrepEquipment*.8;
     relationships.push({targetUid:copy.target.uid,kind:'copy-prep-start',certainty:'next prep; placement and equipment capacity required'});
    }
   }else if(e==='SERVER_FRONT_SAME_EFFECT_PREP_FIN'){
    // The effect is copied onto this carrier. Copying Ines does NOT turn
    // Saria into Foresight; copying Dusk's explicitly named bonds does work.
    const target=bestTarget(p,x=>gs(x).filter(g=>g.eventType==='SERVER_PREP_FIN'&&g.effectKey!==e).reduce((a,g)=>{const q=simple(g,p);return{known:a.known+q.known,future:a.future+q.future};},{known:0,future:0}));
    if(target){known+=target.known*.8;future+=target.future*.8;relationships.push({targetUid:target.p.uid,kind:'copy-prep-finish'});}
   }else if(['SERVER_TRIGGER_ANOTHER','SERVER_TRIGGER_FRONT_COUNT'].includes(e)&&bs.event==='SERVER_GAIN'){
    const limit=e==='SERVER_TRIGGER_FRONT_COUNT'?Math.min(2,bb.count||1):1;
    const targets=ps.filter(x=>x.uid!==p.uid).map(x=>({p:x,value:gs(x).filter(g=>g.eventType==='SERVER_GAIN').reduce((n,g)=>n+simple(g,x,'trigger').future,0)})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value).slice(0,limit);
    for(const [i,target] of targets.entries()){future+=target.value*(i===0?.85:.65);relationships.push({targetUid:target.p.uid,kind:'next-prep-on-gain',frontDistance:i+1,certainty:'potential; placement required'});}
   }else if(g.battleRuneKey==='give_garrison_to_front'){
    const added=c.garrisons[bs.give_garrison_id],target=added&&bestTarget(p,x=>simple(added,x));
    if(target){future+=target.future*.7;relationships.push({targetUid:target.p.uid,kind:'grant-cast-stacking'});}
   }else if(e==='act1autochess_gar_event_addition_cnt'){
    // Same-elite amplifiers are de-duplicated natively. Keep one source of
    // each strength in the proxy rather than paying every copy for one target.
    const earlier=ps.some(x=>x.uid<p.uid&&c.chess[x.id].isGolden===c.chess[p.id].isGolden&&gs(x).some(z=>z.effectKey===e));
    if(!earlier){const target=bestTarget(p,x=>({known:0,future:gs(x).filter(z=>z.eventType==='IN_BATTLE').reduce((n,z)=>n+simple(z,x).future/Math.max(1,z.bb?.bond_add_count||1),0)*(bb.extra_cnt||1)}));if(target){future+=target.future*.65;relationships.push({targetUid:target.p.uid,kind:'battle-layer-amplifier'});}}
   }else {const q=simple(g,p);known+=q.known;future+=q.future;nextPrepEquipment+=q.nextPrepEquipment||0;}
  }
  if(known||future)rows.push({uid:p.uid,name:c.chess[p.id].canonicalFullName,value:future,knownPrepValue:known,relationships});
 }
 // Support's end-of-prep grant is a bond effect, not an operator garrison.
 // The three-route dispatch must not omit it while replacing the older
 // general estimator. Credit only actually active, planned/transition bonds.
 if(options.route==='sargon'&&options.tempoK<=.3&&counts.deputShip?.active){
  const bb=c.bonds.deputShip.bb,grant=counts.deputShip.count>=(bb.count||3)?bb.more_layer:bb.layer;
  const recipients=[...new Set([spec.home,...spec.side,'steadShip','deputShip'])].filter(id=>counts[id]?.active&&!counts[id]?.disabled&&pref.bondWeight(id,counts[id]?.count)>0);
  // Exact grants stay in the audit; their utility is not one-for-one with
  // a starter's skill events or a missing damage role. Assist is optional
  // midgame growth, and must not crowd out the functioning home engine.
  const utilityScale=options.lowSargonSupportScale??.1;
  const credit=recipients.reduce((n,id)=>n+grant*pref.bondWeight(id,counts[id].count)*Math.max(0,Math.min(1,(999-(counts[id].layers||0))/grant))*utilityScale,0);
  rows.push({name:'助力本轮确定加层',value:credit,knownPrepValue:credit,grant,recipients,relationships:[]});
 }
 return{value:rows.reduce((n,r)=>n+r.value,0),knownPrepValue:rows.reduce((n,r)=>n+r.knownPrepValue,0),nextPrepEquipment:options.route==='sargon'?nextPrepEquipment:0,rows,
  evidence:{observedAcquisitions:gains.observed,observedSpent:spent,observedRefreshes:refreshed,handCount:hand,countedProductionTiming:'current-prep-only; later resource production uncommitted'},scope:'Native effect metadata, explicit one-recipient feasibility discount; future resources and battle triggers are estimates'};
}

