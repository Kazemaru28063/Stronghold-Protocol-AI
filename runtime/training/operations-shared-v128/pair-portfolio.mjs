import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {remaining,rewardTier} from './opportunities.mjs';
import {pairQuality,pairTierDiscount} from './pair-quality.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';

// Pure economic pair management, driven by supplied usefulness. No route name,
// operator name, K coefficient or roster evaluator is read here.
export function maintainContractPairs(o,c,d,memory={}){
 const level=o.own.shop.level,groups=normalGroups(o,c),room=o.own.hand.filter(x=>!x).length;
 const isEconomy=(id,price)=>{const f=chessFinance(id,c);return f&&!f.specialOnSell&&!f.randomOnGain&&!f.gainItems.length&&(f.sale>=price||price<=2&&f.sale+.85*(f.freeOnGain+f.freeOnSell)+.9*f.nextOnSell>=price*.9);};
 const offers=new Map();for(const [slot,s]of o.own.shop.slots.entries())if(s&&!s.sold&&s.kind==='chess'&&!c.chess[s.id]?.isGolden){const id=c.chess[s.id].baseId;if(!offers.has(id))offers.set(id,[]);offers.get(id).push({...s,slot});}
 // A complete visible merge buys a useful reward, even if its old bodies
 // no longer help the lineup. This does not authorize buying speculative
 // second copies of retired, non-economic cards.
 const visibleRewardCompletion=id=>{const n=(groups.get(id)||[]).length,needed=(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-n;
  return n>0&&needed>0&&(offers.get(id)||[]).length>=needed&&rewardTier(c,level)===(d.search.rewardTier||d.search.tier);};
 const eligible=id=>{const r=c.chess[id],shown=offers.get(id)||[],price=Math.min(baseQuoteUpper({id,price:0},c),...shown.map(s=>s.price));return r&&r.tier<=level&&remaining(o,id)!==0&&(d.cardValues[id]?.investment||isEconomy(id,price)||visibleRewardCompletion(id));};
 const ids=[...new Set([...groups.keys(),...offers.keys()])].filter(eligible),count=id=>(groups.get(id)||[]).length;
 const mergeN=id=>c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3;
 d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...ids.filter(id=>count(id)>0)])];
 d.search.investmentBlockedIds=d.search.investmentBlockedIds.filter(id=>!eligible(id));
 const quality=pairQuality(o,c,d,{selectedUids:d.selectedUids}),byId=new Map(quality.map(x=>[x.id,x]));
 d.economy.pairQuality=quality;
 const released=quality.filter(q=>q.retirePair).flatMap(q=>q.uids).filter(uid=>(d.saleValues||[]).some(s=>s.uid===uid));
 d.economy.releasePairUids=[...new Set([...(d.economy.releasePairUids||[]),...released])];
 const target=d.search.rewardTier||d.search.tier;
 // A completed first key does not end economic pair management. Strategy
 // still declares a useful next reward tier during refinement; operations
 // must preserve that channel without inventing a higher-tier goal itself.
 const pairPhase=['build-bridge','refine'].includes(d.search.phase);
 // While the requested key is above the current shop, merging at this tier
 // is also a real access path (e.g. shop two -> tier-three core). Replenish
 // eligible pairs rather than treating every seek-key phase as direct rolls.
 const rewardSearch=d.search.phase==='seek-key'&&d.search.tier>level&&!d.search.accessFirst;
 const directCurrent=!!d.search.currentCorePending;
 const pipeline=(pairPhase||rewardSearch||directCurrent)&&rewardTier(c,level)===target;
 const accumulating=(pairPhase||directCurrent)&&level+2===target;
 if(!pipeline&&!accumulating)return;
 const deadline=d.search.accumulation?.leaveBy??(o.public.bossRound||14)-3;
 const desiredPairs=o.public.round>=Math.max(deadline,11)?1:2;
 const pairs=ids.filter(id=>count(id)>=mergeN(id)-1),qualityCredit=id=>Math.min(1,Math.max(0,byId.get(id)?.visibleCompletion?1:byId.get(id)?.qualityScore??.35)/.35);
 const effectivePairs=pairs.reduce((n,id)=>n+qualityCredit(id),0),need=effectivePairs<desiredPairs,added=[],qualityReplacement=[],rejectedSpeculativePairs=[];
 const spendableRoom=id=>room+assets(o).filter(p=>p.kind==='chess'&&p.zone!=='board'&&!p.items?.length&&c.chess[p.id]?.baseId!==id&&(d.saleValues||[]).some(s=>s.uid===p.uid)&&!(d.economy.protectedStructureUids||[]).includes(p.uid)).length;
 const put=(id,priority,kind)=>{if(d.cards.some(x=>x.id===id))return;d.cards.push({id,purpose:'bridge-reserve',acquire:'pair',priority,pairRank:priority,urgency:'normal',allowDeferredMerge:true,pipeline:kind,strategicValue:0,strategicUrgency:0});added.push(id);};
 for(const id of ids){
  const shown=(offers.get(id)||[]).sort((a,b)=>a.price-b.price),n=count(id);if(!shown.length)continue;
  // Finding the current-tier starter still owns the budget. Cheap second
  // copies preserve the next reward option only out of genuine spare cash.
  // Do not seed unrelated singles or spend the current core's purchase fund.
  if(directCurrent&&(n===0||o.own.funds-shown[0].price<Math.max(d.repair?.reserve||0,(d.search.minUsefulPurchasePrice||3)+o.own.shop.refreshPrice)))continue;
  const missing=mergeN(id)-n,left=remaining(o,id);
  if(left!==null&&left<missing)continue;
  if(n>0&&shown.length>=missing){
   if(pipeline)put(id,70,'visible-completion');
   // At the lower tier, buying the second copy does NOT exercise the
   // third-copy option. Keep growing a useful portfolio while the strategy
   // is still accumulating producers; merge admission guards the last copy.
   else if(accumulating&&missing>1&&need&&room>=2)put(id,60-shown[0].price,'build-pair-preserve-third');
   continue;
  }
  // Current-use requests and visible completions above are not pair chasing.
  // At five, stop speculative tier-one investment; liquid banking is priced
  // separately and may still buy a body to save otherwise expiring cash.
  if(c.chess[id].tier===1&&level>=5&&!d.economy?.allowLowTierPairLoop)continue;
  // One purchase needs one free slot; the capacity service can release a
  // strategy-authorized reserve. Do not hide the request before it can act.
  if(spendableRoom(id)<1)continue;const price=shown[0].price;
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
   if((remainingRounds<=2||room<=1+reservedItemSlots)&&!d.cards.some(x=>x.id===id&&x.purpose!=='bridge-reserve'&&x.acquire!=='pair')){
    const f=chessFinance(shown[0].id,c),cashRisk=Math.max(0,price-(f?.sale||0));
    const rewardPrice=Number(c.config.economy.chessPrice?.[target]?.normal)||0;
    const golden=Object.values(c.chess).find(r=>r.baseId===id&&r.isGolden),promotionSale=Math.max(0,(golden?chessFinance(golden.chessId,c)?.sale:0)-(f?.sale||0));
    const optimisticReturn=(candidate?.completionChance??0)*(rewardPrice+promotionSale);
    const slotCost=room<=1+reservedItemSlots ? .5 : 0;
    if(cashRisk>0&&optimisticReturn<cashRisk+slotCost){rejectedSpeculativePairs.push({id,reason:'late-or-tight-speculative-payback',remainingRounds,room,reservedItemSlots,cashRisk,completionChance:candidate?.completionChance??null,optimisticReturn,slotCost});continue;}
   }
   const rank=55-price+8*(candidate?.qualityScore??.35)+6*(candidate?.protectionValue||0)+2*Number(candidate?.production)-12*(1-(candidate?.tierDiscount??1));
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


