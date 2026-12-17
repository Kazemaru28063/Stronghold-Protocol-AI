import path from 'node:path';import {spawn} from 'node:child_process';import {createInterface} from 'node:readline';import assert from 'node:assert/strict';
import {root,here,mean,descriptor,normalizedInput} from './common.mjs';
import {makeProblem,buildBank,planFor,legal} from '../extract.mjs';
import {plannerInput} from '../planner-input.mjs';
import {repairGraph} from '../graph-repair.mjs';
import {defaultLayout,signature} from '../../placement/environment.mjs';
import {completeDeployment} from '../../placement/deployment.mjs';
import {strategyScore} from '../../placement/strategy-fields.mjs';
import {redeployGrantContract} from '../../placement/redeploy-grants.mjs';
export function worker(){
 const at=performance.now(),child=spawn(process.env.RECONSTRUCTION_PYTHON||'python',['-u',path.join(here,'worker.py')],{cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe']}),queue=[];
 let stderr='',resolveReady,rejectReady;const ready=new Promise((a,b)=>{resolveReady=a;rejectReady=b;});
 child.stderr.on('data',b=>stderr+=b);child.on('error',rejectReady);child.on('exit',code=>{if(code){const e=Error(stderr||'Python failed '+code);rejectReady(e);for(const q of queue.splice(0))q.reject(e);}});
 const rl=createInterface({input:child.stdout});rl.on('line',line=>{let x;try{x=JSON.parse(line);}catch(e){rejectReady(e);return;}if(x.ready)resolveReady({...x,coldMs:performance.now()-at});else {const q=queue.shift();if(x.error)q.reject(Error(x.error));else q.resolve(x);}});
 return {ready,async infer(bank,input,options){const start=performance.now(),{keyIndex,...serial}=bank;const payload=JSON.stringify({bank:serial,input,...options})+'\n';const answer=await new Promise((resolve,reject)=>{queue.push({resolve,reject});child.stdin.write(payload);});return {...answer,ipcMs:performance.now()-start};},close(){child.stdin.end();}};
}
export function context(s){const at=performance.now(),base=defaultLayout(s),initial=performance.now(),{p,ep}=makeProblem(s),problemEnd=performance.now(),bank=buildBank(p,ep),bankEnd=performance.now(),baseline=planFor(ep,bank,base),input=normalizedInput(s,p,bank,baseline),inputEnd=performance.now(),contract=redeployGrantContract(p,ep.fp,base);return {s,base,p,ep,bank,baseline,input,contract,ms:performance.now()-at,timing:{initial:initial-at,problem:problemEnd-initial,bank:bankEnd-problemEnd,input:inputEnd-bankEnd}};}
export async function proposals(w,c,options){
 const at=performance.now(),response=await w.infer(c.bank,c.input,options),candidates=[];let graphMs=0;
 for(const [i,a]of response.answers.entries()){
  const graph=repairGraph(c.p,c.ep,c.bank,a.plan,a.refined);graphMs+=graph.timingMs;
  const layout=graph.q.map((j,i)=>c.bank.choices[i][j]);assert.ok(legal(c.p,layout));
  const admissible=c.ep.admissible(layout)&&c.contract.valid(layout),realized=planFor(c.ep,c.bank,layout);
  const mapError=mean(a.plan.maps.slice(0,8).flatMap((row,k)=>{const scale=Math.max(.05,Math.sqrt(mean(row.map(x=>x*x))));return row.map((x,t)=>((x-realized.maps[k][t])/scale)**2);}));
  candidates.push({mode:options.ids?.[i]??i,layout,admissible,plan:a.plan,realized:{maps:realized.maps,graph:realized.graph},graph:graph.final,mapError,guide:admissible?strategyScore(c.ep,layout):null,descriptor:descriptor(c.bank,realized,c.input,c.p.model.routes)});
 }
 const valid=candidates.filter(x=>x.admissible),base={layout:c.base,guide:strategyScore(c.ep,c.base),mode:'fallback'};
 const chosen=[base,...valid].sort((a,b)=>b.guide-a.guide)[0],deployment=completeDeployment(c.s,chosen.layout);
 return {candidates,deployment,chosenMode:chosen.mode,unique:new Set(valid.map(x=>signature(x.layout))).size,timing:{...c.timing,context:c.ms,ipc:response.ipcMs,python:response.timingMs,graph:graphMs,total:c.ms+performance.now()-at}};
}
