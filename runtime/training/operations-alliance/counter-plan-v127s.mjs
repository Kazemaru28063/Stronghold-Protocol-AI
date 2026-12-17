import {counterFieldScore as previous,counterKit} from './counter-plan-v65.mjs';
import {memberCounts,pieceBonds} from './membership.mjs';
import {castOpportunity} from './role-value.mjs';
export {visibleCounterNeeds,counterKit,counterCoverage,reserveCounterValue,counterOption} from './counter-plan-v65.mjs';

// Native Sargon grants independent timed ASPD stacks on allied skill starts.
// Estimate simultaneous stacks, not layers-as-ASPD or guaranteed full uptime.
export function sargonCadence(o,c,ps){
 const counts=memberCounts(o,c,ps.map(p=>p.uid)),state=counts.sargonShip;
 if(!state?.active)return {speed:0,expectedStacks:0,casts:0};
 const bb=c.bonds.sargonShip.bb,members=ps.filter(p=>pieceBonds(p,c).includes('sargonShip'));
 const casts=members.reduce((n,p)=>n+(castOpportunity(o,c,c.chess[p.id],ps).expected||0),0);
 const duration=(bb.base_time||0)+(bb.time_per_stack||0)*(state.layers||0);
 const expectedStacks=Math.min(bb.max_buff_stack_cnt||25,casts*duration/60)*.65;
 return {speed:expectedStacks*(bb.base_attack_speed||0),expectedStacks,casts,duration,scope:'public casts/contact estimate; independent native timed stacks'};
}
export function counterFieldScore(o,c,ps,options={}){
 const base=previous(o,c,ps,options);
 if(options.route!=='sargon'||!base.needs.timesNow)return base;
 const cadence=sargonCadence(o,c,ps),air=base.needs.timesAirNow;
 const rows=ps.map(p=>{const r=c.chess[p.id],kit=counterKit(p,c),member=pieceBonds(p,c).includes('sargonShip');
  const raw=air?kit.hitAir:kit.hitGround,speed=member?cadence.speed:0;
  // Only real attack recipients benefit. A healer is not a TIMES killer.
  const hits=raw*(1+speed/Math.max(1,r.stats?.aspd||100));
  return {uid:p.uid,name:r.canonicalFullName,baseHits:raw,extraASPD:speed,hits};
 });
 const hits=rows.map(r=>r.hits).sort((a,b)=>b-a).slice(0,2).reduce((n,x)=>n+x,0);
 const old=air?base.coverage.hitAir:base.coverage.hitGround,scale=Math.max(.5,options.counterExtrasScale??1);
 const value=x=>scale*(Math.min(2,x)*2-Math.max(0,2-x)*7);
 return {...base,value:base.value+value(hits)-value(old),unmet:[...base.unmet.filter(x=>x.id!=='effective-hit-count'),...(hits<2?[{id:'effective-hit-count',available:hits,required:2,status:'estimated timed Sargon buffs; placement required'}]:[])],sargonCadence:{...cadence,rows,hits}};
}
