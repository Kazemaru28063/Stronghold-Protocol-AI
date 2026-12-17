import {bossProblem} from '../../placement/boss-geometry.mjs';
import {createHash} from 'node:crypto';
import {evaluate,signature} from '../../placement/environment.mjs';
import {select} from '../reteach454/admission.mjs';
import {visibleWave} from './visible-wave.mjs';
import {rescueWhenDangerous} from './rescue455.mjs';
import {bossSpecialist} from '../../placement/boss-search.mjs';
import {evaluateBoss} from '../../placement/boss-environment.mjs';
const hash=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest().readUInt32LE();
export function publicRoadPick(view,root,nodes,env,factions,preview,bountyCards,rescue=false){
 const wave=visibleWave({modeId:view.modeId,round:view.round,factions,preview});
 if(!wave)return null;
 const set=new Set(),candidates=[];
 for(const v of [root,...nodes])if(v?.dep&&!set.has(signature(v.dep))&&candidates.length<4){set.add(signature(v.dep));candidates.push(v);}
 const forecast={...view,wave,bountyCards};
 const draws=candidates.map(v=>Array.from({length:8},(_,i)=>{const r=evaluate(forecast,v.dep,hash(env,view.round,'public455',i));return [r.lpLoss,r.weightedLayerGain];}));
 const pick=select(draws,view.round,view.lp,'new');
 let best=candidates[pick],extra=null;
 if(rescue&&draws[pick].some(v=>v[0]>=view.lp)){
  const r=rescueWhenDangerous(forecast,best.dep,{firstPanel:draws[pick]});
  if(r.changed)best={...best,dep:r.deployment,kind:'public-risk-rescue'};
  extra={risk:r.risk,scanned:r.scanned,changed:r.changed,seconds:r.seconds,calls:r.calls,iterations:r.iterations??0};
 }
 return {best,choices:candidates.length,tests:8*candidates.length+(extra?.calls??0),pick,next:pick,forecast:'public-template',rescue:extra};
}
export async function confirmedBoss(view,incumbent,visible){
 const wave=visibleWave({modeId:view.modeId,round:view.round,bossId:view.bossId,factions:visible.factions,preview:visible.preview});
 if(!wave||view.team.length!==1)return {...incumbent,matched:false};
 const matched={...view,waves:[wave]},seeds=Array.from({length:12},(_,i)=>hash(view.bossId,view.round,'public-boss455',i));
 const grade=d=>seeds.map(k=>evaluateBoss(matched,d,k));
 const old=grade(incumbent.deployments),start=performance.now();
 const summary=v=>({wins:v.filter(x=>x.victory).length,score:v.reduce((a,x)=>a+x.score,0)/v.length});
 if(old.every(x=>x.victory&&x.time<150))return {...incumbent,matched:true,old:summary(old),selected:'incumbent-fast-clear'};
 const initial={...incumbent,analyses:incumbent.deployments.map((d,i)=>bossProblem(matched,i,d.operators).analyze(d.operators))};
 const refined=bossSpecialist(matched,initial,{budget:'quick',timeMs:35000,finalFacingTimeMs:8000});
 const revised=grade(refined.deployments),x=summary(old),y=summary(revised);
 const diff=revised.map((r,i)=>r.score-old[i].score),avg=y.score-x.score,se=Math.sqrt(diff.reduce((a,v)=>a+(v-avg)**2,0)/(diff.length*(diff.length-1)));
 const switchPlan=y.wins>=x.wins&&avg>Math.max(.1,1.64*se);
 return {deployments:switchPlan?refined.deployments:incumbent.deployments,elapsedMs:(incumbent.elapsedMs||0)+performance.now()-start,simulations:refined.simulations+24,revision:'public-template-455-v1',matched:true,old:x,challenger:y,selected:switchPlan?'tactical':'incumbent',guarded:refined.specialistGuard?.accepted??false};
}
