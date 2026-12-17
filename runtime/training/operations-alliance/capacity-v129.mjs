// Inventory logistics for an already approved lineup. No search, opponent
// state, policy feedback, or extra placement authority enters the economy port.
import assert from 'node:assert/strict';
import {assets} from '../operations-cover/identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {createHumanPlacementView} from '../operations-random/human-placement-view.mjs';

// Runner-side optional capability. Calls without capacityMove are exactly the
// old filler; the opt-in branch uses the existing human-client move executor.
export function capacityAwareFillV129({controller,observeFrames,clientData}) {
 const fill=request=>{
  const p=request?.capacityMove;
  if(!p)return controller.fillBoard();
  const f=observeFrames(),view=createHumanPlacementView({observeFrames,clientData});
  assert.equal(f.public.round,p.round,'Capacity move crossed round');
  assert.equal(f.public.stageId,p.stageId,'Capacity move crossed stage');
  assert.equal(f.private.playerId,p.playerId,'Capacity move crossed player');
  assert(!view.find(p.soldUid),'Capacity seller still owned');
  assert.equal(view.find(p.uid)?.area,'hand','Selected capacity mover is no longer in hand');
  const proposal=view.moveIntent(p.uid,p.to);
  assert(proposal.gate.ok&&proposal.intent?.t==='g.move','Capacity relocation became illegal');
  assert(!view.board.has(`${p.to.row},${p.to.col}`),'Capacity target must remain empty');
  const occupants=view.hand.map(u=>u?.uid);
  controller.move(p.uid,p.to,p.dir);
  view.refresh();
  assert.equal(view.find(p.uid)?.area,'board');
  if(!view.hand.some(x=>!x)){
   // The native placement can immediately fill the vacated slot with this owner's summon.
   // The pending purchase is checked again against the newly settled hand in nativeServicesLinear.
   const appeared=view.hand.filter(u=>u&&!occupants.includes(u.uid));
   assert(appeared.some(u=>u.kind==='token'&&u.ownerUid===p.uid),'Capacity relocation did not free a hand slot');
  }
 };
 fill.planAfterSale=(o,soldUid,moveUid)=>{
  const raw=observeFrames();
  if(raw.public.round!==o.public.round||raw.private.playerId!==o.own.playerId)return null;
  const f=structuredClone(raw),sold=f.private.board.find(x=>x.uid===soldUid),incoming=f.private.hand.find(x=>x?.uid===moveUid);
  if(!sold||!incoming||sold.kind!=='chess'||incoming.kind!=='chess'||sold.items?.length)return null;
  f.private.board=f.private.board.filter(x=>x.uid!==soldUid&&x.ownerUid!==soldUid);
  f.private.deployCount=Math.max(0,f.private.deployCount-1);
  const view=createHumanPlacementView({observeFrames:()=>f,clientData});
  // Prefer the vacated legal cell; otherwise choose a legal empty cell. The
  // actual combat layout is still resolved later by the unchanged placer.
  const keys=[`${sold.row},${sold.col}`,...view.deployMap().keys()];
  for(const key of new Set(keys)){
   if(view.board.has(key))continue;
   const [row,col]=key.split(',').map(Number),to={area:'board',row,col};
   if(!view.legalTile(incoming,row,col)||!view.moveIntent(moveUid,to).gate.ok)continue;
   return{soldUid,uid:moveUid,to,dir:incoming.dir||'RIGHT',round:o.public.round,stageId:o.public.stageId,playerId:o.own.playerId};
  }
  return null;
 };
 return fill;
}

