import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {remaining,rewardTier} from './opportunities.mjs';
import {pairQuality,pairTierDiscount} from './pair-quality.mjs';
import {coinForSpace} from '../operations-common/bench-coins.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';

// Pure economic pair management, driven by supplied usefulness. No route name,
// operator name, K coefficient or roster evaluator is read here.
export function maintainContractPairs(o,c,d,memory={},options={}){
 const level=o.own.shop.level,groups=normalGroups(o,c),room=o.own.hand.filter(x=>!x).length;
 const isEconomy=(id,price)=>{const f=chessFinance(id,c);return f&&!f.specialOnSell&&!f.randomOnGain&&!f.gainItems.length&&(f.sale>=price||price<=2&&f.sale+.85*(f.freeOnGain+f.freeOnSell)+.9*f.nextOnSell>=price*.9);};
 const offers=new Map();for(const [slot,s]of o.own.shop.slots.entries())if(s&&!s.sold&&s.kind==='chess'&&!c.chess[s.id]?.isGolden){const id=c.chess[s.id].baseId;if(!offers.has(id))offers.set(id,[]);offers.get(id).push({...s,slot});}
 const target=d.search.rewardTier||d.search.tier;
 const highSearch=target>=5 && [target-2,target-1].includes(level);
 const directUpgrade=highSearch&&d.search.allowUpgrade===true&&d.search.maxLevel>=target&&d.search.pairSearch===false;
 // Keep the same valuation for both halves of an eligible low-tier pair.
 const pairWindow=Number(process.env.SP_REV560)>=17&&level>=4&&target===rewardTier(c,level)&&
  !d.search.forbiddenMergeShopTiers?.includes(level)&&o.public.round<(o.public.bossRound??14)&&
  !directUpgrade&&(d.search.pairSearch||d.search.mergeAtCurrentTier);
 if(pairWindow)d.economy.tierOnePairSearch=true;
 const transit=target>=5 && level<target-2;
 const protectedIds=new Set(d.protectedUids||[]);
 const mergeSize=id=>c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3;
 const eligible=id=>{
  const r=c.chess[id],shown=offers.get(id)||[],owned=groups.get(id)||[];
  if(!r||r.tier>level||remaining(o,id)===0||o.public.bannedChess?.includes(id)||o.own.diyBanned?.includes(id))return false;
  const role=d.cardValues[id],missing=mergeSize(id)-owned.length;
  const visibleCompletion=owned.length>0&&missing>0&&shown.length>=missing;
  if(role?.pairDenied||role?.investmentReason==='teammate-aegir-first-copy-kept')return false;
  if(role?.investmentReason==='retired'&&!owned.some(p=>protectedIds.has(p.uid)))return visibleCompletion&&highSearch;
  const price=Math.min(baseQuoteUpper({id,price:0},c),...shown.map(s=>s.price));
  return role?.investment||isEconomy(id,price)||(transit&&owned.some(p=>protectedIds.has(p.uid)))||(highSearch&&(owned.length>0||shown.length>=2))||
   (visibleCompletion&&rewardTier(c,level)===target);
 };
 const ids=[...new Set([...groups.keys(),...offers.keys()])].filter(eligible),count=id=>(groups.get(id)||[]).length;
 const mergeN=mergeSize;
 d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...ids.filter(id=>count(id)>0)])];
 d.search.investmentBlockedIds=d.search.investmentBlockedIds.filter(id=>!eligible(id));
 const quality=pairQuality(o,c,d,{selectedUids:d.selectedUids}),byId=new Map(quality.map(x=>[x.id,x]));
 d.economy.pairQuality=quality;
 const released=quality.filter(q=>q.retirePair&&!d.cardValues[q.id]?.repeatAccess).flatMap(q=>q.uids).filter(uid=>(d.saleValues||[]).some(s=>s.uid===uid));
 d.economy.releasePairUids=[...new Set([...(d.economy.releasePairUids||[]),...released])];
 // Low-tier targets can be bought directly. Liquid banking is priced separately.
 if(d.search.tier<=3&&!d.search.mergeAtCurrentTier)return;
 // A completed first key does not end economic pair management. Strategy
 // still declares a useful next reward tier during refinement; operations
 // must preserve that channel without inventing a higher-tier goal itself.
 const pairPhase=['build-bridge','refine'].includes(d.search.phase);
 // While the requested key is above the current shop, merging at this tier
 // is also a real access path (e.g. shop two -> tier-three core). Replenish
 // eligible pairs rather than treating every seek-key phase as direct rolls.
 const rewardSearch=d.search.phase==='seek-key'&&d.search.tier>level&&!d.search.accessFirst;
 const directCurrent=!!d.search.currentCorePending;
 const pipeline=d.search.mergeAtCurrentTier&&rewardTier(c,level)===target||(d.search.pairSearch===undefined||highSearch)&&(highSearch||pairPhase||rewardSearch||directCurrent)&&rewardTier(c,level)===target;
 const accumulating=(d.search.pairSearch===undefined||highSearch)&&(highSearch||pairPhase||directCurrent)&&level+2===target;
 const finalPair=id=>!!d.cardValues[id]?.finalMember;
 // Reaching the requested shop level need not suppress a funded triplet.
 // This never makes the first or second copy a five-elite requirement.
 const lateRefine=level===5&&d.search.phase==='refine'&&target===level&&
   d.unitValues?.some(x=>x.holding)&&!directCurrent&&!directUpgrade&&
   !d.search.forbiddenMergeShopTiers?.includes(level)&&o.public.round<(o.public.bossRound??14);
 if(!pipeline&&!accumulating&&!transit&&!ids.some(finalPair)&&!lateRefine)return;
 const deadline=d.search.accumulation?.leaveBy??(o.public.bossRound||14)-3;
 const desiredPairs=o.public.round>=Math.max(deadline,11)?1:2;
 const pairs=ids.filter(id=>count(id)>=mergeN(id)-1),qualityCredit=id=>Math.min(1,Math.max(0,byId.get(id)?.visibleCompletion?1:byId.get(id)?.qualityScore??.35)/.35);
 const effectivePairs=pairs.reduce((n,id)=>n+qualityCredit(id),0),need=effectivePairs<desiredPairs,added=[],qualityReplacement=[],rejectedSpeculativePairs=[];
 const spendableRoom=id=>room+assets(o).filter(p=>p.kind==='chess'&&p.zone==='hand'&&!p.items?.length&&c.chess[p.id]?.baseId!==id&&(d.saleValues||[]).some(s=>s.uid===p.uid&&s.canSell!==false)&&!(d.economy.protectedStructureUids||[]).includes(p.uid)).length;
 const put=(id,priority,kind)=>{if(d.cards.some(x=>x.id===id))return;d.cards.push({id,purpose:'bridge-reserve',acquire:'pair',priority,pairRank:priority,urgency:'normal',allowDeferredMerge:true,pipeline:kind,strategicValue:0,strategicUrgency:0});added.push(id);};
 for(const id of ids){
  if(!pipeline&&!accumulating&&!transit&&!finalPair(id)&&!lateRefine)continue;
  const shown=(offers.get(id)||[]).sort((a,b)=>a.price-b.price),n=count(id);if(!shown.length)continue;
  // Finding the current-tier starter still owns the budget. Cheap second
  // copies preserve the next reward option only out of genuine spare cash.
  // Do not seed unrelated singles or spend the current core's purchase fund.
  if(directCurrent&&(n===0||o.own.funds-shown[0].price<Math.max(d.repair?.reserve||0,(d.search.minUsefulPurchasePrice||3)+o.own.shop.refreshPrice)))continue;
  const missing=mergeN(id)-n,left=remaining(o,id);
  if(left!==null&&left<missing)continue;
  // A ready reward is still actionable on the way up. Buying two new copies
  // for a hypothetical later reward diverts the already requested upgrade.
  if(directUpgrade&&(n===0||shown.length<missing))continue;
  const price=shown[0].price;
  if(lateRefine&&missing===1&&d.cardValues[id]?.homeMember&&price<=3&&
     o.own.funds-price>=Math.max(2,d.economy.reserveCash||0,d.repair?.reserve||0)&&
     !d.cards.some(x=>x.funding==='commitment')&&spendableRoom(id)>0){
   put(id,70,'visible-completion');continue;
  }
  if(finalPair(id)&&n===1&&missing>1&&level>=4&&price<=3&&room>=1&&
     o.public.round<(o.public.hiddenRound??15)&&!directUpgrade){
   const cash=o.own.funds-price;
   const reserve=Math.max(d.economy.reserveCash||0,d.repair?.reserve||0,
    directCurrent?(d.search.minUsefulPurchasePrice||3)+o.own.shop.refreshPrice:0);
   if(cash>=reserve){
    put(id,63-price,'final-member-pair');
    continue;
   }
  }
  if(!pipeline&&!accumulating&&!transit)continue;
  if(pipeline&&d.cardValues[id]?.nativePair&&n===1&&shown.length<missing&&level>=4&&price<=3&&
     !directUpgrade&&!directCurrent&&room>=1&&!d.cards.some(x=>x.funding==='commitment')&&
     o.own.funds-price>=Math.max(2,d.economy.reserveCash||0,d.repair?.reserve||0)){
   put(id,60-price,'retained-native-pair');
   continue;
  }
  const construction=d.cardValues[id]?.constructionDemand??
   (d.cards.some(r=>r.id===id&&r.acquire!=='pair'&&r.purpose!=='bridge-reserve')||d.cardValues[id]?.production);
  // Recurring home-shop access makes a cheap first copy a live option too.
  // Build towards the actual reward, reserving cash for the remaining preferred
  // rolls. Completion still passes through the normal merge/freeze boundary.
  const repeated=d.cardValues[id]?.repeatAccess&&highSearch&&d.refreshControl!==-1&&
    o.public.round<(o.public.bossRound??14)&&!directUpgrade;
  if(repeated&&shown.length<missing&&room>=2&&!d.cards.some(x=>x.funding==='commitment')){
   const rolls=Math.max(0,2-(memory.refreshes??0)-(o.own.shop.freeRefreshes??0));
   const cash=o.own.funds-price-rolls*(o.own.shop.refreshPrice||1);
   const seed=n===0&&price<=2;
   const second=n===1&&price<=3;
   const stacks=construction&&n===0&&price<=4;
   if((seed||second||stacks)&&cash>=Math.max(price<=2?0:2,d.economy.reserveCash||0)&&
      (left===null||left>=missing)){
    put(id,(second?62:stacks?57:48)-price,second?'retained-home-pair':'home-pair-start');
    continue;
   }
  }
  const basis=n===1&&d.cardValues[id]?.pairBasis&&o.public.round<(o.public.bossRound??14)-1;
  // Even a relevant pair is optional. Reserve named commitments and the next
  // search, and never break another pair to finance this one.
  if(basis&&shown.length<missing){
   const quote=d.search.minUsefulPurchasePrice??3;
   const reserve=Math.max(quote, d.economy.reserveCash??0)+(price>2?o.own.shop.refreshPrice:0);
   if(room<1||o.own.funds-price<reserve||price>2&&level<target-1&&price>=4)continue;
  }
  if(!basis&&highSearch&&d.refreshControl!==-1&&shown.length<missing&&price>2&&!construction&&!isEconomy(id,price)){
   rejectedSpeculativePairs.push({id,reason:'reserve-rerolls-over-unrelated-pair',price});
   continue;
  }
  // Before the reward tier is reachable, keep one reveal and one purchase
  // affordable when buying a costly second copy solely for a future merge.
  if(target>=5 && level<target-1 && n===1 && missing>1 && !isEconomy(id,price)){
   const nextRoll=o.own.shop.freeRefreshes>0?0:o.own.shop.refreshPrice;
   const buyReserve=d.search.minUsefulPurchasePrice??3;
   if(price>2 && o.own.funds-price<buyReserve+nextRoll)continue;
  }
  const available=o.own.funds-Math.max(d.economy.reserveCash||0,d.repair?.reserve||0)-(transit?o.own.shop.upgradePrice:0);
  if(transit&&(n!==1||missing<=1||price>available||!((groups.get(id)||[]).some(p=>protectedIds.has(p.uid))||d.cardValues[id]?.retain)))continue;
  if(!n&&highSearch&&need&&missing>2&&shown.length>=missing-1&&spendableRoom(id)>=missing-1&&shown.slice(0,missing-1).reduce((sum,s)=>sum+s.price,0)<=available){
   // Don't buy a speculative first half by evicting other cards. Both copies
   // must fit with one slot left for the next trade or reward.
   if(pairWindow&&c.chess[id].tier===1&&shown.length<missing&&room<missing)continue;
   if(!options.skipPaidPairSeed||isEconomy(id,price))put(id,48-price,'visible-new-pair');
   continue;
  }
  if(n>0&&shown.length>=missing){
   // A coin is one immediately releasable slot. Let the usual executor
   // redeem it only when a real purchase is blocked on capacity.
   if(pipeline&&(spendableRoom(id)>=missing||pairWindow&&missing===1&&price<=available&&coinForSpace(o,c)))put(id,70,'visible-completion');
   // At the lower tier, buying the second copy does NOT exercise the
   // third-copy option. Keep growing a useful portfolio while the strategy
   // is still accumulating producers; merge admission guards the last copy.
   else if((accumulating||transit)&&missing>1&&need&&spendableRoom(id)>=1&&price<=available)put(id,60-shown[0].price,'build-pair-preserve-third');
   continue;
  }
  // Current-use requests and visible completions above are not pair chasing.
  // At five, stop speculative tier-one investment; liquid banking is priced
  // separately and may still buy a body to save otherwise expiring cash.
  if(!basis&&c.chess[id].tier===1&&level>=5&&!pairWindow&&!d.economy?.allowLowTierPairLoop)continue;
  // One purchase needs one free slot; the capacity service can release a
  // strategy-authorized reserve. Do not hide the request before it can act.
  if(spendableRoom(id)<1||price>available)continue;
  if(n===1){
   const q=projectVisibleGain(o,{uid:-889001,id:shown[0].id,kind:'chess',items:[]},c).observation;
   q.own={...q.own,shop:{...q.own.shop,slots:q.own.shop.slots.map((s,i)=>i===shown[0].slot?{...s,sold:true}:s)}};
   const candidate=pairQuality(q,c,d,{selectedUids:d.selectedUids}).find(x=>x.id===id);
   if(candidate?.retirePair)continue;
   // Usefulness of the ALREADY owned copy is not the marginal usefulness of
   // a new bench duplicate. Late speculative pairs must pay for their loss
   // and scarce capacity; revealed completions and actual route purchases
   // were handled above and never take this speculative gate.
   const reservedItemSlots=(d.items||[]).filter(x=>o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='item'&&s.id===x.id)).length+
    (d.equipment?.actions||[]).filter(x=>x.recovery&&x.action?.t==='g.sell').length;
   const remainingRounds=candidate?.remainingRounds??Math.max(0,(o.public.bossRound||14)-o.public.round);
   // A tier-one pair has a second access path through Pinecone. The normal
   // roll estimate omits it. Reserve one such option, never sell to fund it.
   if(Number(process.env.SP_REV560)>=19&&pairWindow&&c.chess[id].tier===1&&
      remainingRounds>=2&&room>=2&&price<=2&&
      !pairs.some(k=>c.chess[k].tier===1)&&
      available-price>=(d.search.minUsefulPurchasePrice||3)+o.own.shop.refreshPrice&&
      !d.cards.some(x=>x.funding==='commitment')&&reservedItemSlots===0){
    put(id,54-price,'low-tier-pair-spare-cash');continue;
   }
   if((remainingRounds<=2||room<=1+reservedItemSlots)&&!d.cards.some(x=>x.id===id&&x.purpose!=='bridge-reserve'&&x.acquire!=='pair')){
    const f=chessFinance(shown[0].id,c),cashRisk=Math.max(0,price-(f?.sale||0));
    const rewardPrice=Number(c.config.economy.chessPrice?.[target]?.normal)||0;
    const golden=Object.values(c.chess).find(r=>r.baseId===id&&r.isGolden),promotionSale=Math.max(0,(golden?chessFinance(golden.chessId,c)?.sale:0)-(f?.sale||0));
    const optimisticReturn=(candidate?.completionChance??0)*(rewardPrice+promotionSale);
    const slotCost=room<=1+reservedItemSlots ? .5 : 0;
    // Missing public pool counts are not proof of zero chance. Allow a
    // cheap second copy with cash to spare, never a sale to start a pair.
    const spareSecond=pairWindow&&need&&c.chess[id].tier===1&&candidate?.completionChance==null&&
     room>reservedItemSlots&&remainingRounds>2&&price<=2&&available-price>=(d.search.minUsefulPurchasePrice||3)+o.own.shop.refreshPrice;
    if(!spareSecond&&cashRisk>0&&optimisticReturn<cashRisk+slotCost){rejectedSpeculativePairs.push({id,reason:'late-or-tight-speculative-payback',remainingRounds,room,reservedItemSlots,cashRisk,completionChance:candidate?.completionChance??null,optimisticReturn,slotCost});continue;}
   }
   const rank=55-price+8*(candidate?.qualityScore??.35)+6*(candidate?.protectionValue||0)+2*Number(candidate?.production)-12*(1-(candidate?.tierDiscount??1));
   if(basis&&d.cardValues[id].repeatAccess&&price<=2&&room>=2&&pairs.length<desiredPairs+1){
    put(id,rank+1,'retained-discounted-pair');continue;
   }
   if(need){put(id,rank,'replenish-useful-or-economic-pair');continue;}
   // Comparing an on-field pair does not authorize selling it. A stronger
   // additional option can coexist; actual sales still obey strategy consent.
   const weak=pairs.map(x=>byId.get(x)).filter(x=>x&&x.id!==id).sort((a,b)=>(a.investmentQuality??1)-(b.investmentQuality??1))[0];
   if(weak&&pairs.length<desiredPairs+1&&price<=o.own.funds&&room>=2){
    if(candidate&&candidate.investmentQuality-weak.investmentQuality>=.05&&candidate.investmentQuality>1.15*weak.investmentQuality){
     put(id,rank-7,'improve-pair-quality');qualityReplacement.push({incoming:id,weak:weak.id,oldChance:weak.completionChance,newChance:candidate.completionChance,price});
    }
   }
   continue;
  }
  if(n===0&&need&&room>=3&&price<=2&&isEconomy(id,price)&&pairTierDiscount(c.chess[id].tier,level,d.economy)>=.7&&ids.filter(id=>count(id)===1).length<desiredPairs+1)put(id,40-price,'seed-economic-pair');
 }
 d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...added])];
 d.search.pairPipeline={rewardTier:target,desiredPairs,actualPairs:pairs.length,effectivePairs,pairIds:pairs,singleIds:ids.filter(id=>count(id)===1),requestIds:added,qualityReplacement,rejectedSpeculativePairs};
 // Economic pair locks are separate from strategic do-not-sell. They can be
 // priced/released for a concrete urgent purchase but never silently override it.
 d.economy.pairKeepUids=ids.filter(id=>!byId.get(id)?.retirePair&&(count(id)>=mergeN(id)-1||need&&count(id)===1)).flatMap(id=>(groups.get(id)||[]).map(p=>p.uid));
 d.economy.exhaustedMergeUids=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.isGolden&&!d.selectedUids.includes(p.uid)&&isEconomy(c.chess[p.id].baseId,baseQuoteUpper({id:c.chess[p.id].baseId,price:0},c))).map(p=>p.uid);
}


