// Native blackboard magnitudes; contact/exposure are explicitly uncertain.
// Values use the same role units as roster scoring, never layers as currency.
import {pieceBonds} from './membership.mjs';
import {castOpportunity} from './role-value.mjs';
const num=(x,d=0)=>Number.isFinite(x)?x:d,clamp=x=>Math.max(0,Math.min(1,x));
export const RECIPIENT_BONDS=['raidShip','skillfulShip','indomShip','swiftShip'];
export function recipientBondBenefit(id,o,c,ps,rs,counts){
 const state=counts[id],bb=c.bonds[id]?.bb||{},layers=num(state?.layers),rows=[];
 if(!state?.active)return{value:0,rows,layers};
 const isMember=(p,b)=>pieceBonds(p,c).includes(b),air=(o.own.nextEnemies||[]).some(e=>e.fly);
 const ground=!(o.own.nextEnemies||[]).length||(o.own.nextEnemies||[]).some(e=>!e.fly);
 const rateValue=(r,rec)=>num(r.ground)*1.6+num(r.air)*(air?2:.1)+(rec.dmgType==='heal'?num(r.direct)*1.7:0);
 const dex=counts.skillfulShip,raid=counts.raidShip,sargon=counts.sargonShip;
 // Roster selection has no chosen geometry. Members are certain recipients;
 // other units have only potential aura coverage, never guaranteed coverage.
 const hasDexProvider=ps.some(p=>isMember(p,'skillfulShip'));
 // Raid recipients relocate: do not price a fixed aura as reliable coverage.
 const dexCoverage=p=>(isMember(p,'skillfulShip')?1:hasDexProvider?.5:0)*(raid?.active&&isMember(p,'raidShip')?.1:1);
 const dexAmount=dex?.active?num(c.bonds.skillfulShip.bb.base_attack_speed)+num(c.bonds.skillfulShip.bb.attack_speed_per_stack)*num(dex.layers):0;
 const raidAmount=raid?.active&&num(raid.layers)>=num(c.bonds.raidShip.bb.power_bond_stack_cnt,Infinity)?num(c.bonds.raidShip.bb.power_attack_speed):0;
 let sargonSpeed=0;
 if(sargon?.active){const b=c.bonds.sargonShip.bb,casts=ps.filter(p=>isMember(p,'sargonShip')).reduce((n,p)=>n+castOpportunity(o,c,c.chess[p.id],ps).expected,0);
  sargonSpeed=Math.min(num(b.max_buff_stack_cnt),casts*(num(b.base_time)+num(b.time_per_stack)*num(sargon.layers))/60)*num(b.base_attack_speed);
 }
 for(let i=0;i<ps.length;i++){
  const p=ps[i],rec=c.chess[p.id],r=rs[i]||{},utility=rateValue(r,rec);let value=0,effect={};
  const otherSpeed=(id!=='skillfulShip'?dexAmount*dexCoverage(p):0)+(id!=='raidShip'?raidAmount:0)+(isMember(p,'sargonShip')?sargonSpeed:0);
  if(id==='raidShip'||id==='skillfulShip'){
   const coverage=id==='skillfulShip'?dexCoverage(p):1,delta=id==='raidShip'?(layers>=num(bb.power_bond_stack_cnt,Infinity)?num(bb.power_attack_speed):0):num(bb.base_attack_speed)+num(bb.attack_speed_per_stack)*layers;
   const relativeSpeed=delta/Math.max(1,num(rec.stats?.aspd,100)+otherSpeed);
   value+=utility*relativeSpeed*coverage;
   effect={attackSpeed:delta,relativeSpeed,coverage,otherAttackSpeed:otherSpeed};
   if(id==='raidShip'&&isMember(p,id)&&ground){
    const atk=num(bb.base_atk)+num(bb.atk_per_stack)*layers,hp=num(bb.base_max_hp)+num(bb.max_hp_per_stack)*layers,contact=.35;
    value+=(utility*atk/(1+Math.max(0,num(rec.skill?.bb?.atk))*num(r.kitEstimate?.uptime))+num(r.tank)*hp)*contact;
    effect.redeploy={attackBonus:atk,hpBonus:hp,contactConfidence:contact};
   }
  }else if(id==='indomShip'&&rec.position==='MELEE'){
   const chance=clamp(num(bb.base_prob)+num(bb.prob_per_stack)*layers),kit=r.kitEstimate||{},total=Math.max(.01,num(kit.offDps)+(num(kit.onDps)-num(kit.offDps))*num(kit.uptime));
   // A revive resets skill startup. It is not uninterrupted Mlynar/skill DPS.
   const readyFraction=clamp(num(kit.offDps)/total),sacrifice=rec.canonicalFullName==='砾',exposure=sacrifice?.65:ground?.2:.08;
   value=(num(r.tank)+utility*readyFraction)*chance*exposure;
   let spValue=0;if((state.count||0)>=num(bb.power_bond_char_cnt,3)){
    spValue=rs.reduce((n,r,j)=>n+rateValue(r,c.chess[ps[j].id])*Math.min(1,num(bb.sp)/Math.max(1,num(c.chess[ps[j].id].skill?.spCost,Infinity))),0)*exposure*.2;value+=spValue;
   }
   effect={reviveChance:chance,deathExposure:exposure,readyFraction,spValue,uninterruptedSkillDamage:false};
  }else if(id==='swiftShip'){
   const sk=rec.skill||{},cycles=castOpportunity(o,c,rec,ps),chance=clamp(num(bb.base_prob)+num(bb.prob_per_stack)*layers);
   const sp=(isMember(p,id)?num(bb.normal_sp):0)+(layers>=num(bb.power_bond_stack_cnt,Infinity)?num(bb.power_sp):0);
   const repeatable=sk.spType!=='ON_DEPLOY'&&sk.durationType!=='INFINITE'&&cycles.expected>0&&num(sk.spCost)>0;
   const refund=repeatable?Math.min(num(sk.spCost),chance*sp):0;
   value=utility*refund/Math.max(1,num(sk.spCost))*.4;
   effect={procChance:chance,expectedSpRefund:refund,repeatable,skillCost:sk.spCost};
  }
  if(value||Object.keys(effect).length)rows.push({uid:p.uid,name:rec.canonicalFullName,value,...effect});
 }
 return{value:rows.reduce((n,r)=>n+r.value,0),rows,layers,scope:'Native numerical effects and roster recipients; aura contact, death exposure, skill uptime and Sargon ramp are public proxies, not verified combat'};
}

