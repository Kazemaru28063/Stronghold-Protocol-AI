// Preparation estimates only. The simulator, not this allocator, owns actual
// lowest-HP targeting. General healing and active-covenant preferences are separate.
const clamp=x=>Math.max(0,Math.min(1,x));
export function healingPreferences(p,sources){
 return sources.map(s=>p.active.includes('indomShip')&&/^chess_char_2_12_/.test(s.id)?-1:1);
}
// Mobile healers provide no guaranteed healing to the fixed front. Nevertheless
// their legal native-path landing envelope can interfere with Indom recipients.
// This is a possible-coverage warning, not a uniform teleport probability.
export function mobileHealingCoverage(p,fp,layout,profiles,mobile,preferences){
 const out=[],road=new Set(p.model.routes.filter(r=>!r.fly&&r.n>0).flatMap(r=>r.tiles));
 profiles.forEach((r,j)=>{
  if(!mobile[j]||!r.healPhases?.some(ph=>ph.rate>0))return;
  const occupied=new Set(layout.filter((_,i)=>i!==j).map(x=>x.key));
  const origins=p.choices[j].filter(pos=>pos.dir===layout[j].dir&&(p.s.mechanismRevision!=='v32'||!occupied.has(pos.key))&&(pos.key===layout[j].key||[...fp.profile(j,pos,false).initial].some(k=>road.has(k))));
  for(let i=0;i<profiles.length;i++)if(i!==j&&preferences[i]<0){
   const covered=origins.filter(pos=>fp.profile(j,pos,false).healPhases.some(ph=>ph.rate>0&&(ph.global||ph.grid.has(layout[i].key))&&(ph.kind==='regen'||!profiles[i].noHeal)));
   if(covered.length)out.push({source:j,target:i,globalOnly:false,mobilePossible:true,possibleLandings:origins.length,coveredLandings:covered.length});
  }
 });return out;
}

