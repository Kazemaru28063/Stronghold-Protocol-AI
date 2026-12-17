// Shared battle deployment points, NOT shop gold or Swire's private skill coins.
// Native references: sim/constants.js DP_DEFAULTS; kits/ops/swire2, op-wang,
// texas, flamtl, ines. Initial combat deployment is free. Bench units do not pay.
// This is a public 60-second demand envelope, not a survival simulation.
import {DP_DEFAULTS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
const bounded=x=>Math.max(0,Math.min(1,x));
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
export const manualWang=(ps,c)=>ps.filter(p=>c.chess[p.id]?.skill?.skillId==='skchr_wang_3').sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||(c.chess[b.id].stats.atk||0)-(c.chess[a.id].stats.atk||0)||a.uid-b.uid)[0]?.uid;
export function battleDP(ps,c,{horizon=60,initial=DP_DEFAULTS.dpInit,regen=DP_DEFAULTS.dpPerSec,stoneCycle=3.5}={}){
 const consumers=[],producers=[],manualOwner=manualWang(ps,c);
 for(const p of ps){
  const r=c.chess[p.id],sk=r?.skill||{},bb=sk.bb||{},st=r?.stats||{};
  if(!r)continue;
  if(r.subProfessionId==='merchant' && r.trait?.bb?.cost<0 && r.trait.bb.interval>0){
   consumers.push({uid:p.uid,name:r.canonicalFullName,kind:'merchant',cost:-r.trait.bb.cost,interval:r.trait.bb.interval,
    demand:Math.floor(horizon/r.trait.bb.interval)*-r.trait.bb.cost,fatalRescueFirstCost:Math.abs(r.talents?.find(t=>t.bb?.cost_multi)?.bb.cost||0)});
  }
  if(sk.skillId==='skchr_wang_3'&&p.uid===manualOwner){
   // Only ONE manually placed stone; followers spend S3 ammunition, not DP.
   const cost=r.module?.active&&r.module?.type==='TRP-X'?2:3;
   consumers.push({uid:p.uid,name:r.canonicalFullName,kind:'returning-stone',cost,interval:stoneCycle,
    demand:Math.floor(horizon/stoneCycle)*cost,conditional:'Enemy contact, empty return tile, owner alive and stock required.'});
  }
  const id=sk.skillId||'',rate=Math.max(.1,st.spRecovery||1),first=Math.max(0,(sk.spCost||0)-(sk.initSp||0))/rate;
  const cycle=Math.max(1,(sk.spCost||0)/rate+Math.max(0,sk.duration||0));
  const casts=first>horizon?0:1+Math.floor((horizon-first)/cycle);
  const contact=sk.trigger?.rule==='SP_FULL'?1:.5;
  let start=0,expected=0;
  if(/^skchr_texas_[12]$/.test(id)){
   start=Math.max(0,r.talents?.[0]?.bb?.cost||0);expected=casts*Math.max(0,bb.cost||0)*contact;
  }else if(/^skchr_flamtl_[123]$/.test(id)){
   expected=casts*Math.max(0,bb.cost||0)*(id.endsWith('_3')?Math.max(0,bb.value||8):1)*contact;
  }else if(id==='skchr_ines_2'){
   // Attack-dependent income is an opportunity, never guaranteed financing.
   expected=casts*Math.max(0,sk.duration||0)/Math.max(.3,st.bat||1)*(st.aspd||100)/100*Math.max(0,bb.cost||0)*.5;
  }
  if(start||expected)producers.push({uid:p.uid,name:r.canonicalFullName,start,expected,conditional:expected>0});
 }
 const demand=sum(consumers,x=>x.demand),passive=initial+regen*horizon+sum(producers,x=>x.start),conditional=sum(producers,x=>x.expected);
 const available=passive+conditional,coverage=demand?bounded(available/demand):1,guaranteedCoverage=demand?bounded(passive/demand):1;
 const rate=sum(consumers,x=>x.cost/x.interval),reserveDrain=rate-regen-conditional/horizon;
 const reserveExhaustionSeconds=reserveDrain>0?(initial+sum(producers,x=>x.start))/reserveDrain:null;
 const merchants=consumers.filter(x=>x.kind==='merchant').length;
 // Missing an upkeep payment is an exit, not a smaller attack or heal. Spread
 // the first likely exit across merchant instances rather than relying on UID
 // order. Native timing decides which one exits and whether others follow.
 const merchantFieldFraction=merchants&&reserveExhaustionSeconds!=null
  ?Math.min(coverage,1-(1-bounded(reserveExhaustionSeconds/horizon))/merchants):1;
 return{horizon,initial,regen,manualOwner,manualStoneCount:manualOwner==null?0:1,demand,available,conditional,deficit:Math.max(0,demand-available),coverage,guaranteedCoverage,
  reserveExhaustionSeconds,merchantFieldFraction,
  consumers,producers,scope:'Shared sustained-cost envelope; pooled service and first merchant exit approximation. Order, contact, rescue DP and deaths require native validation. No shop-gold credit; no guarantee from future income.'};
}

