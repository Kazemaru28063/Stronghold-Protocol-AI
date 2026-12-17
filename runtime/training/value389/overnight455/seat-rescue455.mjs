import {evaluateBossWithRefill} from '../../placement/boss-environment.mjs';
import {timedBoss} from '../tempo395-budget.mjs';
import {confirmedBoss} from './layout.mjs';
import {visibleWave} from './visible-wave.mjs';
import {seed} from './native.mjs';
import {prefer,choose} from './boss-certify.mjs';

export async function compareAdditionalSeat(candidates,visible){
 const summaries=[],plans=[],timings=[];
 const start=performance.now();
 for(const view of candidates){
  const before=performance.now();
  const wave=visibleWave({modeId:view.modeId,round:view.round,bossId:view.bossId,...visible});
  if(!wave)return {accepted:false,choice:0,reason:'unmatched-wave'};
  const known={...view,waves:[wave]},quick=await timedBoss(known,10000);
  const plan=await confirmedBoss(known,quick,visible);
  const panels=[0,1].map(j=>Array.from({length:12},(_,i)=>{
   const r=evaluateBossWithRefill(known,plan.deployments,seed('extra-seat-visible',known.stageId,known.bossId,known.round,j,i),{prefixSeconds:240});
   return [Number(r.victory),r.victory?r.time/2:null,r.sustain.dps];
  }));
  summaries.push(panels);
  timings.push(performance.now()-before);
  plans.push({round:view.round,stageId:view.stageId,bossId:view.bossId,ids:view.team[0].roster.map(p=>[p.uid,p.id]),deployment:plan.deployments[0]});
 }
 let choice=0;
 for(let k=1;k<summaries.length;k++){
  const robustAgainst=j=>summaries[k].every((p,i)=>prefer(p,summaries[j][i]));
  if(robustAgainst(0)&&(choice===0||robustAgainst(choice)))choice=k;
 }
 return {accepted:choice!==0,choice,summaries,elapsedMs:performance.now()-start,armMs:timings,plan:plans[choice]};
}

export function bindSeatPlan(view,plan){
 if(!plan||view.team.length!==1||view.round!==plan.round||view.stageId!==plan.stageId||view.bossId!==plan.bossId)return null;
 const units=view.team[0].roster;
 if(units.length!==plan.ids.length||units.length!==plan.deployment.operators.length)return null;
 const indexes=new Map(plan.ids.map(([uid,id],i)=>[uid,{id,i}]));
 const sequence=units.map(u=>indexes.get(u.uid)?.id===u.id?indexes.get(u.uid).i:-1);
 if(sequence.includes(-1)||new Set(sequence).size!==units.length)return null;
 if(plan.deployment.summons?.length&&sequence.some((idx,i)=>i!==idx))return null;
 return [{...plan.deployment,operators:sequence.map(i=>plan.deployment.operators[i])}];
}

export function useSeatPlan(view,defaultPlan,plan,visible){
 const carried=bindSeatPlan(view,plan);
 if(!carried)return {layout:defaultPlan,reason:'different-live-roster-or-stage'};
 const wave=visibleWave({modeId:view.modeId,round:view.round,bossId:view.bossId,...visible});
 if(!wave)return {layout:defaultPlan,reason:'unmatched-live-preview'};
 if(JSON.stringify(carried)===JSON.stringify(defaultPlan.deployments))return {layout:defaultPlan,reason:'same-geometry'};
 const start=performance.now();
 const decision=choose({...view,waves:[wave]},[['original',defaultPlan.deployments],['rosterTrial',carried]],['seat-carry-live',view.stageId,view.round,view.bossId]);
 return {reason:decision.name,panels:Object.fromEntries(Object.entries(decision.panels).map(([k,p])=>[k,p.map(v=>v.reduce((a,r)=>a+r[0],0))])),layout:{...defaultPlan,deployments:decision.deployments,elapsedMs:(defaultPlan.elapsedMs??0)+performance.now()-start}};
}
