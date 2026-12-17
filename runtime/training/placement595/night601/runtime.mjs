// Single seat, locked lineup. No economy, sale, skill choice or lineup action is exposed.
import {offerMerchants}from'../field602/merchant.mjs';
import {addControl}from'../solo620/control.mjs';
import {prepare}from'./opening.mjs';
import {race}from'./public-race.mjs';
import {publicInputs}from'./public.mjs';
import {json}from'./foundation.mjs';
import {roundBudget}from'../../value389/tempo395-budget.mjs';
import {createWorker}from'../../placement-network/worker.mjs';
import {fileURLToPath}from'node:url';
import assert from'node:assert/strict';
export const network='0090b10571e51626d3de7e55c72604561f39499d503db83f0ebee72004c0d3bb';
const weights=fileURLToPath(new URL('../../placement-data394/comparison/specialist/current.pt',import.meta.url));
export async function openPlacer({worker,python=process.env.RECONSTRUCTION_PYTHON||'python',bossFit=json('./boss3D.json'),roadFit=json('./road2.json'),bossMode='stable',roadMode='stable'}={}){
 const shared=!!worker;
 worker??=createWorker({modelPath:weights,python,startupTimeoutMs:80000,requestTimeoutMs:25000});
 await worker.ready;assert.equal(worker.modelInfo.sha256,network);
 async function plan({seat,profile,preview,factions},{budget=roundBudget(seat.round,1),adjust=true,mode,started=performance.now(),opts}={}){
  assert(budget>0&&budget<=(opts?.manual?10000:roundBudget(seat.round,1)));
  const inp=publicInputs({seat,profile,preview,factions});
  const boss=inp.isBoss,fit=boss?bossFit:roadFit;
  const z=await prepare(inp,fit,{worker,mode:mode??(boss?bossMode:roadMode),budget,msBase:performance.now()-started});
  offerMerchants(z);
  addControl(z);
  const first=z.pool.choose;
  opts?.initial?.(first);
  const out=adjust&&z.elapsed()<budget*.88?race(z,fit,opts):null;
  const d=out?.d??first;
  assert(z.base.sk.accepts(d.operators)&&z.m.valid(d.operators));
  const stats={t:seat.round,branch:profile.branch,budget,initialMs:z.ms,ms:z.elapsed(),calls:out?.calls||0,completed:out?.tied||0,
   submitted:z.pool.queue.length,tested:out?.shortlist.length||0,changed:!!out?.best,reason:out?.feedback?.reason,template:z.m.template,
   initial:z.pool.queue[0].name,source:out?.shortlist[out.best]?.name||z.pool.queue[0].name};
  if(z.pool.haste){
   const linked=z.pool.haste.linked;
   stats.haste={initial:linked(first),final:linked(d),
    proposed:z.pool.queue.filter(x=>linked(x.d)).length,
    tested:out?.shortlist.filter(x=>linked(x.d)&&x.rows.length>=2).length??0,
    candidates:out?.shortlist.map(x=>[x.name,linked(x.d),x.rows.length,x.rows.filter(r=>r[0]).length])??[]};
  }
  return {initial:first,deployment:d,stats}
 }
 return {plan,close:async()=>{if(!shared)await worker.close()}}
}
