// Public preparation estimate, not an alternative battle engine. One-second
// contact windows prevent empty tiles / multiple targets from minting ammo.
import {stopSites} from './combat-geometry.mjs';
import {supportAt,hasTimedSupport} from './vital-support.mjs';
const coordinates=new Map();
const xy=k=>{if(!coordinates.has(k))coordinates.set(k,Object.freeze(k.split(',').map(Number)));return coordinates.get(k);};
const dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function contactOpportunity({p,fp,layout,profiles:rr,mobile,heal,regen,reveal=[],enemy=fp.enemy,supportPlan=null,healing=null}){
 const horizon=Math.ceil(p.s.wave.timeLimit||90),n=rr.length;
 const array=()=>Array.from({length:n},()=>new Float64Array(horizon));
 const off=array(),on=array(),threat=array(),blocked=array(),side=array();
 const opportunities=[];
 for(const route of p.model.routes){
  const stops=stopSites(route,layout,rr,mobile),spawns=p.s.wave.spawns.filter(s=>{
   const r=p.s.wave.routes[s.routeIndex];return r?.start.join(',')===route.tiles[0]&&(r.motion==='FLY')===route.fly;
  });
  for(const sp of spawns)for(let q=0;q<(sp.count||1);q++){
   let time=(sp.time||0)+q*(sp.interval||0),remaining=1;
   for(const tile of route.tiles){
    if(time>=horizon||remaining<.02)break;
    const stop=stops.get(tile),holder=stop?.unit,r=rr[holder];
    const held=stop?Math.min(6,r.stats.maxHp/Math.max(1,r.incoming*1.5-heal[holder]-regen[holder]),stop.capacity*2):0;
    const dwell=route.tileTime+held,end=Math.min(horizon,time+dwell);
    const visible=!enemy.stealth||reveal.some(s=>s?.has(tile))||!!stop;
    let fire=0;
    for(let i=0;i<n;i++){
     if(mobile[i])continue;
     const a=rr[i],own=holder===i;
     const normal=visible&&(a.initial.has(tile)||own)&&(!route.fly||a.baseAir);
     const skill=visible&&(a.active.has(tile)||own)&&(!route.fly||a.skillAir);
     // Time recovery can warm up on approach; attack recovery cannot.
     fire+=(normal?a.offDps:0)*(a.attackRecovery||time<a.firstReady?1:1-a.uptime)+(skill&&time>=a.firstReady&&!a.attackRecovery?a.onDps*a.uptime:0);
     for(let t=Math.floor(time);t<Math.ceil(end);t++){
      const dt=Math.max(0,Math.min(end,t+1)-Math.max(time,t))*remaining;
      if(normal)off[i][t]+=dt;if(skill)on[i][t]+=dt;
      if(own){blocked[i][t]+=dt;threat[i][t]+=a.incoming*(1-enemy.ranged)*dt;}
      else if(held&&normal)side[i][t]+=dt;
     }
    }
    if(enemy.ranged>0){
     const targets=rr.flatMap((a,i)=>!mobile[i]&&(!a.stats.flags?.stealth&&!a.stats.flags?.camou||holder===i)&&dist(tile,layout[i].key)<=(enemy.range||2)+.5?[i]:[]);
     targets.sort((i,j)=>(rr[j].stats.taunt||0)-(rr[i].stats.taunt||0)||xy(layout[j].key)[1]-xy(layout[i].key)[1]||xy(layout[i].key)[0]-xy(layout[j].key)[0]);
     const i=targets.includes(holder)?holder:targets[0];
     if(i!==undefined)for(let t=Math.floor(time);t<Math.ceil(end);t++)threat[i][t]+=rr[i].incoming*enemy.ranged*remaining*Math.max(0,Math.min(end,t+1)-Math.max(time,t));
    }
    remaining*=Math.exp(-fire*dwell/Math.max(1,route.hp*2));time=end;
   }
  }
 }
 for(let i=0;i<n;i++){
  const r=rr[i],src=fp.sources[i],sk=src.sk,ammo=new Float64Array(horizon),alive=new Float64Array(horizon);
  let hp=r.stats.maxHp,maxHp=r.stats.maxHp,sp=sk.initialSp||0,left=0,active=sk.kind==='passive',until=0,attackClock=0,firstSkill=null,firstAttack=null,damage=0,normalAttacks=0,skillAttacks=0,sideSeconds=0,contactSeconds=0,death=null;
  for(let t=0;t<horizon;t++){
   if(hp<=0){death??=t;break;}alive[t]=1;
   const vital=hasTimedSupport(supportPlan,healing)?supportAt(rr,supportPlan,healing,i,t):null;
   if(vital){hp*=vital.maxHp/maxHp;maxHp=vital.maxHp;}
   if(active&&sk.kind!=='ammo'&&sk.kind!=='passive'&&sk.kind!=='toggle'&&t>=until)active=false;
   const normalContact=clamp(off[i][t]),skillContact=clamp(on[i][t]);
   if(!active){
    if(sk.spType==='time')sp+=r.stats.spRecovery;
    if(sk.spType==='hurt'&&threat[i][t]>0)sp+=Math.min(2,threat[i][t]/Math.max(1,r.incoming));
    if(sp>=sk.cost&&(skillContact>0||r.healer>0||r.regen>0)&&sk.kind!=='instant'&&sk.kind!=='charges'){
     active=true;sp=0;left=r.ammo?.bullets||0;until=t+(sk.kind==='toggle'?horizon:sk.duration);firstSkill??=t;
    }
   }
   const contact=active?skillContact:normalContact;
   // Counter skills require damage, including ranged fire; extra no-ammo attacks
   // never count as consumed bullets. The engine remains the final authority.
   const attacking=active&&r.counterHit?clamp(threat[i][t]/Math.max(1,r.incoming)):contact;
   const canAttack=active?(r.onDps>0||r.counterHit>0):r.offDps>0;
   const interval=active&&r.counterHit?Math.max(.1,r.counterInterval):Math.max(.1,active?r.skillStats.interval:r.stats.interval);
   const hits=canAttack?attacking/interval:0;
   attackClock+=hits;const attacks=Math.floor(attackClock);attackClock-=attacks;
   if(attacks){firstAttack??=t;contactSeconds+=attacking;sideSeconds+=Math.min(attacking,side[i][t]);
    if(active){skillAttacks+=attacks;damage+=attacks*(r.counterHit||r.onDps*interval);
     if(sk.kind==='ammo'){const spent=Math.min(left,attacks*(r.ammo?.perAttack||1));ammo[t]=spent;left-=spent;if(left<=0)active=false;}
    }else{normalAttacks+=attacks;damage+=attacks*r.offDps*interval;if(sk.spType==='attack')sp+=attacks;}
   }
   // No imaginary hits => no reaper regeneration. Use actual available targets,
   // not block capacity, to bound the number of heals per attack.
   const self=(r.passiveSelfHps||0)+attacks*(src.pr.selfHeal||0)*Math.min(2,Math.max(1,active?on[i][t]:off[i][t]))+(r.triggerSelfHps||0)*clamp(blocked[i][t]);
   const defensive=active?Math.max(.15,(Math.max(0,fp.enemy.atk-r.skillStats.def)+fp.enemy.atk*.05)/(Math.max(0,fp.enemy.atk-r.stats.def)+fp.enemy.atk*.05)):1;
   hp-=threat[i][t]*defensive;
   // A lethal packet ends this estimate before a later heal can be credited.
   // Clamping after adding HPS used to let high-throughput heal revive a unit.
   if(hp<=0){death=t;alive[t]=0;break;}
   hp=Math.min(maxHp,hp+(vital?.heal??heal[i])+(vital?.regen??regen[i])+self);
  }
  opportunities.push({unit:i,name:r.name,firstAttack,firstSkill,death,normalAttacks,skillAttacks,ammoSpent:ammo.reduce((a,b)=>a+b,0),damage,sideSeconds,contactSeconds,offPath:!p.model.routes.some(rt=>!rt.fly&&rt.tiles.includes(layout[i].key)),ammo,alive});
 }
 return {units:opportunities,horizon,limitation:'Approximate public-wave contact windows; no future RNG. Block dwell, kills, aggro and healing are estimates. Real-engine ammo/layer events determine acceptance.'};
}

export function sharedAmmo(opportunity,indices,holder){
 return indices.reduce((n,j)=>n+opportunity.units[j].ammo.reduce((a,v,t)=>a+v*opportunity.units[holder].alive[t],0),0);
}
