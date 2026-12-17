import {refineThreeRoutes} from './three-routes.mjs';
import {resolveSargonStageGoal,applyProfileGoal} from '../operations-common/strategy-goal.mjs';
// Frozen V77e route teacher, privately adapted for per-inference evaluation reuse.
import {observeKazBranch} from '../operations-alliance/kaz-branch-v46.mjs';
import {observeConstruction} from './construction.mjs';
import {refineKazDemand} from './kaz-demand.mjs';
// Route-specific needs, NOT actions. Acquisition/retention has one shared owner.
import {DEMAND_VERSION} from '../operations-shared-v77e/demand.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {competitionFor,teamPreferences} from '../operations-cover/team-preferences.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {routeLineup} from '../operations-alliance/policy-v127s.mjs';
import {routeSpec} from '../operations-alliance/routes-v127s.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {counterOption,counterFieldScore,counterKit} from '../operations-alliance/counter-plan-v81x.mjs';
import {remaining} from '../operations-shared-v77e/opportunities.mjs';
import {routeProfile} from './route-profile.mjs';
import {itemDemand} from '../operations-shared-v77e/item-demand.mjs';
import {phoneOutcomes} from '../operations-shared-v77e/phone-value.mjs';
import {refineLiquidity} from '../operations-shared-v77e/late-construction.mjs';

