import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {bossPlacement} from '../placement/boss-placement.mjs';

export function roundBudget(round,size){
  if(round<=3)return 1000;
  if(round<=6)return 2000;
  if(round<=9)return 4000;
  if(round<=13)return 7000;
  return size>1?20000:round===14?10000:15000;
}

if(!isMainThread && parentPort && workerData?.tempo395Planner){
  parentPort.once('message',async ({view:s,visible,seatPlan,lightProposals,earlyConnected,retained})=>{
    try{
      let planning=s,incumbent=retained??null;
      if(visible&&s.team.length===1){
        const {visibleWave}=await import('./overnight455/visible-wave.mjs');
        const wave=visibleWave({modeId:s.modeId,round:s.round,bossId:s.bossId,...visible});
        if(wave)planning={...s,waves:[wave]};
        if(seatPlan&&!incumbent){const {bindSeatPlan}=await import('./overnight455/seat-rescue455.mjs');incumbent=bindSeatPlan(s,seatPlan);}
      }
      const stages=[];
      const result=bossPlacement(planning,{budget:'quick',earlyLegalTeam:true,incumbent,lightProposals,earlyConnected,
        onSearchProgress:(deployments,simulations)=>parentPort.postMessage({deployments,simulations,stage:simulations?'search':'initial'}),
        onStageProgress:lightProposals?(stage,v)=>{
          stages.push(stage);parentPort.postMessage({deployments:v.deployments,simulations:v.simulations,stage,stages});
        }:undefined});
      parentPort.postMessage({deployments:result.deployments,simulations:result.simulations,stage:'finished',stages,done:true});
    }catch(e){parentPort.postMessage({error:e.stack});}
  });
}

export async function timedBoss(view,limit,{visible=null,seatPlan=null,lightProposals=false,earlyConnected=false,retained=null,progress=null}={}){
 const start=performance.now(),w=new Worker(new URL(import.meta.url),{workerData:{tempo395Planner:true}});
  let last=null,checkpoints=0;
  try{
    return await new Promise((resolve,reject)=>{
      const finish=()=>last?resolve({...last,elapsedMs:performance.now()-start,budgetMs:limit,checkpoints,revision:'public-boss395'}):reject(Error('No legal team before BOSS deadline'));
      const timer=setTimeout(finish,visible?Math.max(1,limit-35):limit);
      w.on('error',e=>{clearTimeout(timer);reject(e);});
      w.on('message',msg=>{
        if(msg.error){clearTimeout(timer);reject(Error(msg.error));return;}
        if(performance.now()-start<=limit){last=msg;if(!msg.done)checkpoints++;progress?.(msg);}
        if(msg.done){clearTimeout(timer);finish();}
      });
      w.postMessage({view,visible,seatPlan,lightProposals,earlyConnected,retained});
    });
  }finally{
    const closing=w.terminate();
    if(visible)void closing.catch(()=>{});else await closing;
  }
}
