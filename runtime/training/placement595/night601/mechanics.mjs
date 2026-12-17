// Public tactical descriptors. These are proposals and estimators, never a statement
// that a hypothetical battle happened. Controls and summoned units can change targets.
import {data} from '../../placement/environment.mjs';
import {swallowingTree}from'../../placement/placement-doctrine.mjs';
import {sacrificeUnits}from'../../placement/local-anchors.mjs';
import {fieldDraw}from'../../placement/field-score.mjs';
import {perception} from '../blind598/intent.mjs';
import {healthCost}from'../../value389/reprice453/health.mjs';
const sum=a=>a.reduce((s,v)=>s+v,0),xy=k=>k.split(',').map(Number);
const clip=v=>Math.min(1,Math.max(0,v)),log=v=>Math.log1p(Math.max(0,v||0)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function effects(e){
 const target=data.enemies[e.key],tags=new Set(target?.acTypes||[]),kit=e.nativeKit||{};
 const range=+kit.rangeRadius||+e.stats?.rangeRadius||+target?.stats?.rangeRadius||0;
 const radii=(kit.controlParameters||[]).filter(a=>/splash_radius|attack_radius|aoe_radius|explosion_radius/.test(a.key)).map(a=>Number(a.value)||0);
 const splash=Math.max(0,...radii,+kit.splashRadius||0,+target?.stats?.splashRadius||0);
 const multi=+kit.maxTargets||1;
 const area=splash||(/溅射|范围伤害|对周围|范围内的所有/.test(JSON.stringify(kit.abilities))?1.15:0);
 return {e,tags,range,area,multi,air:tags.has('FLY')||e.initialAir||e.hovering,ranged:e.ranged||range>0,weight:e.n||1}
}
export function traits(m){
 const path=m.c.p.model.routes.map(r=>{
  const a=r.enemies.map(effects),n=sum(a.map(x=>x.weight))||1;
  const frac=fn=>sum(a.filter(fn).map(x=>x.weight))/n;
  const f={};
  for(const tag of ['SPECIAL','FLY','INVISIBLE','ELEMENT','REFLECTION','TIMES','DOT'])f[tag]=frac(x=>x.tags.has(tag));
  f.air=frac(x=>x.air||r.fly);f.range=frac(x=>x.ranged);f.multi=frac(x=>x.multi>1);f.area=frac(x=>x.area>0);
  f.walk=frac(x=>!r.fly&&!x.e.unblockable&&!x.air);
  return {f,a,r,tiles:r.tiles.map(xy),n:r.n}
 });
 const n=sum(path.map(x=>x.n))||1,focus={};
 for(const x of path){
  x.w=x.n/n;
  for(const [k,v]of Object.entries(x.f))focus[k]=(focus[k]||0)+v*x.w
 }
 return {path,focus}
}
function initiative(op,u,mem){
 const tree=swallowingTree(op,mem),down=new Set(tree.edges.map(e=>e[1])),loc=op.map(o=>xy(o.key));
 const rev=[...down].filter(i=>mem.includes(i)).sort((i,j)=>loc[i][1]-loc[j][1]||loc[i][0]-loc[j][0]).slice(0,mem.length>=5?3:0);
 const active=op.map((_,i)=>i).filter(i=>!down.has(i)||rev.includes(i));
 const order=active.filter(i=>!u[i].stats.flags?.stealth&&!u[i].stats.flags?.untargetable).sort((i,j)=>
  (u[j].stats.taunt||0)-(u[i].stats.taunt||0)||rev.indexOf(j)-rev.indexOf(i)||loc[j][1]-loc[i][1]||loc[i][0]-loc[j][0]);
 return {active,order,loc,tree,rev}
}
// Only ordinary targeted healing depends on the medic's auto-attack interval.
// Estimate a single visible attacker's worst phase within that gap, not an HPS
// guarantee. Shields, skill timing and focus by multiple attackers need a trial.
export function survivesHealGap(tank,enemy,gap){
 const st=enemy.stats,atk=enemy.atk??st?.atk;
 if(!(gap>0&&tank.maxHp>0&&st?.bat>0&&atk>0))return true;
 const interval=st.bat*100/Math.max(1,st.aspd??100);
 const hits=Math.ceil(gap/interval-1e-8);
 const net=st.dmgType==='phys'?Math.max(atk*.05,atk-(tank.def||0)):
  st.dmgType==='arts'?atk*Math.max(.05,1-(tank.res||0)/100):atk;
 return tank.maxHp>hits*net;
}
export function fieldFeatures(m,sk){
 const e=m.c.ep,I=m.s.roster.map((_,i)=>i),sac=new Set(sacrificeUnits(m.c));
 const {path,focus}=traits(m),obs=perception(m,sk),pr=e.fp.sources.map(x=>x.pr);
 const cost=healthCost(m.s.round,m.s.lp,1);
 return op=>{
  const {features:z}=obs.analyze(op),an=e.analyze(op),u=op.map((v,i)=>e.fp.profile(i,v,false)),{order,loc,active}=initiative(op,u,e.members);
  const actual=e.profilesAt(op),regular=active.filter(i=>pr[i].dmgType==='heal'&&pr[i].heal);
  const heal=I.map(i=>sum(active.filter(j=>u[j].healGrid?.has(op[i].key)&&!u[i].noHeal)
   .map(j=>(regular.includes(j)?actual[j]:u[j]).healer||0)));
  function reliableCare(i,enemies){
   if(!regular.length||!heal[i])return heal[i];
   const medics=regular.filter(j=>actual[j].healGrid?.has(op[i].key));
   if(!medics.length)return heal[i];
   const gap=Math.min(...medics.map(j=>actual[j].stats.interval));
   const foes=enemies.filter(x=>!x.air&&!x.e.unblockable);
   const total=sum(foes.map(x=>x.weight));
   if(!total)return heal[i];
   const unsafe=sum(foes.filter(x=>!survivesHealGap(actual[i].stats,x.e,gap)).map(x=>x.weight));
   return Math.max(0,heal[i]-sum(medics.map(j=>actual[j].healer||0))*unsafe/total);
  }
  const dps=I.map(i=>Math.max(1,u[i].dps||0)),D=sum(active.map(i=>dps[i]))||1;
  const core=active.slice().sort((i,j)=>dps[j]-dps[i])[0];
  const flow=new Map();
  for(const x of path)for(const k of new Set(x.r.tiles))flow.set(k,(flow.get(k)||0)+x.w*x.f.walk);
  const f={...z,...focus,life:m.s.lp,round:m.s.round,blood:Number.isFinite(cost)?cost:1000,
   fire:log(D),defend:0,focusFire:0,doubleBlock:0,hitSupport:0,unblocked:0,killArea:0,lastStand:0,
   firstBlockCare:0,rootHold:0,collision:0,hitCore:0,hitMedic:0,hitGlass:0,coverStart:0,
   airHit:0,hitRate:0,hiddenFire:0,spot:0,flyNoFire:0,gravelReach:0,gravelHit:0,gravelRegen:0,
   rangedBurn:0,reflect:0,elementRisk:0,dot:0,frontDamage:0,frontLoss:0,earlyFragile:0,shotWindow:0,
   taskCare:0,weakestContact:1,leak:0,healerToCore:0,shots:0,blockCount:0,offscreen:0};

  const pay=(i)=>sac.has(i)?-.35:(.28+2*dps[i]/D+(u[i].healer||0)/850)/(1+(u[i].stats.maxHp||0)/3500+(u[i].stats.def||0)/600+heal[i]/500);
  f.healerToCore=core===undefined?0:log(heal[core]/100);
  const risk=I.map(pay),hit=I.map(i=>Math.max(.15,pr[i].hits||1)/Math.max(.22,u[i].stats.interval||1));
  for(const x of path){
   const {w,r,a,tiles}=x,ks=r.tiles,l=ks.length;
   if(!l)continue;
   const walk=x.f.walk;
   const block=active.filter(i=>u[i].block>0&&ks.includes(op[i].key)).sort((i,j)=>ks.indexOf(op[i].key)-ks.indexOf(op[j].key));
   const first=block[0],back=block[1],front=first===undefined?l-1:ks.indexOf(op[first].key);
   let fire=0,armed=0,peak=0,close=0,air=0,speed=0,unmask=0,visible=0,art=0,blind=0;
   for(let j=0;j<l;j++){
    const k=ks[j],stopped=block.some(i=>op[i].key===k);
    const spot=stopped||active.some(i=>u[i].baseReveal?.has(k));
    if(spot)visible++;
    let dmg=0,shots=0,aaa=0;
    for(const i of active){
     const h=u[i],seen=h.initial?.has(k)||h.active?.has(k)||h.coverage.get(k)>0;
     if(!seen)continue;
     const frac=h.initial?.has(k)?1:Math.max(.12,h.uptime||.25);
     const value=frac*dps[i]/D;
     if(h.baseAir||h.skillAir)aaa+=value;
     if(x.f.air>.99&&!h.baseAir&&!h.skillAir)continue;
     dmg+=value;shots+=hit[i]*frac;
     if(pr[i].dmgType==='arts')art+=value;
     if(spot)unmask+=value;
     if(i===core&&!spot)blind+=value;
    }
    const coarse=(1-x.f.INVISIBLE*(1-+spot))*dmg;
    if(coarse>.02)armed++;if(j<=front)close+=coarse;
    if(stopped)f.killArea+=w*walk*coarse*flow.get(k);
    if(j>=l-3)f.lastStand+=w*coarse;
    peak=Math.max(peak,coarse);fire+=coarse;speed+=shots;air+=aaa;
   }
   const ca=w*walk;
   f.weakestContact=Math.min(f.weakestContact,armed/l);
   f.defend+=w*armed/l;f.focusFire+=w*peak;f.shotWindow+=w*fire/l;
   f.earlyFragile+=w*close/(front+1);f.shots+=w*speed/l;
   f.doubleBlock+=ca*Math.min(block.length,3);f.unblocked+=ca*+!block.length;
   f.airHit+=w*x.f.air*air/l;f.flyNoFire+=w*x.f.air*+(air<.01);
   f.spot+=w*x.f.INVISIBLE*visible/l;f.hiddenFire+=w*x.f.INVISIBLE*unmask;
   f.hitRate+=w*x.f.TIMES*speed/l;f.reflect+=w*x.f.REFLECTION*art/l;
   f.offscreen+=w*x.f.INVISIBLE*blind/l;
   f.blockCount+=ca*sum(block.map(i=>u[i].block));
   const need=r.hpTotal||r.hp*r.n||1;
   f.leak+=w*log(need/Math.max(1,D*(fire+block.length*.6)));
   if(first!==undefined){
    f.firstBlockCare+=ca*log(reliableCare(first,a)/120);f.frontDamage+=ca*dps[first]/D;
    f.frontLoss+=ca*risk[first];f.rootHold+=ca*flow.get(op[first].key)*(u[first].block||0);
    if(back!==undefined)f.hitSupport+=ca*flow.get(op[back].key)*log(heal[back]/100+1);
    f.gravelReach+=ca*+sac.has(first);
    f.elementRisk+=ca*x.f.ELEMENT*risk[first];f.dot+=ca*x.f.DOT*risk[first];
   }
   for(const h of a.filter(y=>y.ranged||y.area)){
    const r0=h.range||1.2,ratio=w*h.weight/(sum(a.map(x=>x.weight))||1);
    let last=-1,stack=0;
    for(let j=0;j<l;j++){
     const inRange=order.filter(i=>dist(tiles[j],loc[i])<=r0+.05);
     const target=ks[j]===op[first]?.key&&!r.fly?first:inRange[0];
     if(target===undefined)continue;
     stack=last===target?stack+1:1;last=target;
     const victims=new Set([target,...inRange.slice(0,h.multi)]);
     if(h.area)for(const i of active)if(dist(loc[target],loc[i])<=h.area)victims.add(i);
     const weight=ratio/l;
     f.collision+=weight*(victims.size-1);
     f.rangedBurn+=weight*stack*risk[target];
     for(const i of victims){
      f.hitCore+=weight*+(i===core);f.hitGlass+=weight*risk[i];f.hitMedic+=weight*+(u[i].healer>0);
      f.gravelHit+=weight*+sac.has(i);
      if(sac.has(i))f.gravelRegen+=weight*heal[i]/500;
      if(j<front)f.coverStart+=weight*risk[i]
     }
    }
   }
  }
  f.taskCare=sum(sk.r.receivers.map(i=>log(heal[i]/140)));
  const prep=m.c.p.staticGrowth(op);
  f.prod=fieldDraw(m.s,{gains:prep.gains,talentReward:0,bountyReward:0})[1];
  f.safety=2.8*f.focusFire+1.8*f.killArea+f.firstBlockCare*.42+f.doubleBlock*.45+f.frontCare*.3+f.lastStand*.52+f.defend
    +f.airHit*2.4+f.hitRate*.24+f.hiddenFire*.48+f.spot-.9*f.unblocked-.9*f.frontLoss-.75*f.hitGlass-.4*f.collision-.4*f.hitCore-1.6*f.flyNoFire+f.gravelHit*.35;
  return f
 }
}

export function bossFeatures(m,ctx){
 const {ep,primary:C}=ctx,n=+m.boss.bossId.split('_')[1],kind=(n-1)%7+1;
 const q=traits(m),I=m.s.roster.map((_,i)=>i);
 const tag=q.focus;
 const raw0=ep.analyze(m.fallback.operators),boss=raw0.targets.find(v=>v.boss);
 const r0=data.enemies[boss.id]?.stats.rangeRadius||2;
 const probes=boss.samples.map(s=>({p:xy(s.keys[0]),keys:s.keys,w:s.weight/sum(boss.samples.map(v=>v.weight))}));
 const names=m.s.roster.map(u=>u.name);
 return op=>{
  const a=ep.analyze(op),u=a.units,links=a.healing.links,stats=u.map(v=>v.stats);
  const {active,order,loc,tree,rev}=initiative(op,u,ep.members);
  const heal=I.map(i=>sum(links.filter(l=>active.includes(l.source)&&l.target===i).map(l=>l.amount)));
  const hp=I.map(i=>stats[i].maxHp||1500),def=I.map(i=>stats[i].def||0),atk=I.map(i=>stats[i].atk||1);
  const h=u.map((v,i)=>1+hp[i]/3600+def[i]/500+heal[i]/390);
  const total=sum(active.map(i=>u[i].bossDps))||1;
  const imp=I.map(i=>.28+u[i].bossDps/total*2.7+(i===C?1.4:0)+sum(links.filter(l=>i===l.source&&l.target===C).map(l=>l.amount))/750);
  const harm=i=>imp[i]/h[i];
  const byAtk=order.slice().sort((i,j)=>atk[j]-atk[i]),byDef=order.slice().sort((i,j)=>def[j]-def[i]);
  const f={...tag,lives:m.s.lp,hidden:+(n>7),coreAlive:+active.includes(C),
   reserve:0,duel:0,crash:0,highAttack:0,lowAttack:0,blocked:0,hitRate:0,stoppedFire:0,patrolFocus:0,enemyFocus:0,
   pulse:0,snare:0,exposed:0,charge:0,coreRisk:0,coreRatio:0,coMed:0,healRisk:0,risk:0,targetHeal:0,blast:0,crest:0,
   home:0,shadow:0,rangeRisk:0,cross:0,near:0,front:0,medic:0,main:0,nearCare:0,guardian:0,
   leader:log(total/2800),unguarded:0,gun:0,contact:0,auxiliary:0,phase2:0,protectedFirst:0,covered:0,escape:0,
   summoner:+m.c.p.active.includes('yanShip'),firstAid:0,lines:0,attackAid:0,ctrl:0,activeFood:0,
   whole:log(a.bossDps/2800),focus:log(u[C].bossDps/1500)*+active.includes(C),healMain:log(heal[C]/100),
   minion:log(a.escortFire/2400),activeDps:log(sum(active.map(i=>u[i].escortValue))/2400),
   mainStats:log(atk[C]/350),mainBurst:log(u[C].onDps/1000),mainRange:log(u[C].skillRange.length),class:n,
   prep:log(a.static),backline:0,critical:0,splash:0,stacks:0,spawnDanger:0,defense:log(h[C]),reappear:rev.length};
  for(const [j,z]of ctx.features(op).f.entries())f['physics'+j]=z;
  const cost=I.map(()=>0),near=(x,y,r)=>dist(loc[x],loc[y])<=r;
  const mark=(i,w=1)=>{if(i!==undefined)cost[i]+=w};
  function blast(i,w){
   if(i===undefined)return;
   for(const j of order)if(near(i,j,1.45)){
    mark(j,w);f.blast+=w;f.crest+=w*+((j===C)&&(i!==j));f.healRisk+=w*+links.some(l=>l.source===j&&l.target===i)
   }
  }
  if(kind===1){
   blast(byAtk[0],1);
   f.highAttack=+(byAtk[0]===C);f.lowAttack=+(byAtk.at(-1)===C);
   if(n>7)blast(byAtk.at(-1),.78);
   // Fire covering the projectile path matters even for a stationary boss.
   for(const i of [byAtk[0],...(n>7?[byAtk.at(-1)]:[])].filter(i=>i!==undefined)){
    const d=dist(boss.center,loc[i]),p=Math.max(1,Math.ceil(d*2));
    for(let j=0;j<=p;j++){
     const k=boss.center.map((x,h)=>Math.round(x+(loc[i][h]-x)*j/p)).join(',');
     for(const id of active){
      const r=u[id],x=ep.fp.sources[id].pr,hits=(x.hits||1)/Math.max(.28,stats[id].interval||1);
      if((r.baseAir&&r.baseRange.includes(k))||(r.skillAir&&r.skillRange.includes(k)))f.hitRate+=hits*d/(1+p)
     }
    }
   }
  }else if(kind===2||kind===5){
   let last=null,run=0;
   for(const t of probes){
    const i=byDef.find(i=>dist(t.p,loc[i])<=r0+.05);
    const hits=active.filter(i=>t.keys.some(k=>u[i].skillRange.includes(k)||u[i].baseRange.includes(k)));
    const shot=sum(hits.map(j=>imp[j]));
    f.contact+=t.w*shot;f.coreRatio+=t.w*+hits.includes(C);
    if(kind===2){
     if(i===undefined){run=0;continue}
     const ramp=i===last?(run=Math.min(5,run+1)):(run=0);last=i;
     mark(i,t.w*(1+.8*ramp));f.patrolFocus+=t.w*shot;f.gun+=t.w;f.charge+=t.w*ramp;
     f.stoppedFire+=t.w*shot/h[i];f.protectedFirst+=t.w*log(heal[i]/100);
     if(n===9)f.lines+=t.w*sum(active.map(j=>+(Math.abs(loc[i][0]-loc[j][0])<1&&j!==i)))
    }else{
     for(const j of order)if(dist(loc[j],t.p)<=2)mark(j,t.w);
     const g=order.find(j=>t.keys.includes(op[j].key)&&u[j].block>0);
     if(g!==undefined){f.blocked+=t.w;f.duel+=t.w*h[g]*shot;mark(g,t.w*2)}
    }
   }
  }else if(kind===3){
   // Evaluate mobile echoes at spawn and at likely two-block stopping points.
   for(const x of q.path){
    const keys=x.r.tiles,block=keys.find(k=>order.some(j=>op[j].key===k&&u[j].block>=2));
    const at=block?xy(block):boss.center;
    for(const j of order){
     if(dist(loc[j],at)<=1.60){mark(j,x.w);f.pulse+=x.w}
     if(n===10&&dist(loc[j],at)<=.8)mark(j,.6*x.w);
     if(dist(loc[j],boss.center)<=1.6){f.spawnDanger+=harm(j);mark(j,.4*x.w)}
    }
   }
  }else if(kind===4){
   for(const [j,i]of byDef.entries()){mark(i,j<=1?1:j<4?.45:.18);if(j<=1)f.guardian+=h[i]}
  }else if(kind===6){
   for(const i of order)for(const j of order){
    if(Math.abs(loc[i][0]-loc[j][0])+Math.abs(loc[i][1]-loc[j][1])<=1){
     mark(j,1/order.length);f.cross+=1/order.length
    }
   }
  }else if(kind===7){
   const cols=[...new Set(order.map(i=>loc[i][1]))].slice(0,2);
   for(const i of order){
    const at=cols.indexOf(loc[i][1]);if(at<0)continue;
    const w=at===0?1:.56;
    mark(i,w);f.phase2+=harm(i);f.crash+=w;f.critical+=w*+(i===C)
   }
   f.snare=order[0]===C?1:order[1]===C?.65:0;
   if(order.length)f.guardian=h[order[0]];
  }
  const front=I.filter(i=>u[i].road&&active.includes(i));
  for(const i of active){
   f.risk+=cost[i]*harm(i);f.exposed+=cost[i]*imp[i];
   f.targetHeal+=log(heal[i]/100)*cost[i];f.activeFood+=u[i].devour.ancestors.length;
   f.auxiliary+=u[i].bossDps/total*log(heal[i]/140);
   f.attackAid+=u[i].bossDps/total*log(h[i]);
   if(i===C)f.coreRisk=cost[i]/h[i];
   if(u[i].bossDps>0&&!heal[i])f.unguarded+=u[i].bossDps/total;
   if(i!==C&&near(i,C,1.5))f.near++;
   if(i!==C&&near(i,C,2.1)&&u[i].block>0)f.reserve++;
   if(names[i]==='克莱门莎')f.main=log(u[i].devour.atkFinal);
  }
  f.medical=log(sum(heal)/250);f.backline=log(sum(front.map(i=>heal[i]))/200);
  // Separate escort coverage and primary contact. A body on a tile is not a blocker after it is swallowed.
  for(const {r,w}of q.path){
   const keys=r.tiles;
   const guards=front.filter(i=>keys.includes(op[i].key)&&!r.fly&&u[i].block>0).sort((i,j)=>keys.indexOf(op[i].key)-keys.indexOf(op[j].key));
   const at=guards[0];
   if(at===undefined){f.escape+=w;continue}
   const hit=active.filter(i=>u[i].skillRange.includes(op[at].key)||u[i].baseRange.includes(op[at].key));
   f.front+=w*h[at];f.firstAid+=w*log(heal[at]/100);f.nearCare+=w*+hit.includes(C);
   f.enemyFocus+=w*sum(hit.map(i=>imp[i]));f.covered+=w*Math.min(3,guards.length);
   f.rangeRisk+=w*harm(at);
  }
  f.safe=2*f.focus+1.25*f.leader+.52*f.activeDps+.71*f.healMain+.3*f.auxiliary+.18*f.front+.39*f.covered
   -.55*f.risk-.63*f.coreRisk-.15*f.unguarded+.12*f.enemyFocus-.32*f.rangeRisk+.09*log(f.hitRate)+.1*f.patrolFocus+.14*f.duel-.24*f.snare;
  const comp=[f.risk,f.coreRisk,f.auxiliary,f.focus,f.activeDps,f.covered,f.leader];
  for(const [j,v]of comp.entries())for(let b=1;b<=7;b++)f['mechanic'+b+'x'+j]=kind===b?v:0;
  return f
 }
}