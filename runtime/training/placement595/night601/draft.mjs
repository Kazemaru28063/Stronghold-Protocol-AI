import {fieldFeatures,bossFeatures}from'./mechanics.mjs';
import {mover}from'./moves.mjs';
import {signature}from'../../placement/environment.mjs';
import {unique}from'./foundation.mjs';
import {healthCost}from'../../value389/reprice453/health.mjs';
export const by=(a,fn)=>a.slice().sort((x,y)=>fn(y)-fn(x));
export function axes(m){
 if(m.boss)return {
  balanced:f=>f.safe,attack:f=>2.5*f.focus+1.5*f.leader+f.auxiliary-.25*f.coreRisk+.2*f.activeDps,
  cover:f=>f.healMain+f.focus+f.leader*.7-.8*f.coreRisk-.67*f.risk+.31*f.firstAid+.14*f.front+.21*f.nearCare,
  escort:f=>f.activeDps+.8*f.focus+.5*f.leader+.28*f.covered+.18*f.front+.2*f.healMain-.2*f.risk+.18*f.enemyFocus,
  response:f=>f.safe-.4*f.risk-.5*f.coreRisk+.3*f.healMain+.3*f.hitRate/(2+f.hitRate)+.2*f.patrolFocus+.2*f.duel-.3*f.snare
 };
 const price=healthCost(m.s.round,m.s.lp,1);
 const prod=f=>f.prod+.45*(f.castGain||0)+.14*(f.dynamic||0);
 return {
  balanced:f=>f.safety+.32*f.comboScore+.36*f.effective-.78*f.exitRate+prod(f)/Math.max(6,price*.58),
  attack:f=>f.effective+f.focusFire+f.hitRate*.15+f.shotWindow+.67*f.coreAliveContact+f.airHit+f.hiddenFire*.35+.14*f.safety,
  cover:f=>f.safety+.7*f.firstBlockCare+.35*f.healerToCore+.32*f.taskCare-.31*f.hitGlass+.5*f.frontCare+.5*f.rootHold,
  escort:f=>f.safety*.45+f.hold+.3*f.backup-4*f.exitRate+.36*f.lastStand+f.killArea+.45*f.weakestContact,
  response:f=>prod(f)+.3*f.safety+.13*f.taskCare+.1*f.gravelReach+.1*f.gravelHit-.2*f.gravelRegen};
}
export function drafter(m,base){
 const {sk,ctx}=base,analyze=m.boss?bossFeatures(m,ctx):fieldFeatures(m,sk),ax=axes(m);
 const cache=new Map(),move=mover(m,sk,ctx);
 const evalOne=x=>{
  const k=signature(x.d);if(cache.has(k))return cache.get(k);
  const f=analyze(x.d.operators);
  const mtr=Object.fromEntries(Object.entries(ax).map(([k,fn])=>[k,fn(f)]));
  if(!Object.values(mtr).every(Number.isFinite))throw Error('bad assignment');
  const y={...x,f,mtr};cache.set(k,y);return y
 };
 function edit(d,{stop=()=>false,wide=false}={}){
  const {options,...z}=move(d.operators,{wide,stop});
  const pool=[];
  for(const {op,kind}of options){
   if(stop())break;
   const e=evalOne({name:'contact-'+kind,d:m.make(op,d)});
   pool.push(e)
  }
  return {pool,z}
 }
 function list(raw,n=6){
  const options=[];
  for(const k of Object.keys(ax)){
   const a=by(raw,x=>x.mtr[k]);if(!a.length)break;
   options.push(a[0]);
  }
  return unique([...options,...by(raw,x=>x.mtr.balanced)]).slice(0,n)
 }
 return {evalOne,edit,list,cache}
}