export function buildStrategyDemand(o,c,options,memory={},evaluateRoster=q=>routeLineup(q,c,options)) {
  observeKazBranch(o,c,options);
  observeConstruction(o,c,options,memory);
  const route=options.route,k=options.tempoK,level=o.own.shop.level,round=o.public.round,spec=routeSpec(o,options);
  const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),normal=normalGroups(o,c);
  const records=Object.values(c.chess).filter(r=>!r.isGolden&&(r.visible!==false||r.isDiy)&&!r.isHidden);
  const named=n=>records.find(r=>r.canonicalFullName===n),has=n=>all.some(p=>c.chess[p.id].canonicalFullName===n);
  const same=id=>all.filter(p=>c.chess[p.id].baseId===id),available=r=>r&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)&&remaining(o,r.baseId)!==0;
  const namesPrecision=()=>new Set(all.filter(p=>pieceBonds(p,c).includes('preciShip')).map(p=>c.chess[p.id].canonicalFullName)).size;
  const homeNames=new Set(all.filter(p=>pieceBonds(p,c).includes(spec.home)).map(p=>c.chess[p.id].canonicalFullName));
  const best=evaluateRoster(o),selected=new Set(best.selectedUids),memo=new Map();
  const fieldCounter=counterFieldScore(o,c,all.filter(p=>selected.has(p.uid)),options);
  const projection=r=>{if(!memo.has(r.baseId)){const q=projectVisibleGain(o,{uid:-921000-r.tier,id:r.chessId,kind:'chess',items:[]},c);const after=evaluateRoster(q.observation),field=assets(q.observation).filter(p=>p.kind==='chess'&&after.selectedUids.includes(p.uid)),fc=counterFieldScore(q.observation,c,field,options);memo.set(r.baseId,{q,after,current:after.currentScore-best.currentScore,future:after.futureScore-best.futureScore,counter:counterOption(o,q.observation,c,options).gain,fieldCounterGain:fc.value-fieldCounter.value,fieldCounter:fc});}return memo.get(r.baseId);};
  const profile=routeProfile(o,c,options,memory);
  applyProfileGoal(profile,resolveSargonStageGoal(c,profile,options),level);
  const {stage,targetNames,targetTier,primaryMissing,targets,phase,bridgeMode}=profile;
  const bridgeBuilding=phase==='build-bridge';
  const finance=r=>chessFinance(r.chessId||r.baseId,c);
  const cheapReserve=r=>{const f=finance(r);return f&&!f.randomOnGain&&!f.gainItems.length&&(f.sale>=baseQuoteUpper({id:r.chessId,price:0},c)||level>=4&&r.tier>1&&baseQuoteUpper({id:r.chessId,price:0},c)<=2&&f.sale>=1);};
  const cards=[],put=(r,purpose,acquire,priority,urgency='normal')=>{
    const old=cards.find(x=>x.id===r.baseId);if(old&&old.priority>=priority)return;
    if(old)cards.splice(cards.indexOf(old),1);
    cards.push({id:r.baseId,purpose,acquire,priority,urgency,allowDeferredMerge:urgency!=='now'});
  };
  const keyNames=new Set(profile.buyKeys),repeatNames=new Set(profile.repeatNames);
  const critical=best.unmetNeeds.filter(n=>['opening-holder','recovery','anti-air','sustained-anti-air','effective-hit-count','reveal','elemental-recovery'].includes(n.id));
  const counterDue=k<.5||round>=Math.ceil(4+3*k)||(options.previousOwnLeaks??0)>=8;
  const needsBodies=all.length<Math.min(o.own.deployCap||8,round<=2?3:round<=4?5:6);
  const offers=[...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots||[])].filter(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]);
  const seen=new Set();
  for(const offer of offers){const r=c.chess[offer.id],id=r.baseId;if(seen.has(id)||!available(r))continue;seen.add(id);
    const held=same(id),count=(normal.get(id)||[]).length,home=r.bonds.includes(spec.home),key=keyNames.has(r.canonicalFullName),target=targets.some(x=>x.baseId===id);
    const lowKazBeforeBlem=route==='kazimierz'&&k>0&&k<.5&&!has('瑕光');
    const newHome=home&&!homeNames.has(r.canonicalFullName)&&homeNames.size<profile.homeGoal&&(!lowKazBeforeBlem||homeNames.size<2);
    if(stage==='cover-opening'&&target){const p=projection(r);if(!held.length&&p.current>.3||held.some(x=>selected.has(x.uid))&&!held.some(x=>c.chess[x.id].isGolden))put(r,'transition','use',65);continue;}
    if(target&&(!held.length||route==='sargon'&&stage==='starters'||route==='siracusa'&&stage==='tier2-lappland')){put(r,'key',held.length?'repeat':'use',110);continue;}
    if(route==='sargon'&&r.bonds.includes('preciShip')&&!held.length&&namesPrecision()<3&&['莱恩哈特','蕾缪安','迷迭香','跃跃'].includes(r.canonicalFullName)){put(r,'side-layer','use',has('缇缇')?88:52,has('缇缇')?'normal':'after-search');continue;}
    if(route==='kazimierz'&&k<.5&&['砾'].includes(r.canonicalFullName)&&!held.length){put(r,'home-member','use',65);continue;}
    if(route==='kazimierz'&&k<.5&&options.kazMode==='indom'&&has('砾')&&r.bonds.includes('indomShip')&&!held.length&&!all.some(p=>c.chess[p.id].canonicalFullName!=='砾'&&pieceBonds(p,c).includes('indomShip'))){put(r,'side-member','use',45);continue;}
    if(route==='kazimierz'&&k>0&&k<.5&&options.kazMode!=='indom'&&level<=3&&round<=9){
     const sideIds=['steadShip','deputShip','raidShip'],unique=id=>new Set(all.filter(p=>pieceBonds(p,c).includes(id)).map(p=>c.chess[p.id].canonicalFullName)).size;
     // Blemishine supplies the second Raid identity herself. Assistance helps
     // before she arrives; afterwards it is useful surplus, not a new quota.
     const gap=r.bonds.some(id=>sideIds.includes(id)&&unique(id)<(id==='raidShip'?(has('瑕光')?2:1):id==='deputShip'?(has('瑕光')?0:3):3));
     const p=projection(r),on=p.after.selectedUids.includes(-921000-r.tier);
     if(!held.length&&gap&&on&&p.current>.3){put(r,'side-member','use',55);continue;}
     if(level===2&&held.some(p=>selected.has(p.uid))&&!held.some(p=>c.chess[p.id].isGolden)&&r.bonds.some(id=>sideIds.includes(id)||id===spec.home)){put(r,'side-member','repeat',52);continue;}
    }
    if(newHome){put(r,'home-member','use',85);continue;}
    if(key&&!held.length&&!profile.blockedNames.includes(r.canonicalFullName)){
      // Yan's optional speed outsiders cannot consume the home-search budget.
      if(route==='yan'&&!home&&homeNames.size<6)continue;
      put(r,'key','use',75);continue;
    }
    if(repeatNames.has(r.canonicalFullName)&&held.length){
      const p=projection(r),inField=held.some(x=>selected.has(x.uid));
      if(p.current+p.future>.15||count>=2&&inField||held.length<2&&inField)put(r,'key','repeat',80);
      continue;
    }
    if(phase!=='seek-key'&&held.length&&!held.some(p=>c.chess[p.id].isGolden)&&(home||key&&!profile.blockedNames.includes(r.canonicalFullName)||r.bonds.some(b=>profile.side.includes(b)))&&held.some(p=>selected.has(p.uid))){put(r,home?'home-member':'side-member','pair',45);continue;}
    const p=projection(r),counter=p.counter>.15||p.fieldCounterGain>.15;
    const kit=counterKit({id:r.chessId,uid:-1,items:[]},c);
    const hitNeed=fieldCounter.unmet.some(n=>n.id==='effective-hit-count');
    const hitSpecialist=(fieldCounter.needs.timesAirNow?kit.hitAir:kit.hitGround)>=1;
    const otherCounter=fieldCounter.unmet.some(n=>n.id==='reveal'&&kit.reveal>0||n.id==='sustained-anti-air'&&kit.primaryAir>0||n.id==='elemental-recovery'&&kit.elementMedic>0);
    const credibleCounter=!hitNeed||hitSpecialist||otherCounter;
    // An immediate repair must survive the same roster selector used after
    // buying. Inventory-only counter coverage is not fieldable combat power.
    // Deliberate future keys, side stackers and bridge reserves remain allowed.
    const fieldable=p.after.selectedUids.includes(-921000-r.tier);
    // Small proxy improvements are not another urgent purchase. They used to
    // turn every ranged body into a counter request and starve the key budget.
    if(counter&&credibleCounter&&fieldable&&Math.max(p.counter,p.fieldCounterGain)>=1&&(!held.length||r.canonicalFullName==='锡人')&&(memory.counterBuys||0)<1){
      const current=p.fieldCounterGain>=1&&fieldCounter.unmet.length>0;
      put(r,'counter','use',90,current&&counterDue?'now':k>=.6?'after-search':'normal');
      cards.find(x=>x.id===id).counter={current,fieldGain:p.fieldCounterGain,needs:fieldCounter.unmet.map(n=>n.id),due:counterDue};continue;
    }
    if(phase!=='seek-key'&&!held.length&&r.bonds.some(b=>profile.side.includes(b))&&p.future>.4&&p.current>-.3&&(route!=='yan'||homeNames.size>=6)){
      put(r,'side-layer','use',50);continue;
    }
    // A foreign body needs actual missing role / field opportunity; merely
    // owning it, or a generic covenant label, grants no acquisition permission.
    if(!held.length&&fieldable&&(needsBodies||critical.length)&&p.current>.3){
      const improves=critical.some(n=>!p.after.unmetNeeds.some(x=>x.id===n.id));
      const emergency=all.length<2||improves&&(best.roles.length<3||options.previousOwnLeaks>4);
      // Even K=1 needs initial bodies to unlock legal access; otherwise "do
      // not buy transition" and "need bodies before upgrading" deadlock.
      // Having six/eight cards also does not mean a recovery deficit is fixed.
      if((needsBodies&&(home||k<=.3)||emergency)&&(emergency||(memory.transitionBuys||0)<1))put(r,'transition','use',35,emergency?'now':'after-search');
    }
    if(bridgeBuilding&&held.length&&count<2&&cheapReserve(r)&&all.length<(o.own.deployCap||8)+7)put(r,'bridge-reserve','pair',42);
  }
  // Filter all transition alternatives down to one best visible substitute;
  // asking for every vaguely useful body caused endless foreign purchases.
  const transitions=cards.filter(x=>x.purpose==='transition').sort((a,b)=>projection(c.chess[b.id]).current-projection(c.chess[a.id]).current);
  for(const row of transitions.slice(1))cards.splice(cards.indexOf(row),1);
  const repair=transitions.find(x=>x.urgency==='after-search');
  const repairPrice=repair?offers.find(s=>c.chess[s.id].baseId===repair.id)?.price||3:0;
  const bridgeIds=[...normal].filter(([id,ps])=>available(c.chess[id])&&c.chess[id].tier<=level&&(keyNames.has(c.chess[id].canonicalFullName)||bridgeBuilding&&cheapReserve(c.chess[id])||ps.some(p=>selected.has(p.uid))&&(c.chess[id].bonds.includes(spec.home)||!spec.home&&c.chess[id].bonds.some(b=>profile.side.includes(b))))).map(([id])=>id);
  const realPairs=bridgeIds.filter(id=>(normal.get(id)||[]).length>=2);
  // Two useful bodies can already hold an early wave. Requiring a third body
  // before any upgrade paid for unrelated cards merely to unlock searching.
  // Previous zero leaks is evidence for access, never a promise for this wave.
  const lowReady=best.roles.length>=3||best.roles.length>=2&&(k>=.6||round>=2&&options.previousOwnLeaks===0)||round>=4;
  let allowUpgrade=lowReady&&targetTier>level;
  // A single owned three-tier card is not a reason to wait indefinitely for
  // a merge when the next key itself lives at tier four. Keep the taught
  // three->four->five bridge, and real pairs that can reward a tier-four key.
  if(bridgeMode&&level===3&&bridgeIds.length&&(targetTier>=5||realPairs.length&&route!=='siracusa'))allowUpgrade=false;
  if(bridgeMode&&level===4&&realPairs.length)allowUpgrade=false;
  if(profile.directSpecialAccess&&lowReady&&targetTier>level)allowUpgrade=true;
  // Pepe cannot search for that third copy at 2/4 without consuming the saved
  // special refresh. A pair in inventory must not veto access to 3/5 forever.
  if(profile.specialRefresh==='save'&&targetTier>level&&lowReady)allowUpgrade=true;
  if(level>=profile.maxLevel||profile.spendSpecialBeforeUpgrade)allowUpgrade=false;
  const specialRefresh=profile.specialRefresh;
  // A public active home covenant is meaningful competition; a single unrelated
  // member on a teammate's board is not a blanket ban on every economic card.
  const prefs=teamPreferences(o,c),holdBlockedIds=records.filter(r=>prefs.some(p=>r.bonds.some(b=>p.core[b]>=1)||p.cards[r.baseId]>=.4&&r.bonds.some(b=>p.core[b]>=.35))).map(r=>r.baseId);
  const protectedCore=p=>c.chess[p.id].baseId==='chess_char_1_15_a'&&o.own.bandId==='band_pith'||targets.some(r=>r.baseId===c.chess[p.id].baseId)||keyNames.has(c.chess[p.id].canonicalFullName);
  const releaseToTeam=all.filter(p=>!selected.has(p.uid)&&!p.items?.length&&!protectedCore(p)&&!memory.bridge?.heldUids?.includes(p.uid)&&!cards.some(r=>r.id===c.chess[p.id].baseId&&r.purpose==='counter')&&!pieceBonds(p,c).includes(spec.home)&&!pieceBonds(p,c).some(b=>profile.side.includes(b))&&prefs.some(t=>pieceBonds(p,c).some(b=>t.core[b]>=1)));
  // A reserve's pair option belongs to operations. Strategic consent protects
  // actual use/core value, not every cheap bridge body forever.
  const disposable=all.filter(p=>!selected.has(p.uid)&&!(p.items||[]).length&&!protectedCore(p));
  // Only the explicit upgrade action may liquidate a field transition at high K.
  // Never sell the last deployed body, a pair, route member, core, or equipment carrier.
  const upgradeSales=k>=.6&&allowUpgrade&&best.selectedUids.length>=2?all.filter(p=>selected.has(p.uid)&&!(p.items||[]).length&&!protectedCore(p)&&!pieceBonds(p,c).includes(spec.home)&&(normal.get(c.chess[p.id].baseId)||[]).length<2).sort((a,b)=>(c.chess[a.id].stats.atk||0)-(c.chess[b.id].stats.atk||0)):[];
  const d={version:DEMAND_VERSION,stageId:route+':'+stage,
    search:{phase,tier:Math.max(level,targetTier),targetIds:targets.map(r=>r.baseId),bridgeIds,allowUpgrade,allowDeferredBridgePurchase:true,
      maxLevel:profile.maxLevel,spendSpecialBeforeUpgrade:profile.spendSpecialBeforeUpgrade,refreshPriority:profile.refreshPriority,
      // Fallback is still a route key. It is only considered after immediate
      // upgrade access fails, never as permission to buy unrelated pairs.
      fallbackTargetIds:profile.buyKeys.map(named).filter(r=>available(r)&&r.tier<=level&&!profile.blockedNames.includes(r.canonicalFullName)&&(!has(r.canonicalFullName)||repeatNames.has(r.canonicalFullName))).map(r=>r.baseId),
      minUsefulPurchasePrice:Math.min(3,...targets.filter(r=>r.tier<=level).map(r=>baseQuoteUpper({id:r.chessId,price:0},c))),
      // Reserve a real delayed repair, not an unconditional three-gold tax.
      // Otherwise 8 gold with a 7-gold access upgrade expires unused even
      // when the current field can simply remain for this round.
      purchaseReserve:repairPrice,specialRefresh},cards,phoneOutcomes:phoneOutcomes(o,c,profile),items:itemDemand(o,c,{route,profile,best}),
    ...(repair?{repair:{delayable:true,reserve:repairPrice,acceptsReplacement:true}}:{}),
    economy:{allow:true,releaseToTeamUids:releaseToTeam.map(p=>p.uid),allowDeferredReturn:!critical.length&&(profile.refreshPriority!=='chiave-family-access'||profile.chiave.roundTriggers>=2),allowHolding:profile.refreshPriority!=='chiave-family-access',reserveCash:repairPrice,holdBlockedIds,disposableUids:disposable.map(p=>p.uid),upgradeSaleUids:upgradeSales.map(p=>p.uid)},
    explanation:{route,K:k,stage,homeNames:[...homeNames],targetNames,primaryMissing,bridgeIds,realPairs,critical:critical.map(x=>x.id),needsBodies,readiness:profile.readiness,unavailable:profile.unavailable,chiave:profile.chiave,side:profile.side,previousOwnLeaks:options.previousOwnLeaks??null,safety:'role proxy, not guaranteed zero leaks'}};
  refineKazDemand(o,c,d,best,profile,options,memory,projection);
  // Optional producer upgrades follow route starter acquisition. They never
  // divert the first core's budget or liquidate protected units for a side card.
  if(route==='kazimierz'&&k>=.5&&has('瑕光')&&round<=11){
    // Optional surplus spending serves the actual fixed production route.
    // Precision may be an incidental counter option, not a new growth project.
    const side=new Set(profile.side.filter(id=>['raidShip','indomShip'].includes(id)&&best.counts[id]?.active)),roundsLeft=Math.max(0,14-round);
    for(const offer of offers){
      const r=c.chess[offer.id],held=same(r.baseId);
      if(d.cards.some(x=>x.id===r.baseId)||!available(r)||!r.bonds.some(b=>side.has(b))||held.length>=2||held.some(p=>c.chess[p.id].isGolden))continue;
      const layerPerRound=(r.garrisonIds||[]).map(id=>c.garrisons[id]).filter(g=>g?.effectKey==='SERVER_ADD_BOND_CHESS_ALL'&&/PREP/.test(g.eventType)).reduce((n,g)=>n+(g.bb?.count||0),0);
      if(layerPerRound<=0||roundsLeft<3||o.own.funds<offer.price+3)continue;
      const p=projection(r),on=p.after.selectedUids.includes(-921000-r.tier);
      if(!on||p.future<=0||p.current+p.future<=.15)continue;
      d.cards.push({id:r.baseId,purpose:'side-layer',acquire:held.length?'repeat':'use',priority:60,urgency:'normal',allowDeferredMerge:true});
    }
  }
  // Fielding an expendable opening card does not turn it into a permanent
  // investment. Only a named current core purchase/search may redeem it.
  // Current counters, covenant producers, pairs and same-PREP buys stay safe.
  const recent=new Set((memory.retainedAcquisitions||[]).filter(x=>x.round===round).map(x=>x.uid));
  const coreSales=route==='kazimierz'&&k>=.6&&selected.size>=2?all.filter(p=>{
    const r=c.chess[p.id];
    const bonds=pieceBonds(p,c);
    const neededSide=bonds.some(b=>['raidShip','indomShip'].includes(b)&&profile.side.includes(b)&&new Set(all.filter(q=>selected.has(q.uid)&&q.uid!==p.uid&&pieceBonds(q,c).includes(b)).map(q=>c.chess[q.id].canonicalFullName)).size<(c.bonds[b]?.thresholds?.[0]||2));
    if(!selected.has(p.uid)||p.items?.length||protectedCore(p)||recent.has(p.uid)||(normal.get(r.baseId)||[]).length>=2||bonds.includes(spec.home)||neededSide)return false;
    const fc=counterFieldScore(o,c,all.filter(q=>selected.has(q.uid)&&q.uid!==p.uid),options);
    return fieldCounter.value-fc.value<1;
  }):[];
  d.economy.coreSaleUids=coreSales.map(p=>p.uid);
  d.explanation.coreFunding={scope:'Only current key, due counter, immediate home activation or strategy-committed fieldable producer; exact next cost, never automatic liquidation',names:coreSales.map(p=>c.chess[p.id].canonicalFullName)};

  // Resolve current-wave counter obligations AFTER route categories. A card
  // can be both a listed key and a counter (notably Ines); the earlier key
  // continue must not hide that role from the high-K stage filter.
  if(route==='kazimierz'&&counterDue&&fieldCounter.unmet.length&&(memory.counterBuys||0)<1){
    const missing=new Set(fieldCounter.unmet.map(n=>n.id));
    const fits=r=>{const q=counterKit({id:r.chessId,uid:-1,items:[]},c);return missing.has('sustained-anti-air')&&q.primaryAir>0||missing.has('reveal')&&q.reveal>0||missing.has('effective-hit-count')&&(fieldCounter.needs.timesAirNow?q.hitAir:q.hitGround)>=1||missing.has('elemental-recovery')&&q.elementMedic>0;};
    const counterTargets=records.filter(r=>available(r)&&r.tier<=level&&fits(r)&&!same(r.baseId).length);
    d.search.counterTargetIds=counterTargets.map(r=>r.baseId);
    d.search.fallbackTargetIds=[...new Set([...d.search.fallbackTargetIds,...d.search.counterTargetIds])];
    for(const offer of offers){const r=c.chess[offer.id];if(!available(r)||!fits(r)||same(r.baseId).length)continue;
      const p=projection(r),on=p.after.selectedUids.includes(-921000-r.tier);
      if(!on||p.fieldCounterGain<1)continue;
      const old=d.cards.find(x=>x.id===r.baseId);
      if(old?.urgency==='now')continue;
      if(old)d.cards.splice(d.cards.indexOf(old),1);
      d.cards.push({id:r.baseId,purpose:'counter',acquire:'use',priority:95,urgency:'now',allowDeferredMerge:false,counter:{current:true,due:true,fieldGain:p.fieldCounterGain,needs:[...missing]}});
    }
    d.explanation.currentCounter={needs:[...missing],currentTargets:counterTargets.map(r=>r.canonicalFullName),due:counterDue,source:'Current public enemies and selected roster; no placement feedback'};
  }
  const intended=new Set((memory.retainedAcquisitions||[]).filter(x=>x.round===round).map(x=>x.uid));
  if(intended.size){d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!intended.has(uid));d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!intended.has(uid));d.economy.upgradeSaleUids=d.economy.upgradeSaleUids.filter(uid=>!intended.has(uid));d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]),...intended])];}
  const banked=new Set((memory.bankAcquisitions||[]).filter(x=>x.round===round).map(x=>x.uid));
  d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!banked.has(uid));
  if(memory.settling)d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!banked.has(uid));
  refineLiquidity(o,c,d,best,profile);
  refineThreeRoutes(o,c,d,best,profile,options,memory,projection);
  return{demand:d,best,profile,project:projection,evaluate:q=>evaluateRoster(q),options};
}


