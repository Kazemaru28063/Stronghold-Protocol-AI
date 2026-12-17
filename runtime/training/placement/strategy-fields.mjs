// Additional proposal guidance. Native simulation alone chooses the final layout.
import {data} from './environment.mjs';
import {grantedAmplifierRelations,effectiveBattleTraits} from './battle-grants.mjs';
import {phaseAt} from './kit-timing.mjs';
import {localOrder,localBefore} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/dir.js';
import {ALLY_COLLIDER_RADIUS} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/constants.js';
import {decorateControl} from './control-opportunity.mjs';
import {applySkillOpportunities} from './skill-opportunity.mjs';
import {trainingField} from './training-types.mjs';
import {bountyField} from './bounty-field.mjs';
import {formField} from './form-value.mjs';
import {airIntercept} from './air-intercept.mjs';
import {coldResidence,coldDamageFactor} from './control-opportunity.mjs';
import {stopSites,canAttackCell} from './combat-geometry.mjs';
const xy=k=>k.split(',').map(Number),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const activeIds=(p,g,i)=>g.bbStr?.bond_type==='bond_self'?p.bonds[i].filter(b=>p.active.includes(b)):String(g.bbStr?.bond_id||'').split(',').filter(b=>p.active.includes(b));
export function deploymentRoles(p,fp,layout){
 const {grants,traits}=effectiveBattleTraits(p,layout);
 const roles=traits.map((gs,i)=>{
  const death=gs.filter(g=>/event_selfdead$/.test(g.effectKey)&&activeIds(p,g,i).length);
  const deploy=gs.filter(g=>/event_onstart$/.test(g.effectKey)&&activeIds(p,g,i).length);
  const mobile=p.active.includes('raidShip')&&p.bonds[i].includes('raidShip');
  // Repeated sacrifice is the adopted Gravel + Indom build. Specter's death
  // talent compensates for dying/swallowing; it does not waive her survival.
  const intentionalDeath=p.active.includes('indomShip')&&fp.sources[i].def?.charId==='char_237_gravel';
  return {unit:i,name:fp.sources[i].name,intentionalDeath,transitionSupport:!!fp.sources[i].pr.dollNoAttack,mobile,deathTraits:death.map(g=>g.garrisonId),deployTraits:deploy.map(g=>g.garrisonId),granted:grants.filter(e=>e.target===i),respawnTime:fp.sources[i].base.respawnTime};
 });
 return {roles,grants,traits};
}
// raidTile: own deployment board, native legal terrain, reserved homes, radius2,
// ground blocking preference, distance and facing-relative tie-break order.
export function raidLanding({enemy,origin,offsets,legal,reserved,ground,blockable,melee,block,dir}){
 let best=null,bp=2,bd=Infinity,bo=null;
 for(const offset of offsets){const r=enemy[0]-offset[0],c=enemy[1]-offset[1],dr=r-enemy[0],dc=c-enemy[1],key=r+','+c;
  if(Math.abs(dr)>2||Math.abs(dc)>2||!legal.has(key)||reserved.has(key))continue;
  const priority=melee&&block>0&&blockable.has(key)&&(ground.has(key)||key===enemy.join(','))?0:1;
  const d=Math.max(Math.abs(dr),Math.abs(dc))+.01*(Math.abs(dr)+Math.abs(dc)),order=localOrder(dr,dc,dir);
  if(priority<bp||priority===bp&&(d<bd-1e-9||Math.abs(d-bd)<=1e-9&&localBefore(order,bo))){best=key;bp=priority;bd=d;bo=order;}
 }
 return best;
}
export function raidField(p,fp,layout,profiles,roles){
 const ground=new Set(p.model.routes.filter(r=>!r.fly).flatMap(r=>r.tiles)),blockable=p.model.routes.find(r=>r.blockable)?.blockable||ground;
 const reserved=new Set(layout.map(x=>x.key)),sites=[],units=[];
 for(const role of roles.filter(r=>r.mobile)){
  const i=role.unit,r=profiles[i],origin=xy(layout[i].key),offsets=[...r.initial].map(k=>xy(k).map((v,j)=>v-origin[j])),legal=new Set(p.choices[i].map(x=>x.key));
  const ownReserved=new Set(reserved);ownReserved.delete(layout[i].key);
  let total=0,escape=0;
  for(const route of p.model.routes.filter(r=>!r.fly&&r.n>0))for(let k=0;k<route.tiles.length;k++){
   const enemy=xy(route.tiles[k]),landing=raidLanding({enemy,origin,offsets,legal,reserved:ownReserved,ground,blockable,melee:fp.sources[i].position==='MELEE',block:r.block,dir:layout[i].dir});
   if(!landing)continue;
   // Early arrivals are the first real ground targets. Later cells remain possible
   // after survival/overflow; they are alternatives, not simultaneous copies.
   const weight=route.n*Math.exp(-2*k/Math.max(1,route.tiles.length-1));
   const startsInRange=r.initial.has(route.tiles[k]);
   const opportunity=startsInRange?.15:1;
   const landingProfile=fp.profile(i,{key:landing,dir:layout[i].dir},false);
   const active=phaseAt(landingProfile,(route.firstSpawn||0)+k*route.tileTime),power=landingProfile.offDps*(1-active)+landingProfile.onDps*active;
   sites.push({unit:i,name:r.name,key:landing,enemyCell:route.tiles[k],route:route.tiles[0],weight:weight*opportunity,rawWeight:weight,damage:power,early:k===0,dir:layout[i].dir,firstArrival:(route.firstSpawn||0)+k*route.tileTime});
   total+=weight;escape+=weight*opportunity;
  }
  units.push({...role,jumpOpportunity:total?escape/total:0,startsNearTarget:total>0&&escape/total<.5});
 }
 const totals=new Map();for(const s of sites)totals.set(s.unit,(totals.get(s.unit)||0)+s.weight);
 for(const s of sites)s.probability=s.weight/Math.max(1,totals.get(s.unit));
 const heat=new Map();let value=0;
 for(const u of units){const own=sites.filter(s=>s.unit===u.unit);value+=Math.log1p(own.reduce((n,s)=>n+s.damage*s.probability,0)/500)*u.jumpOpportunity;
  for(const s of own){const r=fp.profile(u.unit,{key:s.key,dir:layout[u.unit].dir},false);for(const [cell,damage] of r.coverage)heat.set(cell,(heat.get(cell)||0)+damage*s.probability);}}
 // A pure-air wave cannot trigger a jump. A member that can hit air still
 // fights from home; zero mobility must not erase its stationary air output.
 if(!p.model.routes.some(r=>!r.fly&&r.n>0))for(const u of units){const r=profiles[u.unit];
  if(!r.baseAir&&!r.skillAir)continue;
  let contribution=0;for(const rt of p.model.routes.filter(r=>r.fly))for(const cell of rt.tiles){const damage=(r.baseAir&&r.initial.has(cell)?r.offDps*(1-r.uptime):0)+(r.skillAir&&r.active.has(cell)?r.onDps*r.uptime:0);heat.set(cell,(heat.get(cell)||0)+damage);contribution+=damage/Math.max(1,rt.tiles.length);}
  value+=Math.log1p(contribution/500);u.stationaryAir=true;
 }
 return {sites,units,heat:[...heat].map(([key,damage])=>({key,damage})),value,limitation:'Possible legal landings guided by real ground routes; normalized alternatives. Native target priority is most advanced enemy, not always the red gate. Occupancy, skill state and deaths are resolved in simulation.'};
}
const coldSource=s=>s.pr.onHitStatus?.key==='cold'||s.pr.onHitStatus?.key==='freeze'||s.sk.bb.cold>0||s.sk.bb.freeze>0||s.def.talents?.some(t=>t.bb?.cold>0||t.bb?.freeze>0);
export function coldControlField(p,fp,layout,profiles,roles,raid){
 const bond=data.bonds.kjeragShip?.buffs.find(b=>b.bb?.['bond_eff_kjerag[storm].interval']>0)?.bb||{},members=new Set(p.recs.filter((_,i)=>p.bonds[i].includes('kjeragShip')).map(x=>x.name)).size;
 const interval=bond['bond_eff_kjerag[storm].interval']||0,duration=(bond['bond_eff_kjerag[storm].base_time']||0)+(bond['bond_eff_kjerag[storm].time_per_stack']||0)*(p.s.layers.kjeragShip||0);
 const six=p.active.includes('kjeragShip')&&members>=(bond.power_bond_char_cnt||6),lock=six&&interval>0&&duration>=interval;
 const sites=[],total=Math.max(1,p.model.routes.reduce((n,r)=>n+r.n,0)),mobile=roles.map(r=>r.mobile);let penalty=0;
 for(const route of p.model.routes.filter(rt=>rt.n>0)){
  const entries=new Map(),stops=stopSites(route,layout,profiles,mobile);
  profiles.forEach((r,i)=>{if(mobile[i]||!r.coldEffects?.length)return;
   const k=route.tiles.findIndex(cell=>(r.initial.has(cell)&&r.offDps>0||r.active.has(cell)&&r.onDps>0)&&(!route.fly||r.baseAir||r.skillAir));if(k<0)return;
   if(!entries.has(k))entries.set(k,[]);entries.get(k).push(i);
  });
  let reached=1;
  for(const [k,sources]of [...entries].sort((a,b)=>a[0]-b[0])){
   const cell=route.tiles[k],spawn=route.arrivals?.length?route.arrivals.slice().sort((a,b)=>a-b)[Math.floor(route.arrivals.length/2)]:(route.firstSpawn||0),at=spawn+k*route.tileTime,cold=coldResidence(route,profiles,cell,at,mobile);
   if(!(cold.fraction>0))continue;const own=stops.get(cell)?.unit;
   const contributors=profiles.flatMap((q,j)=>{if(mobile[j])return [];const active=phaseAt(q,at),damage=((canAttackCell(q,route,cell,{own:own===j,blocked:own!==undefined})?q.offDps*(1-active):0)+(canAttackCell(q,route,cell,{skill:true,own:own===j,blocked:own!==undefined})?q.onDps*active:0))*coldDamageFactor(p,j,cold.coldFraction);return damage>0?[{unit:j,damage}]:[];});
   const mobileDamage=raid.sites.filter(s=>s.enemyCell===cell&&s.route===route.tiles[0]).reduce((n,s)=>n+s.damage*s.probability,0),damage=contributors.reduce((n,s)=>n+s.damage,0)+mobileDamage,timeToKill=route.hp/Math.max(1,damage);
   const mass=reached*cold.fraction,value=clamp((timeToKill-12)/20)*mass*route.n/total*(lock?4:six?2:1);reached*=1-cold.fraction;
   sites.push({source:sources[0],sources,name:sources.map(i=>profiles[i].name).join('、'),key:cell,route:route.tiles[0],timeToKill,coveredDps:damage,contributors,windLock:lock,expectedFreezeFraction:cold.fraction,expectedColdFraction:cold.coldFraction,entryShare:mass,penalty:value});penalty+=value;
  }
 }
 return {sites,penalty,wind:{six,interval,duration,lock},limitation:'Cold/freeze entry before the main fire is penalized. Only six distinct active Kjerag members enable wind; three-member builds use actual unit/item cold sources and survivable contact. This is a public-state estimate, not a promise of permanent control.'};
}
function impact(st,e){const atk=e.atk||0;return (e.stats.dmgType==='true'?atk:e.stats.dmgType==='arts'?atk*Math.max(.05,1-(st.res||0)/100)*(st.artsTakenMul??1):Math.max(atk*.05,atk-(st.def||0))*(st.physTakenMul??1))*(st.dmgTakenMul??1);}
export function enemyReachField(p,layout,profiles,roles){
 const sites=[];let penalty=0;
 for(const rt of p.model.routes)for(const e of rt.enemies||[]){if(!e.ranged||!(e.stats.rangeRadius>0)||!(e.atk>0))continue;
  const radius=e.stats.rangeRadius+ALLY_COLLIDER_RADIUS;
  for(let i=0;i<profiles.length;i++){const r=profiles[i];if(roles[i].mobile||roles[i].intentionalDeath||r.stats.flags?.stealth||r.stats.flags?.camou)continue;
   const first=rt.tiles.findIndex(k=>distance(xy(k),xy(layout[i].key))<=radius);if(first<0)continue;
   const at=(rt.firstSpawn||0)+first*rt.tileTime,active=phaseAt(r,at),cell=rt.tiles[first],canAnswer=(r.initial.has(cell)&&r.offDps>0||r.active.has(cell)&&r.onDps>0&&active>0)&&(!rt.fly||r.baseAir||r.skillAir);
   const packet=impact(r.stats,e),burst=packet*Math.min(3,rt.peak6||e.n),buffer=burst/Math.max(1,r.stats.maxHp);
   const candidate=profiles.flatMap((q,j)=>!roles[j].mobile&&!q.stats.flags?.stealth&&!q.stats.flags?.camou&&distance(xy(cell),xy(layout[j].key))<=radius?[j]:[]).sort((a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
   const primary=candidate[0]===i,importance=.25+Math.min(2,r.dps/700)+(r.healer>0?.8:0);
   const value=importance*clamp(buffer)*(!canAnswer?1:.3)*(primary?1:.25)*e.n/Math.max(1,rt.n);
   sites.push({unit:i,name:r.name,key:layout[i].key,enemy:e.key,enemyCell:cell,range:e.stats.rangeRadius,collider:ALLY_COLLIDER_RADIUS,firstArrival:at,canAnswer,primary,burstHpRatio:buffer,penalty:value});penalty+=value;
  }
 }
 return {sites,penalty,limitation:'Per-enemy radius and early HP buffer; no healing is treated as spare HP. Static target order is an opening estimate; actual target changes remain engine-owned.'};
}
export function strategyFields(ep,layout){
 const {p,fp}=ep,base=ep.analyze(layout),profiles=ep.profilesAt?ep.profilesAt(layout):decorateControl(p,fp,applySkillOpportunities(p,layout.map((x,i)=>({...fp.profile(i,x,fp.auraAt(layout,i),base.units[i].devour),attackRecovery:fp.sources[i].sk.spType==='attack'})),layout)),deployment=deploymentRoles(p,fp,layout);
 const raid=raidField(p,fp,layout,profiles,deployment.roles),coldControl=coldControlField(p,fp,layout,profiles,deployment.roles,raid),enemyReach=enemyReachField(p,layout,profiles,deployment.roles);
 const deathProtection=[];
 for(const r of deployment.roles.filter(r=>r.intentionalDeath))for(const route of p.model.routes.filter(rt=>!rt.fly&&rt.n>0)){
  const at=route.tiles.indexOf(layout[r.unit].key);if(at<0)continue;
  const upstream=(base.blockFlow?.find(f=>f.route===route.tiles[0])?.stations||[]).filter(s=>s.unit!==r.unit&&!deployment.roles[s.unit].intentionalDeath&&s.index<at);
  for(const s of upstream)deathProtection.push({unit:r.unit,name:r.name,protector:s.unit,key:s.cell,route:route.tiles[0],penalty:1+Math.min(2,(s.blocked||0)/Math.max(1,route.n))});
 }
 const training=trainingField(p,fp,layout,profiles,deployment.roles),bounty=bountyField(p,fp,layout,profiles,deployment.roles),forms=formField(p,layout,profiles),intercept=airIntercept(p,fp,layout,profiles,{mobile:deployment.roles.map(r=>r.mobile),survival:base.units.map(u=>u.survival)});
 const fields={...base,relations:[...base.relations,...deployment.grants,...grantedAmplifierRelations(p,layout,deployment.grants)],calculationVersion:'strategy-fields-86',deploymentRoles:deployment.roles,raid,coldControl,enemyReach,deathProtection,battleGrants:deployment.grants,training,bounty,forms,airIntercept:intercept};
 fields.scoreParts=strategyScoreParts(ep,layout,fields);fields.guideScore=Object.values(fields.scoreParts).reduce((n,v)=>n+v,0);return fields;
}
export function strategyScoreParts(ep,layout,fields=strategyFields(ep,layout)){
 return {...(ep.scoreParts?ep.scoreParts(layout):{engagement:ep.score(layout)}),coldControl:-12*fields.coldControl.penalty,
  enemyReach:-8*fields.enemyReach.penalty,deathProtection:-8*fields.deathProtection.reduce((n,s)=>n+s.penalty,0),
  raidOpportunity:fields.raid.units.reduce((n,u)=>n+6*u.jumpOpportunity,0),raidValue:8*fields.raid.value,
  trainingValue:4*(fields.training?.value||0),trainingRisk:-6*(fields.training?.penalty||0),
  bountyValue:.2*(fields.bounty?.value||0),formValue:12*(fields.forms?.value||0),formRisk:-8*(fields.forms?.penalty||0),airIntercept:fields.airIntercept?.value||0};
}
export function strategyScore(ep,layout,fields=strategyFields(ep,layout)){
 return Object.values(strategyScoreParts(ep,layout,fields)).reduce((n,v)=>n+v,0);
}
