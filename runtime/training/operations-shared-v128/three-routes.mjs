import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
// Route permissions only. Prices, sale order, merge/freeze and liquidity remain
// owned by the unchanged one-way economic executor.
export function refineThreeRoutes(o,c,d,best,p,opt,memory,project){
 const route=opt.route,k=opt.tempoK,round=o.public.round,level=o.own.shop.level;
 if(!['sargon','yan','siracusa'].includes(route))return;
 const all=assets(o).filter(x=>x.kind==='chess'),has=n=>all.some(x=>c.chess[x.id]?.canonicalFullName===n);
 const copies=n=>all.filter(x=>c.chess[x.id]?.canonicalFullName===n).reduce((s,x)=>s+(c.chess[x.id].isGolden?3:1),0);
 const selected=new Set(best.selectedUids),names=b=>new Set(all.filter(x=>pieceBonds(x,c).includes(b)).map(x=>c.chess[x.id].canonicalFullName));
 const offerList=[...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots||[])].filter(s=>s&&!s.sold&&s.kind==='chess');
 const remove=id=>{d.cards=d.cards.filter(x=>x.id!==id);};
 const put=(r,priority,purpose='key',urgency='normal')=>{remove(r.baseId);d.cards.push({id:r.baseId,priority,purpose,acquire:copies(r.canonicalFullName)?'repeat':'use',urgency,allowDeferredMerge:urgency!=='now'});};
 const block=new Set(p.blockedNames);
 for(const s of offerList){const r=c.chess[s.id],n=r.canonicalFullName,home=r.bonds.includes(p.homeId),owned=copies(n);
  if(block.has(n)){remove(r.baseId);continue;}
  if(route==='sargon'){
   if(n==='缇缇')put(r,140);
   if(['莎草','至简'].includes(n)&&['starters','mid-cover-three'].includes(p.stage)&&owned<6)put(r,(k<=.3)===(n==='莎草')?130:125);
   if(k<=.3&&level<=3&&round<=10){
    const fielded=all.some(x=>selected.has(x.uid)&&c.chess[x.id].baseId===r.baseId);
    const gold=all.some(x=>c.chess[x.id].baseId===r.baseId&&c.chess[x.id].isGolden);
    const stead=r.bonds.includes('steadShip'),assist=r.bonds.includes('deputShip');
    if(!owned&&(stead&&names('steadShip').size<3||assist&&names('steadShip').size>=3&&names('deputShip').size<2))put(r,stead?102:70,'side-member');
    else if(fielded&&!gold&&(stead||home))put(r,85,'field-upgrade');
   }
   if(n==='莱恩哈特'&&owned<3&&(level>=4||has('缇缇')))put(r,has('缇缇')?105:opt.leoBeforeTiti==='invest'?95:68,'side-layer',has('缇缇')||opt.leoBeforeTiti==='invest'?'normal':'after-search');
   if(n==='魔王'&&!has('缇缇')||n==='华法琳'&&!has('莱恩哈特')&&!has('魔王'))remove(r.baseId);
   if(k<=.3&&['妮芙','引星棘刺','塞雷娅'].includes(n)&&!home)remove(r.baseId);
   if(k<=.3&&!has('缇缇')&&r.tier<=2&&r.bonds.includes('preciShip')&&!home)remove(r.baseId);
   if(n==='佩佩'){
    const items=assets(o).flatMap(x=>x.kind==='item'?[x]:x.items||[]).map(x=>c.items[x.id]?.name||'');
    const missingKit=!items.some(n=>/黄沙罗盘/.test(n))||!items.some(n=>/萨尔贡浓茶/.test(n));
    put(r,!has('佩佩')?138:missingKit?125:100);
   }
   if(n==='异客')put(r,!has('异客')?135:95);
   if(n==='真言')put(r,120);
  }
  if(route==='yan'){
   // Home acquisition has productive value even before its extra copy fits
   // on the board. Preserve pairs and useful duplicates rather than asking
   // every purchase to improve this instant's eight-person lineup.
   const gold=all.some(x=>c.chess[x.id].baseId===r.baseId&&c.chess[x.id].isGolden);
   const productiveRepeat=['夕','小满','琳琅诗怀雅','溯光星源','余'].includes(n);
   if(home){
    if(!owned)put(r,112,'home-member');
    else if(!productiveRepeat||n==='琳琅诗怀雅'&&round>=12)remove(r.baseId);
    else if(owned<6)put(r,78,'home-member');
    // Surplus copies remain pair investments at any quantity, including
    // two golden copies; six raw copies must not bypass demand removal.
   }
   if(['望','赤刃明霄陈'].includes(n)){
    if(!owned)put(r,145);else if(owned===1&&o.own.funds>=s.price+4)put(r,85);else remove(r.baseId);
   }
   // Before the first active Yan economy, a repeat Xiaoman has no current
   // layer channel. Keep its merge option, but do not buy it before access
   // to the Swire shop; a first identity is still bought normally.
   if(n==='小满'&&owned&&level<3&&names(p.homeId).size<3){
    const request=d.cards.find(x=>x.id===r.baseId);if(request){request.urgency='after-search';request.priority=Math.min(request.priority,45);}
   }
   if(n==='录武官'&&!owned)put(r,k<=.3?130:105);
   if(n==='夕')put(r,135);
   if(['琳琅诗怀雅','小满'].includes(n)&&level===3&&owned<6)put(r,n==='琳琅诗怀雅'?125:100);
   if(n==='溯光星源'&&round<=12)put(r,140);
   if(n==='伊内丝'||n==='寒檀'&&(!has('诗怀雅')||round>=11||names(p.homeId).size<6)){
    const evidence=n==='伊内丝'&&level>=4?project(r):null;
    const due=evidence&&(evidence.fieldCounterGain>=1||evidence.counter>=1);
    if(due&&!owned){put(r,125,'counter','normal');d.cards.find(x=>x.id===r.baseId).counter={reserve:true,value:evidence.counter,fieldGain:evidence.fieldCounterGain};}
    else if(!due)remove(r.baseId);
   }
   if(n==='塞雷娅'&&!has('夕')&&!has('寒檀'))remove(r.baseId);
   if(opt.yanHomeBuying==='selective'&&k>=.6&&home&&!p.buyKeys.includes(n)&&!owned&&round<8&&names(p.homeId).size<5&&o.own.funds<s.price+4)remove(r.baseId);
  }
  if(route==='siracusa'){
   if(level<=2&&home){
    const cap=n==='拉普兰德'?p.readiness.target:opt.sirEconomyHold==='all'?Infinity:6;
    if(owned<cap)put(r,n==='拉普兰德'?140:120,'home-member');
    else remove(r.baseId);
   }
   if(n==='铃兰')put(r,140);
   const investorMissing=r.bonds.includes('investShip')&&names('investShip').size<3&&!names('investShip').has(n);
   if(investorMissing&&level>=3)put(r,round<=11?112:60,'side-member');
   if(n==='引星棘刺')put(r,has('忍冬')?105:85,'side-layer');
   if(n==='妮芙')put(r,all.length>=10||has('塞雷娅')?100:70,'side-layer');
   if(n==='塞雷娅'&&!has('阿罗玛')&&!has('安洁莉娜')&&!has('妮芙'))remove(r.baseId);
  }
 }
 if(route==='sargon'&&k<=.3&&level<=3){
  const useful=all.filter(x=>selected.has(x.uid)&&(pieceBonds(x,c).includes(p.homeId)||pieceBonds(x,c).includes('steadShip'))&&!c.chess[x.id].isGolden).map(x=>c.chess[x.id].baseId);
  d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...useful])];
  if(p.stage==='mid-cover-three'){
   d.search.allowUpgrade=level<3;d.search.maxLevel=3;
   // Current starters and overlapping front-line elites are midgame power;
   // completion at tier three is allowed, while later spare pairs can bridge.
   d.search.forbiddenMergeShopTiers=[];
   // The midgame hold belongs at tier three. There is no Sargon starter at
   // tier one; at tier two a visible Shacao remains first, but ordinary
   // duplicate shopping must not indefinitely delay the combined 2/3 pool.
   if(level===1&&round>=2){
    d.search.accessFirst=true;
    d.search.priorityAccess={reason:'萨尔贡低K先进入莎草卡池；三本再积累中期坚守与本家对子'};
   }else if(level===2&&round>=4){
    d.search.priorityAccess={reason:'低K三萨三坚守在三本构筑，不在二本反复补无关对子'};
   }
  }
 }
 if(route==='yan'){
  // No generic counter/filler shopping before the dragon. A real emergency
  // can retain one urgently requested body; ordinary improvement is not one.
  d.cards=d.cards.filter(x=>c.chess[x.id]?.bonds.includes(p.homeId)||
   x.urgency==='now'||['伊内丝','寒檀','塞雷娅','缪尔赛思','溯光星源'].includes(c.chess[x.id]?.canonicalFullName));
  if(d.repair&&!d.cards.some(x=>x.purpose==='transition')){delete d.repair;d.search.purchaseReserve=0;d.economy.reserveCash=0;}
  if(level===3&&p.targetTier>=5){
   d.search.allowUpgrade=true;
   d.search.accumulation={tier:3,keyReady:true,productionUnits:p.readiness.swireInstances,productionTarget:0,earlyPairs:1,relaxFrom:5,relaxEvery:1,leaveBy:7};
  }
  if(level===4&&p.targetTier>=5){
   // A visible cheap merge remains available. Sufficient liquid funds can
   // enter the stronger directed pool without waiting for a fixed round.
   d.search.allowUpgrade=true;
  }
  // Buying access without even one follow-up purchase is not a complete
  // "upgrade then targeted roll" plan. Exact frozen merges keep their own
  // native cost; ordinary access retains the destination-card price and its first paid roll.
  if(level>=3&&level<5&&p.targetTier>=5){
   const price=Number(c.config.economy.chessPrice?.[5]?.normal)||3;
   const roll=level===4&&!(o.own.shop.freeRefreshes>0)?o.own.shop.refreshPrice||0:0;
   d.search.purchaseReserve=Math.max(price+roll,d.search.purchaseReserve||0);
   d.search.accessBudget={destination:5,purchase:price,refresh:roll,followThrough:!has('夕')||!has('望'),maxReveals:2,reason:'complete five-tier roll and purchase budget; no future income prepaid'};
  }
  const entered=memory.accessSearchPlan;
  if(entered&&entered.round===round&&entered.destination===level){
   const missing=!has('夕')||!has('望');
   d.search.accessContinuation={active:missing,cardPrice:entered.cardPrice,maxReveals:entered.maxReveals||2,
    reason:missing?'finish paid access before optional copies consume the purchase fund':'goal no longer missing'};
   for(const request of d.cards){
    const r=c.chess[request.id],name=r?.canonicalFullName;
    if(['夕','望'].includes(name)&&!has(name))request.accessGoal=true;
    else if(request.urgency==='now')request.accessOverride='immediate-safety';
    // An absent public stealth counter remains useful off the present roster.
    // Duplicates and unrelated economy cards do not have this reserve gain.
    else if(request.purpose==='counter'&&request.counter?.reserve&&request.counter.value>=5)request.accessOverride='public-counter-reserve';
    else if(r?.bonds.includes(p.homeId)&&!has(name)&&names(p.homeId).size>=5)request.accessOverride='complete-six-home';
    if(['夕','小满','琳琅诗怀雅','溯光星源','余'].includes(name))request.accessProduction=true;
   }
  }
  d.search.maxLevel=5;
  const field=n=>all.some(x=>selected.has(x.uid)&&c.chess[x.id].canonicalFullName===n);
  const production=k>=.6&&opt.yanProduction!==false&&field('夕')&&field('溯光星源')&&best.counts[p.homeId]?.active&&best.counts.arcaneShip?.active;
  d.economy.production={enabled:!!production,maxEffectiveLoss:1.5,maxTransactions:12,
   allowNextIncome:round<=11,reason:'existing deployed Xi and Star convert acquisition and actual spending into planned layers; not a cash profit'};
  d.explanation.production=d.economy.production;
 }
 // Soft readiness is separate from identity-completion. A missing optional
 // low card must not keep an otherwise ready route searching a dead shop.
 if(route==='siracusa'&&level===2){
  const keep=all.filter(x=>['普罗旺斯','德克萨斯'].includes(c.chess[x.id].canonicalFullName));
  // Retaining copies is deliberate pool thinning. Once leaving tier two,
  // non-field surplus is again liquidatable rather than permanently protected.
  if(p.stage==='tier2-lappland'){
   const ids=new Set(keep.map(x=>x.uid));
   d.economy.disposableUids=d.economy.disposableUids.filter(id=>!ids.has(id));
   d.economy.protectedStructureUids=[...(d.economy.protectedStructureUids||[]),...ids];
  }
  d.economy.allowHolding=true;
  // The refresh itself earns family cards: it is useful spending, not the
  // generic leftover-cash refresh which must preserve free charges.
  d.search.refreshPriority='chiave-family-access';
 }
 // Completing six identities is a retained option, not merely current field
 // damage. A temporarily benched Texas/Provence cannot be sold for a roll
 // that immediately returns the strategy to the missing-six stage.
 if(['yan','siracusa'].includes(route)){
  const byName=new Map();
  for(const x of all.filter(x=>pieceBonds(x,c).includes(p.homeId))){
   const n=c.chess[x.id].canonicalFullName,prior=byName.get(n);
   const disposableDuplicate=route==='yan'&&!['夕','小满','溯光星源','望','赤刃明霄陈','余','录武官'].includes(n);
   if(!prior||disposableDuplicate&&c.chess[prior.id].isGolden&&!c.chess[x.id].isGolden||!disposableDuplicate&&selected.has(x.uid)&&!selected.has(prior.uid))byName.set(n,x);
  }
  const harmonyCarrier=all.filter(x=>pieceBonds(x,c).includes('maniShip')).sort((a,b)=>Number(selected.has(b.uid))-Number(selected.has(a.uid))||Number(c.chess[b.id].canonicalFullName==='缪尔赛思')-Number(c.chess[a.id].canonicalFullName==='缪尔赛思'))[0];
  const harmony=harmonyCarrier?1:0;
  const keep=[...byName.values()].sort((a,b)=>Number(selected.has(b.uid))-Number(selected.has(a.uid))||Number(c.chess[b.id].bonds.includes(p.homeId))-Number(c.chess[a.id].bonds.includes(p.homeId))||c.chess[b.id].tier-c.chess[a.id].tier).slice(0,6-harmony);
  const ids=new Set([...keep.map(x=>x.uid),...(harmonyCarrier?[harmonyCarrier.uid]:[])]);
  d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]),...ids])];
  d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!ids.has(uid));
  d.explanation.homeReserve={uids:[...ids],capacity:byName.size+harmony,reason:'retain feasible six-home option; duplicate surplus is not protected here'};
 }
 // Save vouchers on a transit tier, but do not ban the very search that the
 // route selected: tier-four pair building is a real route to tier-five keys.
 // A visible frozen merge and an affordable direct upgrade are handled first
 // by the executor; this permission is not a residual-cash refresh reward.
 const productiveFour=route==='yan'&&level===4&&p.targetTier===5;
 if(productiveFour)d.search.refreshPriority='yan-family-pair-access';
 if(route==='yan'&&o.own.bandId==='band_duyaoy'&&[2,4].includes(level)&&d.search.tier>level&&o.own.shop.freeRefreshes>0&&!productiveFour)d.search.allowPaidRefresh=false;
 if(route==='sargon'&&p.specialRefresh==='save'){
  d.search.allowPaidRefresh=false;
  d.search.allowUpgrade=level<p.maxLevel;d.search.preferUpgradeOverReserve=true;
 }
 // Reuse the tested cash path for bands whose first actual search is tier 3.
 // Siracusa intentionally stays at tier 2; no blanket fast-level rule.
 if(['sargon','yan'].includes(route)&&(k>=.6||route==='yan')&&opt.earlyThreeRoutes!==false&&level<3&&round<=4){
  const protectedIds=new Set(d.economy.protectedStructureUids||[]);
  const idle=all.filter(x=>!protectedIds.has(x.uid)&&!x.items?.length&&!pieceBonds(x,c).includes(p.homeId)&&
    !p.buyKeys.includes(c.chess[x.id].canonicalFullName)&&copies(c.chess[x.id].canonicalFullName)<2);
  const safeSales=all.length>=2?idle.map(x=>x.uid):[];
  d.search.earlyThree={round,level,safeSaleUids:safeSales,allowSale:k===1||(opt.previousOwnLeaks??0)<=8,safety:'route-specific tier-three economy access; home keys and one real body retained'};
  d.search.allowUpgrade=round>=2;d.search.suppressTriples=true;d.search.purchaseReserve=0;
  d.economy.reserveCash=0;d.economy.openingCoin=true;d.economy.allowDeferredReturn=true;
  d.economy.disposableUids=[...new Set([...d.economy.disposableUids,...safeSales])];
  d.explanation.earlyThree=d.search.earlyThree;
 }
 d.explanation.threeRoute={revision:'v83',route,k,readiness:p.readiness,mode:route==='yan'?(opt.yanHomeBuying||'broad'):route==='siracusa'?(opt.sirEconomyHold||'six-copy-cap'):'starter-alternatives'};
}