export function bondTransitionAudit(o,c,ps,rs,counts,pref){
 const rows=[];
 for(const b of o.own.bonds||[]){const id=b.id||b.bondId;
  if(!b.active||b.off||counts[id]?.active||!pref.preferred.has(id))continue;
  const prior={...counts,[id]:{...b,active:true,count:b.count||c.bonds[id]?.activeCount||2,layers:b.layers||0}};
  if(id==='visiShip')rows.push({id,layers:b.layers||0,immediateLoss:0,permanentDiscountLost:0,note:'Latched price discount survives closure; future layer income remains an opportunity, not current combat'});
  else if(RECIPIENT_BONDS.includes(id))rows.push({id,layers:b.layers||0,immediateLoss:recipientBondBenefit(id,o,c,ps,rs,prior).value,benefit:recipientBondBenefit(id,o,c,ps,rs,prior),pricedIn:'current combat score, not subtracted a second time'});
  else rows.push({id,layers:b.layers||0,immediateLoss:null,pricedIn:'existing per-bond current benefit / route channel evaluation',note:'No generic layer surcharge; this diagnostic does not claim a measured counterfactual'});
 }
 const requiredDevelopment=[];
 if(pref.route==='kazimierz'&&pref.k>0){
  for(const [id,target]of [['indomShip',205],['raidShip',num(c.bonds.raidShip.bb.power_bond_stack_cnt,50)]]){
   const layers=counts[id]?.layers||o.own.bonds?.find(b=>(b.id||b.bondId)===id)?.layers||0;
   requiredDevelopment.push({id,active:!!counts[id]?.active,layers,target,missing:Math.max(0,target-layers),required:true,
    reason:id==='indomShip'?'Fixed Gravel death/redeploy route must keep accumulating toward reliable revival':'Fixed Blemishine redeploy route must reach and preserve global attack speed',
    enforcement:'owned required members use kazFieldDeficits; acquisition uses Kaz route plan; not a universal bond-retention rule'});
  }
 }
 return{cost:0,rows,requiredDevelopment,scope:'Immediate numerical benefit is scored once; required route development is separate. Stored layers are not erased by closure.'};
}
