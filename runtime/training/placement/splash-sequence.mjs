// A bounded dependency check over public-route splash packets. This is not a
// second combat engine: movement, kills, statuses, revival and final scoring
// still belong to the native simulation. It asks whether a static decoy can
// actually remain alive, and where repeated fire goes after it is exhausted.
import {projectSplashPackets} from './native-splash-guidance.mjs';
import {supportAt,skillFractionAt} from './vital-support.mjs';
export function splashHealthTimeline({profiles,packets,plan=null,healing=null,horizon=90,deathTimes=[],layout=null}){
 const hp=profiles.map(r=>r.stats.maxHp),maxHp=hp.slice(),death=hp.map(()=>null),damage=hp.map(()=>0),healed=hp.map(()=>0),changes=[];
 // Keep mechanical rates. A source's estimated low reliability must not erase
 // its healing AND then be applied a second time by this explicit death check.
 const mechanical=healing?{...healing,links:healing.links.map(l=>({...l,rate:l.mechanicalRate??l.rate??l.amount}))}:null;
 // Preserve the exact packet time. Rounding the lethal hit down could make the
 // next pass discard that same hit as occurring after the predicted death.
 const byTime=new Map();for(const x of packets){const t=x.time;if(!byTime.has(t))byTime.set(t,[]);byTime.get(t).push(x);}
 const times=[...new Set([0,horizon,...byTime.keys(),...deathTimes.filter(t=>t!=null&&t>0&&t<horizon),...Array.from({length:Math.ceil(horizon)},(_,i)=>i+1).filter(t=>t<horizon)])].sort((a,b)=>a-b);let previous=0;
 for(const time of times){
  const alive=hp.map((v,i)=>v>0&&(deathTimes[i]==null||previous<deathTimes[i]-1e-8)),dt=time-previous;
  for(let i=0;i<hp.length;i++)if(alive[i]){
   const state=supportAt(profiles,plan,mechanical,i,previous,alive),end=supportAt(profiles,plan,mechanical,i,time,alive);
   hp[i]*=end.maxHp/maxHp[i];maxHp[i]=end.maxHp;
   // Reallocate ordinary medical healing when the enemy changes targets. A
   // recipient with zero opening pressure may become the next primary target.
   const direct=layout&&profiles.some(r=>r.healPhases?.length);
   const amount=((direct?0:state.heal+state.regen)+(profiles[i].passiveSelfHps||0))*dt;
   const actual=Math.max(0,Math.min(amount,maxHp[i]-hp[i]));hp[i]+=actual;healed[i]+=actual;
  }
  if(layout)for(let j=0;j<profiles.length;j++)if(alive[j])for(const ph of profiles[j].healPhases||[]){
   const on=skillFractionAt(profiles[j],previous),phase=ph.contactPhase==='on'?on:ph.contactPhase==='off'?1-on:1;
   if(phase<=0||ph.delay>0&&previous<profiles[j].firstReady+ph.delay)continue;
   const conditional=['attack','damage'].includes(ph.kind),links=(mechanical?.links||[]).filter(l=>l.source===j&&l.kind===ph.kind),opportunity=conditional?Math.min(1,links.reduce((n,l)=>n+(l.mechanicalRate??l.rate??0),0)/Math.max(1,ph.rate)):1;
   const eligible=profiles.flatMap((r,i)=>hp[i]>0&&(deathTimes[i]==null||previous<deathTimes[i]-1e-8)&&(ph.global||ph.grid.has(layout[i].key))&&(ph.kind==='regen'||!r.noHeal||i===j)?[i]:[]);
   eligible.sort((a,b)=>hp[a]/maxHp[a]-hp[b]/maxHp[b]);
   const targets=ph.kind==='regen'?eligible:eligible.filter(i=>hp[i]<maxHp[i]-1e-8).slice(0,ph.count??1);
   for(const i of targets){const amount=ph.rate*phase*opportunity*dt*(ph.kind==='regen'?1:(profiles[i].stats.healingTakenMul??1)),actual=Math.max(0,Math.min(amount,maxHp[i]-hp[i]));hp[i]+=actual;healed[i]+=actual;}
  }
  // Same-time packets are accumulated before the next healing tick. No HPS
  // can revive a target that the combined packet has already killed.
  for(const x of byTime.get(time)||[])if(hp[x.unit]>0){const amount=x.amount*x.probability;hp[x.unit]-=amount;damage[x.unit]+=amount;}
  for(let i=0;i<hp.length;i++)if(hp[i]<=0&&death[i]===null){death[i]=time;changes.push({unit:i,time,damage:damage[i],healed:healed[i]});}
  previous=time;
 }
 return {death,damage,healed,changes};
}
export function splashSequence(p,layout,profiles,mobile=[],{plan=null,healing=null,maxPasses=4}={}){
 if(!p.model.routes.some(rt=>rt.enemies.some(e=>/^enemy_(116[12]_(tidmag|magmot)|1040_bombd|1112_emppnt)/.test(e.key))))return null;
 const horizon=p.s.wave.timeLimit||90;let death=profiles.map(()=>null),packets=[],timeline=null,passes=0;
 for(;passes<maxPasses;passes++){
  const projected=projectSplashPackets(p,layout,profiles,mobile,death);
  // Keep the historical hits absorbed by exhausted decoys, including the lethal
  // hit. Future target changes must not erase their damage or resurrect a medic.
  const history=packets.filter(x=>death[x.unit]!==null&&x.time<=death[x.unit]+1e-8),merged=new Map();
  for(const x of [...history,...projected])merged.set([x.instance,x.time,x.unit].join(':'),x);
  packets=[...merged.values()].sort((a,b)=>a.time-b.time);timeline=splashHealthTimeline({profiles,packets,plan,healing,horizon,deathTimes:death,layout});
  const next=death.map((old,i)=>old===null?timeline.death[i]:timeline.death[i]===null?old:Math.min(old,timeline.death[i]));
  if(next.every((t,i)=>t===death[i])){death=next;passes++;break;}death=next;
 }
 const retargets=[];for(const x of packets.filter(x=>x.primary)){
  const previous=packets.filter(y=>y.primary&&y.instance===x.instance&&y.time<x.time).at(-1);
  if(previous&&previous.target!==x.target)retargets.push({instance:x.instance,from:previous.target,to:x.target,time:x.time,previousDeath:death[previous.target]});
 }
 const threatenedUntil=Math.min(horizon,Math.max(1,...p.model.routes.flatMap(rt=>p.s.wave.spawns.filter(sp=>rt.routeIndices?.includes(sp.routeIndex)).map(sp=>(sp.time||0)+Math.max(0,(sp.count||1)-1)*(sp.interval||0)+rt.tiles.length*rt.tileTime+6))));
 const outputAvailability=profiles.map((r,i)=>{if(death[i]===null)return 1;const first=Math.max(0,Math.min(threatenedUntil,r.firstReady||0)),span=Math.max(1,threatenedUntil-first);return Math.max(.025,Math.min(1,(death[i]-first)/span));});
 return {...timeline,death,packets,passes,retargets,threatenedUntil,outputAvailability,limitation:'Splash-only attrition and bounded retarget feedback, with finite decoys and retargeted timed medical healing. Not a promise of full survival; normal attacks, control, revival and actual enemy deaths remain native.'};
}
