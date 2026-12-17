import {pathToFileURL} from 'node:url';import path from 'node:path';
export async function makeExecutor(release,Base){
 const {createDeploymentController}=await import(pathToFileURL(path.join(release,'training/operations-alliance/deployment-controller-v26.mjs')));
 function apply(m,p,uids,deployment,send){
  const clientData={...m.data,chess:{...m.data.chess,...Object.fromEntries(p._diyRecords||[])}};
  const dc=createDeploymentController({observeFrames:()=>({public:m.publicView(),private:p.privateView()}),send,clientData,rng:()=>.5});
  dc.retireSummons();dc.applyOperators(deployment.operators.map((x,i)=>({...x,uid:uids[i]})));dc.applySummons(deployment,uids);
 }
 return function execute(m,p,uids,deployment,send){
  if(deployment.operators.length!==uids.length)throw Error('布局名单长度错误');
  // Exact inventory copy on an isolated native Match. Exercise the complete movement chain before touching live pieces.
  const shadow=new Base({roomCode:'AI-CHECK',mode:m.mode,modeId:m.modeId,seed:1,data:m.data,seats:[{seat:p.seat,playerId:p.playerId,isBot:false,connected:true,loadout:p.loadout,ops:p.ops,diy:p.diy}],send:()=>true,broadcast:()=>{},onEnd:()=>{},log:{info(){},debug(){},warn(){},error(){}},clientCombat:false,botRehearsal:0});
  try{
   shadow.phase='PREP';shadow.round=m.round;shadow.stageId=m.stageId;shadow.stage=m.stage;shadow.uidSeq=m.uidSeq;shadow.disabledBonds=[...m.disabledBonds];
   shadow.bossId=m.bossId;shadow.hiddenBossId=m.hiddenBossId;shadow.bossWaves=m.bossWaves?structuredClone(m.bossWaves):null;
   const q=shadow.order[0];
   for(const [k,v]of Object.entries(p))if(!['m','gd'].includes(k)&&typeof v!=='function')q[k]=structuredClone(v);
   q.m=shadow;q.gd=p.gd;q.isBot=false;q.ready=false;
   apply(shadow,q,uids,deployment,a=>shadow._handle(q,a));
  }finally{shadow.dispose();}
  apply(m,p,uids,deployment,send);
 };
}
