import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

const coreNames=['灰毫','斯卡蒂','瑕光'];
const ids=['raidShip','steadShip','kazimierzShip','deputShip'],goal=[2,3,3,3];
// A concrete currently owned fallback. Hypothetical missing identities are
// never counted as survival. One representative per name is enough here.
function witnessFor(o,c,required){
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const rank=p=>(coreNames.includes(c.chess[p.id].canonicalFullName)?30:0)+(c.chess[p.id].isGolden?10:0)+(o.own.board.some(x=>x.uid===p.uid)?2:0);
 const unique=[...new Map([...all].sort((a,b)=>rank(b)-rank(a)||a.uid-b.uid).map(p=>[c.chess[p.id].baseId,null])).keys()].map(id=>all.filter(p=>c.chess[p.id].baseId===id).sort((a,b)=>rank(b)-rank(a)||a.uid-b.uid)[0]);
 let states=new Map([['0,0,0,0',{uids:[],value:0}]]);
 for(const p of unique){const b=pieceBonds(p,c),next=new Map(states);for(const [key,state]of states){if(state.uids.length>=8)continue;const v=key.split(',').map((x,i)=>Math.min(required[i],Number(x)+Number(b.includes(ids[i])))).join(',');const q={uids:[...state.uids,p.uid],value:state.value+rank(p)};const old=next.get(v);if(!old||q.uids.length<old.uids.length||q.uids.length===old.uids.length&&q.value>old.value)next.set(v,q);}states=next;}
 return states.get(required.join(','))?.uids||[];
}
export function constructionWitness(o,c){return witnessFor(o,c,goal);}

// After the raid starter is owned, two Raid and three Steadfast form a real
// transition even when a third Kazimierz/Support identity has not appeared.
// This is identity feasibility, not a claim that the roster wins this wave.
export function coverTransitionWitness(o,c){
 const hasBlem=assets(o).some(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='瑕光');
 return hasBlem?witnessFor(o,c,[2,3,0,0]):[];
}
export function canBuild2333(o,c){
 const all=assets(o).filter(p=>p.kind==='chess'),unique=[...new Map(all.map(p=>[c.chess[p.id]?.baseId,p])).values()];
 let states=new Map([['0,0,0,0',0]]);
 for(const p of unique){const b=pieceBonds(p,c),next=new Map(states);for(const [key,n]of states){if(n>=8)continue;const v=key.split(',').map((x,i)=>Math.min(goal[i],Number(x)+Number(b.includes(ids[i])))).join(',');if(!next.has(v)||next.get(v)>n+1)next.set(v,n+1);}states=next;}
 return states.has(goal.join(','));
}

// A completed construction is a milestone, not an obligation to keep every
// old helper forever. The route owns this progress; the operator only carries it.
export function observeConstruction(o,c,options,memory={}){
 if(options.route!=='kazimierz'||options.tempoK<=0||options.tempoK>=.5||options.kazMode==='indom')return null;
 const before=memory.construction||{},complete=canBuild2333(o,c),coverMature=coverTransitionWitness(o,c).length>0;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const terminal=all.some(p=>c.chess[p.id].canonicalFullName==='玛恩纳');
 const released=before.released||complete||coverMature||terminal||o.own.shop.level>=4;
 const state={...before,completeNow:complete,coverMatureNow:coverMature,released,achievedRound:before.achievedRound??(complete||coverMature?o.public.round:null),
   releasedRound:before.releasedRound??(released?o.public.round:null),releaseReason:before.releaseReason||(complete?'2333-held':coverMature?'two-raid-three-stead-held':terminal?'terminal-owned':o.own.shop.level>=4?'committed-higher-tier':null)};
 memory.construction=state;
 return state;
}