export function battleDPRoles(ps,c,roles,options={}){
 const budget=battleDP(ps,c,options),byUid=new Map(budget.consumers.map(x=>[x.uid,x]));
 const adjusted=roles.map((role,i)=>{
  const p=ps[i],use=byUid.get(p.uid)||(c.chess[p.id]?.skill?.skillId==='skchr_wang_3'?{kind:'opening-stones',demand:0,interval:3.5}:null);if(!use)return role;
  const r=c.chess[p.id],q={...role},factor=use.kind==='merchant'?budget.merchantFieldFraction:use.kind==='returning-stone'?budget.coverage:1;
  if(use.kind==='merchant'){
   // S1 cannot heal once per attack without private coins: at most the initial
   // coin plus one per successful merchant payment (and a wounded neighbour).
   if(r.skill?.skillId==='skchr_swire2_1'){
    const talent=r.talents?.[0]?.bb||{},coins=(talent.sp||0)+Math.floor(budget.horizon/use.interval)*(talent.trait_sp||0);
    const scale=r.skill.bb?.['attack@heal_scale']||0;
    const maxAtk=(r.stats.atk||0)*(1+(talent.atk||0)*(talent.max_stack_cnt||0));
    q.direct=Math.min(q.direct,maxAtk*scale*coins/budget.horizon/180);
   }
   for(const key of ['ground','air','tank','direct','regen','control','self'])if(Number.isFinite(q[key]))q[key]*=factor;
   // Opening tank remains available at t=0, but cannot be treated as permanent.
  }else{
   // The old generic estimator treated S3 as body physical attacks. In native
   // combat S3 disarms the body; both off/on-skill stones deal arts damage.
   // Match the placement adapter's single-stone 3.5s opportunity assumption.
   const st=r.stats,sk=r.skill,bb=sk.bb||{},es=options.enemies||[],n=sum(es,e=>e.count||1);
   const talent=r.talents?.find(t=>t.bb?.['attack@per_atk_scale'])?.bb||{};
   // Two connected nodes are the normal manual stone + follower package.
   // Price 1.5 stacks, below the native two/three-stack ceiling, because
   // blocked adjacent tiles and enemies leaving the area can break contact.
   const lineStacks=1.5,penetration=(talent['attack@per_magic_resist_penetrate_fixed']||0)*lineStacks;
   const resist=n?sum(es,e=>(e.count||1)*Math.max(.05,1-Math.max(0,(c.enemies[e.enemyKey]?.stats?.res||0)-penetration)/100))/n:.8;
   const physical=n?sum(es,e=>(e.count||1)*Math.max(.05,1-(c.enemies[e.enemyKey]?.stats?.def||0)/Math.max(1,st.atk)))/n:1;
   const first=Math.max(0,sk.spCost-sk.initSp)/Math.max(.1,st.spRecovery||1),duration=20;
   const up=Math.min(bounded(1-first/budget.horizon),duration/(duration+sk.spCost/Math.max(.1,st.spRecovery||1)));
   const targets=Math.min(2,Math.max(1,(n||8)/8)),contact=.7;
   // Off skill returns generate one follower; S3 returns up to three.
   // Discount the nominal 2 / 4 nodes rather than counting just one attack.
   const nodes=1.6+1.3*up,lineScale=1+(talent['attack@per_atk_scale']||0)*lineStacks;
   const manual=use.kind==='returning-stone';
   // The existing deployment contract permits one manual stone globally.
   // Another Wang can drop opening overflow followers on S3, but has no
   // returning stone to spend the ammunition or sustain another loop.
   const stone=manual?(st.atk*(bb.atk_scale||1)*lineScale*resist/use.interval)*nodes*targets*contact/450:
    st.atk*(bb.atk_scale||1)*lineScale*resist*(bb.cnt||0)*.75*targets*contact/budget.horizon/450;
   const body=st.atk/Math.max(.3,st.bat||1.6)*(st.aspd||100)/100*physical*(manual?1-up:bounded(first/budget.horizon))/450;
   q.ground=Math.min(5,body+stone*factor);q.air=q.ground;
   q.kitEstimate={...q.kitEstimate,wangStone:{body,stone,uptime:up,cycle:use.interval,contact,targets,nodes,lineStacks,penetration,damageType:'arts',manualStones:manual?1:0,scope:'Spatial/contact opportunity, not guaranteed native damage; S3 body disarmed; one manual stone globally.'}};
  }
  q.battleDP={kind:use.kind,coverage:factor,demand:use.demand,scope:budget.scope};return q;
 });
 return{roles:adjusted,budget};
}
