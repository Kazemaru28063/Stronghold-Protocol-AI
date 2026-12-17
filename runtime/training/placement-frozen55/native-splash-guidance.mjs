// Native enemy adapters. Only shapes implemented by the copied original engine
// are described here; this does not invent a new enemy ability or wave.
import {stopSites} from './combat-geometry.mjs';
const xy=k=>k.split(',').map(Number);
const dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
export function splashShape(key){
 if(/^enemy_116[12]_(tidmag|magmot)/.test(key))return 'plus';
 if(/^enemy_1040_bombd/.test(key))return 'square';
 if(/^enemy_1112_emppnt/.test(key))return 'circle';
 return null;
}
export function splashVictim(shape,center,target){const a=xy(center),b=xy(target),dr=Math.abs(a[0]-b[0]),dc=Math.abs(a[1]-b[1]);return shape==='plus'?dr+dc<=1:shape==='circle'?Math.hypot(dr,dc)<=1.45:Math.max(dr,dc)<=1;}
export function nativeSplashExposure(p,layout,profiles,mobile=[]){
 const clusters=[],pressure=profiles.map(()=>0),exposure=profiles.map(()=>[]),total=p.model.routes.reduce((n,r)=>n+r.n,0)||1;
 const peak=Math.max(1,...profiles.map(r=>r.dps));let penalty=0;
 for(const rt of p.model.routes){
  const stops=stopSites(rt,layout,profiles,mobile);
  for(const foe of rt.enemies||[]){
   const shape=splashShape(foe.key);if(!shape)continue;
   const range=foe.stats.rangeRadius||2.5,seen=new Set();let remaining=1;
   for(let k=0;k<rt.tiles.length;k++){
    const tile=rt.tiles[k],holder=stops.get(tile)?.unit;
    const visible=i=>!(profiles[i].stats.flags?.stealth||profiles[i].stats.flags?.camou)||holder===i;
    const choices=profiles.flatMap((r,i)=>!mobile[i]&&visible(i)&&dist(tile,layout[i].key)<=range+.5?[i]:[]).sort((a,b)=>(profiles[b].stats.taunt||0)-(profiles[a].stats.taunt||0)||xy(layout[b].key)[1]-xy(layout[a].key)[1]||xy(layout[a].key)[0]-xy(layout[b].key)[0]);
    const target=choices.includes(holder)?holder:choices[0];
    if(target!==undefined){
     const victims=profiles.flatMap((r,i)=>!mobile[i]&&(!(r.stats.flags?.stealth)||holder===i)&&splashVictim(shape,layout[target].key,layout[i].key)?[i]:[]),sig=target+':'+victims.join(',');
     if(!seen.has(sig)){
      seen.add(sig);const firstArrival=rt.firstSpawn+k*rt.tileTime,early=1-.5*k/Math.max(1,rt.tiles.length-1);
      const importance=i=>.3+profiles[i].dps/peak+(profiles[i].healer>0||profiles[i].regen>0?.7:0)+(p.gs[i].some(g=>g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND')?.5:0);
      const secondary= victims.filter(i=>i!==target);
      const value=secondary.reduce((n,i)=>n+importance(i),0)*remaining*early*foe.n/total;
      clusters.push({target,victims,tile,route:rt.tiles[0],enemy:foe.key,shape,firstArrival,remaining,penalty:value});penalty+=value;
      for(const i of secondary){
       const st=profiles[i].stats,atk=foe.atk,raw=foe.stats.dmgType==='arts'?atk*Math.max(.05,1-st.res/100)*(st.artsTakenMul??1):Math.max(atk*.05,atk-st.def)*(st.physTakenMul??1);
       const rate=raw*(st.dmgTakenMul??1)/Math.max(.15,(foe.stats.bat||2)*100/(foe.stats.aspd||100))*Math.min(3,rt.peak6||1)*remaining;
       pressure[i]=Math.max(pressure[i],rate);exposure[i].push({route:rt.tiles[0],incoming:rate,firstArrival,enemy:foe.key});
      }
     }
    }
    const fire=profiles.reduce((n,r,i)=>n+(!mobile[i]&&(r.initial.has(tile)||r.active.has(tile))&&(!rt.fly||r.baseAir||r.skillAir)?r.dps:0),0);
    remaining*=Math.exp(-fire*rt.tileTime/Math.max(1,rt.hp*1.8));
   }
  }
 }
 return {penalty,clusters,pressure,exposure};
}
