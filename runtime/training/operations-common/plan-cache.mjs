// Shared cache lifecycle; version-specific inference and materialization stay injected.
export function createStrategyCacheFactory({createRetirementLedger,canReuseAfterRefresh,rebaseEmptyShopFrame,assets,itemFinance,chessFinance,inferStrategy,materializeContract}){
const pieces=(o,c)=>assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
const signature=(o,c)=>JSON.stringify({round:o.public.round,level:o.own.shop.level,phase:o.public.phase,
 // Capacity-only sale consent is conditional on the exact full hand. A move
 // without a roster change can also change which copies may release a slot.
 fullHand:Number(process.env.SP_REV560)>=16&&o.own.hand.every(Boolean)?o.own.hand.map(u=>u.uid):null,
 units:pieces(o,c).map(p=>[p.uid,p.id,(p.items||[]).map(i=>[i.uid,i.id]).sort()]).sort((a,b)=>a[0]-b[0]),
 loose:assets(o).filter(p=>p.kind==='item').map(p=>[p.uid,p.id]).sort((a,b)=>a[0]-b[0]),
 shop:o.own.shop.slots.map(s=>s?[s.id,s.kind,!!s.sold]:null),choice:o.own.personalChoice?.id,reward:o.own.shop.rewardOffer});

function createStrategyCache(c,options,{infer=inferStrategy}={}){
 const retirement=createRetirementLedger();
 let plan=null,expected=null,reason='initial',uidMap=new Map(),bought=new Set(),lastFrame=null;
 const totals={refreshSkips:0,inferences:0,cacheHits:0,strategyMs:0,routeEvaluations:0,rosterEvaluations:0,modelEvaluations:0,modelCacheHits:0,modelMs:0,invalidations:{}};
 function invalidate(why){plan=null;reason=why;totals.invalidations[why]=(totals.invalidations[why]||0)+1;}
 function get(o,memory={}){
  if(plan&&plan.round!==o.public.round)invalidate('new-round');
  if(plan&&expected!==signature(o,c))invalidate('unpredicted-visible-structure');
  let inferred=false;
  if(!plan){
   const value=infer(o,c,options,{...memory,retiredPurchaseIds:retirement.purchaseExclusions});
   function accept(result){
    plan=result;uidMap=new Map();bought=new Set();expected=signature(o,c);inferred=true;
    totals.inferences++;totals.strategyMs+=plan.stats.elapsedMs;
    for(const k of ['routeEvaluations','rosterEvaluations','modelEvaluations','modelCacheHits','modelMs'])totals[k]+=plan.stats[k]||0;
    return render();
   }
   return value&&typeof value.then==='function'?value.then(accept):accept(value);
  }
  totals.cacheHits++;
  return render();
  function render(){
   const frame=plan.frames.filter(f=>f.afterSlots.every(s=>bought.has(s))).at(-1)||plan.frames[0];
   // Virtual identities are only plan references, never sent to the engine.
   const remapped=JSON.parse(JSON.stringify(frame,(_k,v)=>uidMap.has(v)?uidMap.get(v):v));
   retirement.apply(o,c,remapped);
   lastFrame=remapped;
   const d=materializeContract(o,c,remapped,plan,memory,{uidMap,bought,options});
   d.inference={planId:plan.id,inferred,reason:inferred?reason:'expected-action-cache-hit',frame:plan.frames.indexOf(frame),stats:inferred?plan.stats:null,totals:structuredClone(totals)};
   return d;
  }
 }
 function observe(before,after,decision){
  const a=decision.action;if(!a||!plan)return;
  if(process.env.STRONGHOLD_OPS558==='1'&&(a.t==='g.sell'||a.t==='g.buy'&&before.own.shop.slots[a.slot]?.kind==='chess')){
   invalidate('inventory-changed');return;
  }
  if(retirement.observeSale(before,after,a,c)){invalidate('sold-retired-instance');return;}
  // Buying an item may use the final free slot. An old cash quote is not
  // necessarily usable (it may be the very same name as the incoming card).
  // Request fresh conditional consent, never issue a sale just for filling up.
  if(Number(process.env.SP_REV560)>=16){
   const wasFull=before.own.hand.every(Boolean),full=after.own.hand.every(Boolean);
   if(wasFull!==full||full&&after.own.hand.some((p,i)=>p.uid!==before.own.hand[i]?.uid)){
    invalidate('full-hand-consent-changed');return;
   }
  }else if(after.own.hand.length&&!after.own.hand.some(x=>!x)&&before.own.hand.some(x=>!x)&&!lastFrame?.sales?.some(s=>after.own.hand.some(p=>p?.uid===s.uid)&&!lastFrame.protectedUids.includes(s.uid))){invalidate('full-bench-needs-release-consent');return;}
  if(a.t==='g.refresh'&&canReuseAfterRefresh(before,after,c,lastFrame)){
   const frame=rebaseEmptyShopFrame(lastFrame);
   plan={...plan,id:plan.id+':empty-refresh',frames:[frame],steps:[]};
   uidMap=new Map();bought=new Set();lastFrame=frame;expected=signature(after,c);totals.refreshSkips++;return;
  }
  if(['g.refresh','g.reward','g.choice','g.levelUp','g.art'].includes(a.t)){invalidate(a.t.slice(2));return;}
  // A phone/pager can reveal a choice without changing any owned UID yet.
  // This is new information even if the triggering action was ordinary equip.
  if(JSON.stringify(before.own.shop.rewardOffer)!==JSON.stringify(after.own.shop.rewardOffer)||
     JSON.stringify(before.own.personalChoice)!==JSON.stringify(after.own.personalChoice)){
   invalidate('new-revealed-choice');return;
  }
  const old=pieces(before,c),live=pieces(after,c),oldIds=new Set(old.map(p=>p.uid)),newIds=new Set(live.map(p=>p.uid));
  const added=live.filter(p=>!oldIds.has(p.uid)),removed=old.filter(p=>!newIds.has(p.uid));
  const changed=live.some(p=>old.some(q=>q.uid===p.uid&&q.id!==p.id));
  if(a.t==='g.buy'){
   const s=before.own.shop.slots[a.slot],r=c.chess[s?.id];
   if(r){
    if(removed.length||changed||added.length!==1||added[0].id!==s.id){invalidate('merge-or-unexpected-gain');return;}
    const step=plan.steps.find(x=>x.slot===a.slot&&x.chessId===s.id);
    if(step){uidMap.set(step.virtualUid,added[0].uid);bought.add(a.slot);}
    else if(!lastFrame?.cardValues?.[r.baseId]){invalidate('unscored-acquisition');return;}
    // Native callbacks may grant extra items or people. Reuse only plain
    // predicted acquisitions; on-gain cash/refresh counters remain economic.
    const f=chessFinance(s.id,c);
    if(f?.randomOnGain||f?.gainItems?.length){invalidate('native-acquisition-side-effect');return;}
   }else{
    // A converter or its material must be assigned from actual owned UIDs.
    // Reusing pre-purchase recipient hints can separate the material and orb.
    const gear=c.items?.[s?.id];
    if(gear?.canGiveBond||gear?.giveBondId){invalidate('acquired-conversion-equipment');return;}
    if(added.length||removed.length||changed){invalidate('item-purchase-transformed-roster');return;}
    const oldItems=assets(before).filter(p=>p.kind==='item'),newItems=assets(after).filter(p=>p.kind==='item'),oldItemIds=new Set(oldItems.map(p=>p.uid));
    const gained=newItems.filter(p=>!oldItemIds.has(p.uid));
    if(gained.length!==1||gained[0].id!==s?.id||oldItems.some(p=>!newItems.some(q=>q.uid===p.uid))){invalidate('item-merge-or-native-gain');return;}
   }
  }else if(a.t==='g.sell'){
   const p=old.find(x=>x.uid===a.uid);
   if(added.length||removed.length!==1||removed[0].uid!==a.uid||changed||p?.items?.length){invalidate('sale-returned-items-or-unexpected-gain');return;}
  }else if(a.t==='g.equip'){
   const it=assets(before).find(p=>p.uid===a.itemUid),rec=c.items[it?.id];
   if(added.length||removed.length||changed||rec?.canGiveBond||rec?.giveBondId){invalidate('random-or-membership-equipment');return;}
   if(rec&&!itemFinance(rec.id,c)&&rec.itemType!=='EQUIP'){invalidate('combat-consumable');return;}
  }else if(added.length||removed.length||changed){invalidate('unexpected-inventory-event');return;}
  expected=signature(after,c);
 }
 return{get,observe,invalidate,get totals(){return structuredClone(totals);},get frame(){return lastFrame;}};
}



return createStrategyCache;
}