export function boardCapacityPlanV129(o,c,d,{requestedAction,decision={},planAfterSale}={}) {
 if(typeof planAfterSale!=='function'||!d||o.public.phase!=='PREP'||o.own.ready||o.own.hand.some(x=>!x)||o.own.temp.some(Boolean))return null;
 if(!['g.buy','g.reward'].includes(requestedAction?.t))return null;
 const slot=requestedAction.t==='g.buy'?o.own.shop.slots[requestedAction.slot]:o.own.shop.rewardOffer?.slots[requestedAction.idx];
 if(!slot||slot.sold||slot.kind!=='chess')return null;
 const incomingId=c.chess[slot.id]?.baseId;if(!incomingId)return null;
 const all=assets(o),selected=new Set(d.selectedUids||[]),allowed=new Set(d.economy?.disposableUids||[]);
 const protectedUids=new Set([...(d.protectedUids||[]),...(d.economy?.protectedStructureUids||[]),...(decision.state?.bridge?.heldUids||[])]);
 // Buying this offer must not sacrifice either ingredient of its merge. Nor
 // may the logistics mover be an ingredient we are about to merge away.
 for(const p of all)if(c.chess[p.id]?.baseId===incomingId)protectedUids.add(p.uid);
 const movers=all.filter(p=>p.kind==='chess'&&p.zone==='hand'&&selected.has(p.uid)&&c.chess[p.id]?.baseId!==incomingId);
 if(!movers.length)return null;
 for(const s of [...(d.saleValues||[])].sort((a,b)=>(a.order??0)-(b.order??0))){
  const p=all.find(p=>p.uid===s.uid),finance=p&&chessFinance(p.id,c);
  if(!p||p.zone!=='board'||p.kind!=='chess'||p.items?.length||selected.has(p.uid)||protectedUids.has(p.uid)||!allowed.has(p.uid)||s.loss>0||!Number.isFinite(s.loss))continue;
  if(!finance||finance.specialOnSell||!checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)continue;
  for(const mover of movers){
   const capacityMove=planAfterSale(o,p.uid,mover.uid);if(!capacityMove)continue;
   const projected=structuredClone(o),idx=projected.own.hand.findIndex(x=>x?.uid===mover.uid);
   projected.own.board=projected.own.board.filter(x=>x.uid!==p.uid);
   projected.own.hand[idx]=null;
   projected.own.board.push({...mover,row:capacityMove.to.row,col:capacityMove.to.col});
   projected.own.funds+=finance.sale;
   if(requestedAction.t==='g.buy')projected.own.shop.slots[requestedAction.slot].price=baseQuoteUpper(slot,c);
   if(!checkAction(projected,requestedAction,c).plausible)continue;
   const purchaseMetadata=Object.fromEntries(['purchaseRequest','acquisitionIntent','itemPurchaseIntent','economic'].filter(k=>decision[k]!=null).map(k=>[k,decision[k]]));
   return{action:{t:'g.sell',uid:p.uid},reason:'满席：卖获准弃用的旧占位，搬上已获选手牌腾席，再兑现既定购牌',saleConsent:s,capacityMove,
    capacityCommit:{action:requestedAction,id:slot.id,round:o.public.round,playerId:o.own.playerId,purchaseMetadata},projectedFunds:projected.own.funds};
  }
 }
 return null;
}

// Install in an actor, wrapping its existing native services. bindFillBoard is
// called once per runPrep; onResult is called only after a successful action.
// Frozen controllers can therefore remain unchanged.
export function createCapacityServicesV129({nativeServicesLinear,capacityFromContract}) {
 let capability=null,pendingMove=null,commit=null;
 const wrap=(decision,fix)=>({...decision,requestedAction:undefined,unsupported:undefined,economic:undefined,purchaseRequest:undefined,funding:undefined,completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,...fix});
 const api={
  bindFillBoard(fillBoard){
   capability=typeof fillBoard==='function'?fillBoard:()=>{};
   return async()=>{
    if(!pendingMove)return capability();
    const p=pendingMove;pendingMove=null;
    await capability({capacityMove:p});
   };
  },
  nativeServicesLinear(o,c,d,decision){
   if(commit){
    const slot=commit.action.t==='g.buy'?o.own.shop.slots[commit.action.slot]:o.own.shop.rewardOffer?.slots[commit.action.idx];
    if(o.public.round===commit.round&&o.own.playerId===commit.playerId&&slot?.id===commit.id&&!slot.sold&&checkAction(o,commit.action,c).plausible)
     return wrap(decision,{action:commit.action,reason:'已完成获准容量搬运：兑现原定购牌',capacityCommit:commit,...commit.purchaseMetadata});
    commit=null;
   }
   const result=nativeServicesLinear(o,c,d,decision);
   if(result.action||decision.state?.trade)return result;
   const requestedAction=result.requestedAction||decision.requestedAction;
   if(!['g.buy','g.reward'].includes(requestedAction?.t))return result;
   if(checkAction(o,requestedAction,c).reason!=='HAND_FULL')return result;
   const fix=boardCapacityPlanV129(o,c,d,{requestedAction,decision,planAfterSale:capability?.planAfterSale});
   return fix?wrap(result,fix):result;
  },
  capacityFromContract(o,c,d,options){return capacityFromContract(o,c,d,options);},
  onResult(before,after,decision){
   if(decision.capacityMove&&decision.action?.t==='g.sell'&&!assets(after).some(p=>p.uid===decision.action.uid)){
    pendingMove=decision.capacityMove;commit=decision.capacityCommit;
   }else if(decision.capacityCommit&&['g.buy','g.reward'].includes(decision.action?.t)){commit=null;}
  }
 };
 return api;
}