export function applyConstructionPlan(o,c,ctx,memory={}){
 const {demand:d,best,options}=ctx;
 if(options.route!=='kazimierz'||options.tempoK<=0||options.tempoK>=.5||options.kazMode==='indom')return;
 // The cover transition starts after the opening target is acquired.
 if(ctx.profile.stage==='gravel-indom')return;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),groups=normalGroups(o,c),name=p=>c.chess[p.id].canonicalFullName;
 const core=all.filter(p=>coreNames.includes(name(p))),owned=new Set(all.map(name)),selected=new Set(best.selectedUids);
 const offers=o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]);
 const offerIds=new Set(offers.map(s=>c.chess[s.id].baseId));
 const missing=coreNames.filter(n=>!owned.has(n)),complete=canBuild2333(o,c);
 const progress=observeConstruction(o,c,options,memory);
 const completeWitness=constructionWitness(o,c),transitionWitness=coverTransitionWitness(o,c);
 // Preserve a feasible witness and fill its remaining positions with currently
 // selected bodies; do not equate a future empty slot with present strength.
 const witness=[...(completeWitness.length?completeWitness:transitionWitness)];
 if(witness.length&&!completeWitness.length)for(const uid of best.selectedUids){if(witness.length>=8)break;if(!witness.includes(uid)&&all.some(p=>p.uid===uid))witness.push(uid);}
 const sixReady=best.counts.kazimierzShip?.active&&best.counts.kazimierzShip?.count>=6;
 progress.fallbackUids=sixReady?[]:witness.length?witness:(progress.fallbackUids||[]).filter(uid=>all.some(p=>p.uid===uid));
 progress.fallbackReleasedForSix=!!sixReady;
 d.constructionProgress=progress;
 const rush=!!options.rushThree&&o.own.shop.level<3;
 const offeredRepairs=d.cards.map(x=>({...x})),originalBridgeIds=[...d.search.bridgeIds];
 d.explanation.construction={kind:'2333-slots',missing,complete,rush,progress,ultimate:'six-kaz',futureCountsAreNotCombat:true};
 if(!progress.released){
  const outsiders=all.filter(p=>!coreNames.includes(name(p)));
  const records=[...new Map(outsiders.map(p=>[c.chess[p.id].baseId,c.chess[p.id]])).values()];
  const rank=r=>{
   const ps=all.filter(p=>c.chess[p.id].baseId===r.baseId),normal=groups.get(r.baseId)||[];
   return (ps.some(p=>c.chess[p.id].isGolden)?100:normal.length>=2?65:normal.length===1&&offerIds.has(r.baseId)?30:0)
    +Math.max(0,...best.roles.filter(x=>ps.some(p=>p.uid===x.uid)).map(x=>(x.tank||0)+(x.regen||0)+(x.ground||0)*.2));
  };
  const keepBases=new Set(),keepers={};
  // Reserve the actual remaining bond slots beside the overlapping units
  // already owned. Missing future cards never count as current protection.
  const coreCount=b=>new Set(core.filter(p=>pieceBonds(p,c).includes(b)).map(name)).size;
  const limits={steadShip:Math.max(0,3-coreCount('steadShip')),kazimierzShip:Math.max(0,3-coreCount('kazimierzShip')),
   raidShip:Math.max(0,(owned.has('瑕光')?2:1)-coreCount('raidShip')),deputShip:3};
  for(const [bond,n]of Object.entries(limits)){
   const choices=records.filter(r=>r.bonds.includes(bond)).sort((a,b)=>rank(b)-rank(a)||a.baseId.localeCompare(b.baseId)).slice(0,n);
   keepers[bond]=choices.map(r=>r.canonicalFullName);choices.forEach(r=>keepBases.add(r.baseId));
  }
  const outsiderCount=b=>new Set(outsiders.filter(p=>pieceBonds(p,c).includes(b)).map(name)).size;
  // Future access and current construction are separate search purposes.
  // Declaring only unseen tier-three keys stranded early cash whenever the
  // access upgrade was unaffordable. These are still reserved final/bridge
  // slots, not a permission to keep buying every apparent combat upgrade.
  const currentTargets=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId)&&o.stockEstimate?.remainingById?.[r.baseId]!==0).filter(r=>{
   const ps=all.filter(p=>c.chess[p.id].baseId===r.baseId);
   if(coreNames.includes(r.canonicalFullName))return !ps.length;
   if(ps.length)return !rush&&keepBases.has(r.baseId)&&!ps.some(p=>c.chess[p.id].isGolden);
   return Object.entries(limits).some(([b,n])=>r.bonds.includes(b)&&outsiderCount(b)<n);
  });
  if(!rush&&o.own.shop.level<=2){
   d.search.fallbackTargetIds=[...new Set([...d.search.fallbackTargetIds,...currentTargets.map(r=>r.baseId)])];
   d.search.constructionTargetIds=currentTargets.map(r=>r.baseId);
   d.search.minUsefulPurchasePrice=Math.min(d.search.minUsefulPurchasePrice||3,...currentTargets.map(r=>r.tier===1?2:3));
  }
  const blocked=[];
  d.cards=d.cards.filter(req=>{
   const r=c.chess[req.id],ps=all.filter(p=>c.chess[p.id].baseId===r.baseId),normal=groups.get(r.baseId)||[];
   if(coreNames.includes(r.canonicalFullName))return !ps.length||r.canonicalFullName==='瑕光'&&req.purpose==='key';
   // A currently requested terminal/counter is never vetoed by an old slot cap.
   if(req.purpose==='key'&&r.tier>=5)return true;
   if(req.purpose==='counter'&&req.urgency==='now')return true;
   if(o.public.round===1&&all.length<2&&req.purpose==='opening-asset')return true;
   let allow=false;
   if(ps.length)allow=!rush&&keepBases.has(r.baseId)&&!ps.some(p=>c.chess[p.id].isGolden)&&normal.length<2;
   else allow=Object.entries(limits).some(([b,n])=>r.bonds.includes(b)&&outsiderCount(b)<n);
   if(rush&&ps.length)allow=false;
   if(!allow){blocked.push({name:r.canonicalFullName,purpose:req.purpose,reason:ps.length?'不再投资将被核心替换的位置':'过渡购买名额已足够'});return false;}
   // Preserve the route's acquisition purpose/urgency; only lower optional
   // side purchases, never turn a real key into an anonymous placeholder.
   if(req.purpose!=='key'){req.purpose='side-member';req.acquire=ps.length?'pair':'use';req.priority=ps.length?42:54;}
   return true;
  });
  // Do not let the generic seek-key guard suppress the one chosen keeper's pair.
  if(!rush)for(const req of d.cards)if(req.acquire==='pair'&&keepBases.has(req.id))req.acquire='use';
  const permanent=all.filter(p=>keepBases.has(c.chess[p.id].baseId)||coreNames.includes(name(p)));
  const keepUids=new Set([...(d.economy.protectedStructureUids||[]),...permanent.map(p=>p.uid),...(memory.bridge?.heldUids||[])]);
  d.economy.protectedStructureUids=[...keepUids];
  d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!keepUids.has(uid));
  d.economy.disposableUids=all.filter(p=>!keepUids.has(p.uid)&&!selected.has(p.uid)&&!p.items?.length).map(p=>p.uid);
  d.search.bridgeIds=d.search.bridgeIds.filter(id=>keepBases.has(id)||core.some(p=>c.chess[p.id].baseId===id));
  d.search.investmentBlockedIds=[...new Set(outsiders.filter(p=>!keepBases.has(c.chess[p.id].baseId)).map(p=>c.chess[p.id].baseId))];
  d.explanation.construction={...d.explanation.construction,keepers,limits,blocked,currentSearch:currentTargets.map(r=>r.canonicalFullName)};
  // Judge readiness using the slots we intend to keep, not every temporary
  // field member. Once those slots work, spending on their replacements only
  // delays access to the three missing overlap cards.
  if(o.own.shop.level===2&&missing.some(n=>n==='瑕光'||n==='斯卡蒂')){
   const ps=all.filter(p=>keepBases.has(c.chess[p.id].baseId)),bases=[...new Set(ps.map(p=>c.chess[p.id].baseId))];
   const elites=bases.filter(id=>ps.some(p=>c.chess[p.id].baseId===id&&c.chess[p.id].isGolden)).length;
   const effectivePairs=bases.filter(id=>(groups.get(id)||[]).length>=2).length;
   const slotsReady=(keepers.steadShip?.length||0)>=1&&(keepers.deputShip?.length||0)>=3&&(keepers.kazimierzShip?.length||0)>=1;
   const noCritical=best.unmetNeeds.every(x=>!['opening-holder','recovery','anti-air'].includes(x.id));
   const ready=o.public.round>=5&&slotsReady&&noCritical&&(options.previousOwnLeaks??Infinity)<=2&&elites>=2;
   d.explanation.construction.access={slotsReady,effectivePairs,keeperEliteFraction:elites/Math.max(1,bases.length),noCritical,ready};
   if(ready){d.search.allowUpgrade=true;d.search.allowPaidRefresh=false;d.search.priorityAccess={reason:'保留位已有可用抗伤与医疗，继续补替换牌收益低：先兑现当前有用碰，再进三本找重叠核心',allowVisibleTriple:true};}
  }
  // Blemishine is the current starter. Grey Throat and Skadi are useful soft
  // overlap picks, not mandatory search targets that can pin the shop at 3.
  if(!owned.has('瑕光')){
   const keys=Object.values(c.chess).filter(r=>!r.isGolden&&r.canonicalFullName==='瑕光'&&o.stockEstimate?.remainingById?.[r.baseId]!==0);
   d.search.targetIds=keys.map(r=>r.baseId);d.search.rewardTargetIds=[...d.search.targetIds];
   d.search.tier=Math.max(o.own.shop.level,...keys.map(r=>r.tier));d.search.maxLevel=Math.max(o.own.shop.level,3);d.search.phase='seek-key';
  }
 }
 // Reservation is an investment preference, not a veto on repairing a field
 // that has already failed. Keep the route goal, but permit one fieldable,
 // material improvement rather than repeatedly buying a new temporary roster.
 const repairUsed=(memory.retainedAcquisitions||[]).some(x=>x.round===o.public.round&&x.purpose==='field-upgrade');
 if(!rush&&!progress.released&&!repairUsed&&o.public.round>=5&&(options.previousOwnLeaks??0)>=3){
  const repairs=offeredRepairs.filter(req=>!d.cards.some(x=>x.id===req.id)&&['side-member','transition','counter'].includes(req.purpose)).flatMap(req=>{
   const r=c.chess[req.id];if(r.tier>3||all.some(p=>c.chess[p.id].baseId===r.baseId&&c.chess[p.id].isGolden))return[];
   const p=ctx.project(r),fieldable=p.after.selectedUids.includes(-921000-r.tier)||all.some(q=>c.chess[q.id].baseId===r.baseId&&p.after.selectedUids.includes(q.uid));
   return fieldable&&p.current>=Math.max(.8,best.currentScore*.04)?[{req,gain:p.current}]:[];
  }).sort((a,b)=>b.gain-a.gain);
  if(repairs[0]){const {req,gain}=repairs[0];d.cards.push({...req,purpose:'field-upgrade',acquire:'use',priority:100,urgency:'normal'});d.explanation.construction.repairOverride={id:req.id,gain,previousLeaks:options.previousOwnLeaks,limit:1};}
  const visibleMature=originalBridgeIds.filter(id=>!d.search.investmentBlockedIds?.includes(id)&&(groups.get(id)||[]).length>=2&&all.some(p=>c.chess[p.id].baseId===id&&selected.has(p.uid)));
  d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...visibleMature])];
 }
 // Completing 2333 allows development, but does not make its reserve helpers
 // anonymous money. Keep one actual fallback until a six-home roster is ready.
 if(progress.fallbackUids.length){
  const keep=new Set([...(d.economy.protectedStructureUids||[]),...progress.fallbackUids]);
  d.economy.protectedStructureUids=[...keep];
  for(const field of ['disposableUids','upgradeSaleUids','releaseToTeamUids'])d.economy[field]=(d.economy[field]||[]).filter(uid=>!keep.has(uid));
 }
 // A retired overlap or optional foreign terminal is not automatically bought
 // back merely because its name appears in a static list. Explicit search keys
 // and new home identities still retain their strategic acquisition permission.
 if(progress.released){
  const target=new Set(d.search.targetIds);
  d.cards=d.cards.filter(req=>{
   const r=c.chess[req.id];if(req.purpose!=='key'||target.has(req.id)||owned.has(r.canonicalFullName)||r.canonicalFullName==='瑕光')return true;
   if(!coreNames.includes(r.canonicalFullName)&&r.bonds.includes('kazimierzShip'))return true;
   const projected=ctx.project(r),fieldable=projected.after.selectedUids.includes(-921000-r.tier);
   return fieldable&&projected.current>.3;
  });
  // Protect a currently feasible structure, not the names of its old fillers.
  // A new overlap core can replace a deployed outsider immediately; bank pairs
  // outside this witness may fund a complete, explicitly priced access plan.
  if((complete||progress.coverMatureNow)&&!sixReady){
   const keep=new Set(witness),reserved=new Set(memory.bridge?.heldUids||[]);
   const transfer=new Set(d.economy.protectedStructureUids||[]);
   for(const p of all){const r=c.chess[p.id];
    if(coreNames.includes(name(p))||r.bonds.includes('kazimierzShip')||d.search.targetIds.includes(r.baseId)||reserved.has(p.uid)||p.items?.some(it=>c.items[it.id]?.canGiveBond||c.items[it.id]?.giveBondId)&&transfer.has(p.uid))keep.add(p.uid);
   }
   const recent=new Set((memory.retainedAcquisitions||[]).filter(x=>x.round===o.public.round).map(x=>x.uid));
   const released=all.filter(p=>!keep.has(p.uid)&&!recent.has(p.uid)&&!p.items?.length);
   d.economy.protectedStructureUids=[...new Set([...keep,...recent])];
   d.economy.upgradeSaleUids=[...new Set([...d.economy.upgradeSaleUids,...released.map(p=>p.uid)])];
   d.economy.releasePairUids=[...new Set([...(d.economy.releasePairUids||[]),...released.map(p=>p.uid)])];
   d.economy.disposableUids=[...new Set([...d.economy.disposableUids,...released.filter(p=>!selected.has(p.uid)).map(p=>p.uid)])].filter(uid=>!keep.has(uid)&&!recent.has(uid));
   d.explanation.construction.replacedSlots={witness:[...keep],upgradeOnly:released.map(p=>({uid:p.uid,name:name(p)})),reason:complete?'仍有完整2333可上场，完成升本才兑现替换位置；不自动出售':'仍有2突袭3坚守过渡可上场，完成升本才兑现替换位置；不自动出售'};
  }
 }
 if(rush){
  const protectedIds=new Set(d.economy.protectedStructureUids||[]);
  const critical=best.unmetNeeds.filter(n=>['opening-holder','recovery','anti-air','effective-hit-count'].includes(n.id)).map(n=>n.id);
  const idle=all.filter(p=>!coreNames.includes(name(p))&&!p.items?.length&&(groups.get(c.chess[p.id].baseId)||[]).length<2&&!protectedIds.has(p.uid));
  // Selling a deployed placeholder is an explicit low-K risk check, never an
  // imaginary guarantee of surviving this round. Use public roster estimates.
  const safeSales=[];
  if(all.length>=2)for(const p of idle){
   const q=structuredClone(o);for(const z of ['board','hand','temp'])q.own[z]=q.own[z].map(x=>x?.uid===p.uid?null:x).filter((x)=>z!=='board'||x);
   const after=ctx.evaluate(q),extra=after.unmetNeeds.some(n=>['opening-holder','recovery','anti-air','effective-hit-count'].includes(n.id)&&!critical.includes(n.id));
   if(!extra&&after.currentScore>=best.currentScore*.7)safeSales.push(p.uid);
  }
  d.search.allowUpgrade=o.public.round>=2;d.search.allowPaidRefresh=false;
  d.search.accessFirst=false;d.search.priorityAccess=null;d.search.suppressTriples=true;
  d.search.earlyThree={round:o.public.round,level:o.own.shop.level,safeSaleUids:safeSales,allowSale:(options.previousOwnLeaks??0)<=2,safety:'public roster proxy; verify actual losses'};
  d.economy.allowDeferredReturn=true;d.economy.openingCoin=true;
  d.economy.disposableUids=[...new Set([...d.economy.disposableUids,...safeSales])];
  d.explanation.construction.earlyThree=d.search.earlyThree;
 }
}
