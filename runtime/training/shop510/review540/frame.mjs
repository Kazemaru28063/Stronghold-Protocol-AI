// Optional experiment hook. A projected purchase receives the same page decision as the real frame.
let reviewer=null;
export function setShopReviewer(fn){reviewer=fn;}
export function reviewShopFrame(o,c,options,memory,frame,projected){
 if(reviewer&&options.inventoryBaseline)reviewer(o,c,options,memory,frame,projected);
}
export function menu(o,f){
 return o.own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold||!['chess','item'].includes(s.kind))return [];
  const entries=s.kind==='chess'?f.purchases.filter(v=>v.slot===slot):
   f.items.filter(v=>v.id===s.id&&(v.slot==null||v.slot===slot));
  return [{slot,id:s.id,kind:s.kind,price:s.price,buy:!!entries.length,
   purpose:entries[0]?.purpose??null,priority:entries[0]?.priority??0,
   deferred:entries.some(x=>x.deferMerge),core:entries.some(x=>x.currentCore||x.purpose==='key'),
   ambiguous:s.kind==='item'&&entries.some(v=>v.slot==null)&&o.own.shop.slots.filter(v=>v&&!v.sold&&v.id===s.id).length>1}];
 });
}
// One edit per page in the pilot. Compare the complete baseline shopping bill before admitting an addition.
export function auditSuggestions(frame,suggestions){
 const accepted=[],decisions=[];
 const bill=frame.menu.reduce((n,v)=>n+(v.buy?v.price:0),0);
 for(const p of suggestions??[]){
  const v=frame.menu.find(x=>x.slot===p.slot&&x.id===p.id&&x.kind===p.kind);
  let reason='eligible';
  if(!v||v.ambiguous||v.deferred||p.buy!==!v.buy)reason='invalid-or-stale';
  else if(!Number.isFinite(p.delta)||!Number.isFinite(p.survival)||p.survival<-.05)reason='survival-or-invalid';
  else if(p.delta<=(p.buy?10:15))reason='below-margin';
  else if(p.buy&&bill+v.price>frame.cash)reason='displaces-named-purchase';
  else if(p.buy&&frame.target>frame.currentLevel&&Number.isFinite(frame.upgrade)&&frame.cash-bill>=frame.upgrade&&frame.cash-bill-v.price<frame.upgrade)reason='displaces-affordable-upgrade';
  if(reason==='eligible')accepted.push(p);
  decisions.push({...p,reason});
 }
 return {proposal:accepted.sort((a,b)=>b.delta-a.delta)[0]??null,decisions};
}
export function amend(o,c,f,m,change){
 const row=m.find(v=>v.slot===change?.slot&&v.id===change.id&&v.kind===change.kind);
 if(!row||row.ambiguous||row.deferred||typeof change.buy!=='boolean'||row.buy===change.buy)return false;
 if(change.buy){
  if(row.price>o.own.funds)return false;
  if(row.kind==='chess'){
   const id=c.chess[row.id].baseId;
   f.purchases.push({slot:row.slot,id,chessId:row.id,price:row.price,purpose:'transition',acquire:'use',value:1,urgency:6,urgencyLabel:'normal',priority:35,suggestedOrder:f.purchases.length});
  }else f.items.push({id:row.id,slot:row.slot,purpose:'opening-asset',retain:true,purchaseForLater:true,priority:60,funding:'commitment'});
 }else if(row.kind==='chess')f.purchases=f.purchases.filter(v=>v.slot!==row.slot);
 else f.items=f.items.filter(v=>v.id!==row.id||(v.slot!=null&&v.slot!==row.slot));
 return true;
}
