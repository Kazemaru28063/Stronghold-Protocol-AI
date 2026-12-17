import {constructionTactics157} from './construction-tactics157.mjs';
import {layerGainRoom} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
// A self-triggering grower may have no directed edge at all. Its finite skill
// opportunities still affect which neighborhood is constructed first. Pure
// preparation/on-acquire production and death talents do not receive this prior.
export function constructionTactics158(p,ep,initial){
 const base=constructionTactics157(p,ep,initial),horizon=p.s.wave.timeLimit||90,nodePotential=[],details=[];
 for(let i=0;i<p.recs.length;i++){
  const r=ep.fp.profile(i,initial[i],false),gains={};
  for(const g of p.gs[i])if(g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND'&&/event_useskill$/.test(g.effectKey)){
   if(!r.timing||['NEVER','MANUAL'].includes(r.triggerRule)||!Number.isFinite(r.firstReady)||r.firstReady>horizon)continue;
   const per=g.bb.bond_add_count||1,n=Math.min(Number.isFinite(g.bb.max_add_count_per_battle)?g.bb.max_add_count_per_battle/per:Infinity,1+Math.floor((horizon-r.firstReady)/(r.cooldown>0?r.cooldown:Infinity)));
   const ids=(g.bbStr.bond_type==='bond_self'?p.bonds[i]:String(g.bbStr.bond_id||'').split(',')).filter(id=>p.active.includes(id));
   for(const id of ids)gains[id]=(gains[id]||0)+per*n;
  }
  const value=Object.entries(gains).reduce((n,[id,count])=>n+Math.min(layerGainRoom(p.s.layers[id]||0,count),p.s.weights.bondGainCaps?.[id]??Infinity)*(p.s.weights.bonds?.[id]??p.s.weights.layer??1),0);
  nodePotential.push(Math.max(0,value));details.push({unit:i,gains,value,scope:'finite ideal self-skill opportunities, not actual casts'});
 }
 const peak=Math.max(1,...nodePotential);
 function placementPrior(i,q,layout,mode){
  const x=base.at(i,q),relative=nodePotential[i]/peak;
  // Actual trigger geometry is needed before an early position gets credit.
  // Survival remains governed by the durability-conditioned prior and native
  // evaluation; no guaranteed cast, kill or avoided leak is added to rewards.
  return base.placementPrior(i,q,layout,mode)+relative*.6*x.triggerShare;
 }
 return {...base,nodePotential,nodePotentialDetails:details,placementPrior,scope:base.scope+' Finite self-skill growers also influence construction order.'};
}