export function allocateHealing({layout,profiles,pressure,contact,mobile,preferences,phaseContact=null,availability=null,importance=null,doctrine=false,mobileCoverage=[],sourceReliability=null}){
 const heal=profiles.map(()=>0),regen=profiles.map(()=>0),links=[];
 profiles.forEach((h,j)=>{
  if(mobile[j])return;
  for(const phase of h.healPhases||[]){
   const opportunity=(['damage','attack'].includes(phase.kind)?clamp((phaseContact?.[j]?.[phase.contactPhase]??contact[j])/3):1)*(availability?.[j]??1);
   const targets=profiles.flatMap((r,i)=>(phase.global||phase.grid.has(layout[i].key))&&(phase.kind==='regen'||!r.noHeal||i===j)?[i]:[]);
   // Expected HP-ratio deficit approximates the engine's lowest-HP-ratio choice.
   // Negative-value recipients remain selectable: the player cannot forbid a heal.
   const deficits=targets.map(i=>Math.max(0,pressure[i]-heal[i]-regen[i])/Math.max(1,profiles[i].stats.maxHp));
   const sum=deficits.reduce((a,b)=>a+b,0);
   targets.forEach((i,k)=>{
    const mote=h.bardMotes,at=layout[j].key.split(',').map(Number),to=layout[i].key.split(',').map(Number);
    const close=mote&&i!==j&&Math.hypot(at[0]-to[0],at[1]-to[1])<=mote.radius;
    const competing=close?layout.filter((p,k)=>k!==j&&Math.hypot(at[0]-Number(p.key.split(',')[0]),at[1]-Number(p.key.split(',')[1]))<=mote.radius).length:0;
    const amplification=close?1+(mote.multiplier-1)*(mote.permanentOn&&phase.contactPhase==='on'?1:Math.min(1,mote.count/Math.max(1,competing))):1;
    const rate=phase.rate*phase.weight*opportunity*amplification;
    const share=phase.kind==='regen'?1:sum>0?(phase.count===Infinity?+(deficits[k]>0):Math.min(1,phase.count*deficits[k]/sum)):0;
    const reliability=sourceReliability?.[j]??1,mechanicalRate=phase.weight>0?rate*share*(phase.kind==='regen'?1:(profiles[i].stats.healingTakenMul??1))/phase.weight:0;
    const amount=mechanicalRate*phase.weight*reliability;
    if(amount<=0)return;
    (phase.kind==='regen'?regen:heal)[i]+=amount;
    links.push({source:j,target:i,kind:phase.kind,amount,rate:mechanicalRate*reliability,mechanicalRate,reliability,phase:phase.contactPhase||'all',weight:phase.weight,delay:phase.delay||0,valueSign:preferences[i]});
   });
  }
 });
 const harmful=profiles.reduce((v,r,i)=>v+(preferences[i]<0?Math.min(1,(heal[i]+regen[i])/Math.max(1,pressure[i])):0),0);
 const useful=profiles.reduce((v,r,i)=>v+(preferences[i]>0?Math.min(pressure[i],heal[i]+regen[i])/Math.max(1,pressure[i])*(pressure[i]>0?1:0)*(importance?.[i]??1):0),0);
 // Geometric risk survives even when a medic is initially eaten or the recipient
 // is currently estimated unhurt. Respawns must not silently make it desirable.
 const forbiddenCoverage=doctrine?mobileCoverage.slice():[],unserved=[],coverage=[];
 if(doctrine)profiles.forEach((h,j)=>{
  if(mobile[j])return;
  for(let i=0;i<profiles.length;i++)if(i!==j&&preferences[i]<0&&h.healPhases?.some(ph=>ph.rate>0&&ph.weight>0&&(ph.global||ph.grid.has(layout[i].key))&&(ph.kind==='regen'||!profiles[i].noHeal)))
   forbiddenCoverage.push({source:j,target:i,globalOnly:h.healPhases.filter(ph=>ph.rate>0&&ph.weight>0).every(ph=>ph.global)});
 });
 if(doctrine)profiles.forEach((r,i)=>{if(preferences[i]>0&&pressure[i]>0){
  const sustain=heal[i]+regen[i]+(r.passiveSelfHps||0)+(r.hitSelfHps||0)*clamp(contact[i]/3);
  const shortage=Math.max(0,pressure[i]-sustain),fraction=Math.min(1,shortage*8/Math.max(1,r.stats.maxHp));
  if(fraction>0)unserved.push({target:i,fraction,noHeal:r.noHeal});
 }});
 // A cheap pressure estimate can declare the line fully healed too early. Keep
 // geometric support useful even then, without counting that healing twice as
 // real HP. Self-only/global regeneration cannot satisfy this placement test.
 if(doctrine)profiles.forEach((h,j)=>{
  if(mobile[j])return;
  const phases=(h.healPhases||[]).filter(ph=>!ph.global&&ph.rate>0&&ph.weight>0);
  if(!phases.length)return;
  let value=0;
  for(const ph of phases){
   const reachable=profiles.flatMap((r,i)=>i!==j&&preferences[i]>0&&(ph.kind==='regen'||!r.noHeal)&&ph.grid.has(layout[i].key)?[i]:[]);
   const opportunity=['damage','attack'].includes(ph.kind)?clamp((phaseContact?.[j]?.[ph.contactPhase]??contact[j])/3):1;
   const needs=reachable.map(i=>Math.min(1,pressure[i]*12/Math.max(1,profiles[i].stats.maxHp))*(importance?.[i]??1)).sort((a,b)=>b-a);
   value+=ph.weight*opportunity*needs.slice(0,Math.min(3,ph.count)).reduce((a,b)=>a+b,0);
  }
  const reliability=(availability?.[j]??1)*(sourceReliability?.[j]??1);
  coverage.push({source:j,value:value*reliability,geometricValue:value,reliability});
 });
 return {heal,regen,links,harmful,useful,forbiddenCoverage,unserved,coverage,sourceReliability};
}

export function ammoContributors(g,i,layout){
 const xy=k=>k.split(',').map(Number),a=xy(layout[i].key);
 // The holder's OWN ammunition is eligible in the native engine; another
 // operator must be in a distinct adjacent cell, never co-located in a relaxed
 // search state. This distinction matters to displacement-based proposals.
 if(g.bbStr?.range_id==='x-5')return layout.flatMap((pos,j)=>{const b=xy(pos.key);return j===i||Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1?[j]:[];});
 if(g.bbStr?.range_id==='1-1'){
  const d={UP:[1,0],RIGHT:[0,1],DOWN:[-1,0],LEFT:[0,-1]}[layout[i].dir];
  return layout.flatMap((pos,j)=>pos.key===[a[0]+d[0],a[1]+d[1]].join(',')?[j]:[]);
 }
 return [i];
}
