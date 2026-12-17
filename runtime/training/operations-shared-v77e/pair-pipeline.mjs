import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {remaining,keyTargetsAt,rewardTier} from './opportunities.mjs';
import {pairQuality} from './pair-quality.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';

// A pair buffer reserves money, not every inventory slot forever. Only relax
// that protection for a real affordable purchase, never to fund a blind roll.
export function releaseSurplusPairForPurchase(o,c,d,decision,{best,profile}){
 const pipe=d.search.pairPipeline,a=decision.requestedAction;
 if(!pipe||a?.t!=='g.buy'||decision.legality?.reason!=='HAND_FULL'||pipe.actualPairs<=pipe.desiredPairs)return null;
 const offer=o.own.shop.slots[a.slot],incoming=c.chess[offer?.id]?.baseId;
 if(!incoming||offer.sold||offer.price>o.own.funds)return null;
 const groups=normalGroups(o,c),selected=new Set(best.selectedUids),held=new Set(decision.state.bridge?.heldUids||[]);
 const recent=new Set((decision.state.retainedAcquisitions||[]).filter(x=>x.round===o.public.round).map(x=>x.uid));
 const growth=new Set(d.search.growthIds||[]),targets=new Set(d.search.targetIds||[]);
 const quality=new Map(pairQuality(o,c,d,best).map(x=>[x.id,x]));
 const choices=pipe.pairIds.flatMap(id=>{
  const r=c.chess[id],q=quality.get(id);
  if(id===incoming||growth.has(id)||targets.has(id)||profile?.repeatNames.includes(r.canonicalFullName))return[];
  return(groups.get(id)||[]).filter(p=>p.zone==='hand'&&!selected.has(p.uid)&&!held.has(p.uid)&&!recent.has(p.uid)&&!p.items?.length)
   .map(p=>({p,id,q,tier:r.tier}));
 }).sort((a,b)=>Number(a.q?.economic)-Number(b.q?.economic)||(a.q?.completionChance??1)-(b.q?.completionChance??1)||a.tier-b.tier||a.p.uid-b.p.uid);
 const x=choices.find(x=>checkAction(o,{t:'g.sell',uid:x.p.uid},c).plausible);
 return x?{action:{t:'g.sell',uid:x.p.uid},reason:'备战席已满且有效对子超过缓冲：为当前明确购牌释放低完成概率的冗余副本，保留场上角色、生产核心与同名户口',pairCapacity:{releasedUid:x.p.uid,releasedId:x.id,incoming,actualPairs:pipe.actualPairs,desiredPairs:pipe.desiredPairs,completionChance:x.q?.completionChance??null}}:null;
}

// Route supplies the required reward tier and useful identities. The shared
// operator maintains the acquisition portfolio after EVERY native action.
// No sampled future shop, guaranteed terminal, or flat reward for pair count.
export function maintainPairPipeline(o,c,ctx,options,memory={}){
 const d=ctx.demand,profile=ctx.profile,level=o.own.shop.level;
 if(!profile||level!==4||d.search.phase!=='build-bridge'||!keyTargetsAt(o,c,d,rewardTier(c,level)).length)return;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),groups=normalGroups(o,c),selected=new Set(ctx.best.selectedUids);
 const blocked=new Set(d.search.investmentBlockedIds||[]),contested=new Set(d.economy.holdBlockedIds||[]);
 const room=o.own.hand.filter(p=>!p).length,round=o.public.round,k=options.tempoK;
 const count=id=>(groups.get(id)||[]).length,mergeN=id=>c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3;
 const offers=new Map();for(const [slot,s]of o.own.shop.slots.entries())if(s&&!s.sold&&s.kind==='chess'&&!c.chess[s.id]?.isGolden){const id=c.chess[s.id].baseId;if(!offers.has(id))offers.set(id,[]);offers.get(id).push({...s,slot});}
 const economic=(r,price)=>{const f=chessFinance(r.chessId||r.baseId,c);return f&&!f.specialOnSell&&!f.randomOnGain&&!f.gainItems.length&&(f.sale>=price||price<=2&&f.sale+.85*(f.freeOnGain+f.freeOnSell)+.9*f.nextOnSell>=price*.9);};
 const eligible=id=>{const r=c.chess[id];if(!r||r.tier>level||blocked.has(id)||remaining(o,id)===0)return false;
  const own=groups.get(id)||[],home=r.bonds.includes(profile.homeId),econ=economic(r,Math.min(baseQuoteUpper({id,price:0},c),...(offers.get(id)||[]).map(s=>s.price)));
  const usefulSide=own.some(p=>selected.has(p.uid))&&r.bonds.some(b=>profile.side.includes(b));
  const explicit=profile.repeatNames.includes(r.canonicalFullName)||profile.buyKeys.includes(r.canonicalFullName)&&own.some(p=>selected.has(p.uid));
  return home||econ||!contested.has(id)&&(usefulSide||explicit);
 };
 const ids=[...new Set([...groups.keys(),...offers.keys()])].filter(eligible);
 const pairs=ids.filter(id=>count(id)>=mergeN(id)-1);
 // Late pressure changes the desired buffer, never authorizes buying retired
 // openers. K=1 may tolerate the current wave; it still needs a terminal later.
 const due=round>=Math.ceil(6+6*k),desiredPairs=due&&round>=11?1:2;
 const needBuffer=pairs.length<desiredPairs,added=[];
 const qualities=pairQuality(o,c,d,ctx.best),byId=new Map(qualities.map(x=>[x.id,x]));
 const replacement=[];
 const put=(id,priority,kind)=>{const old=d.cards.find(x=>x.id===id);if(old&&old.priority>=priority)return;d.cards=d.cards.filter(x=>x.id!==id);d.cards.push({id,purpose:'bridge-reserve',acquire:'pair',priority,urgency:'normal',allowDeferredMerge:true,pipeline:kind});added.push(id);};
 for(const id of ids){const shown=(offers.get(id)||[]).sort((a,b)=>a.price-b.price),n=count(id),need=mergeN(id)-n,r=c.chess[id];if(!shown.length)continue;
  const left=remaining(o,id);if(left!==null&&left<need)continue;
  // Every already held useful pair remains exercisable, even if its member
  // just moved to the bench or another copy has already become golden.
  if(n>0&&shown.length>=need){put(id,70,'visible-completion');continue;}
  if(room<2)continue;
  const price=shown[0].price;
  if(n===1){
   if(needBuffer){put(id,60-price,'replenish-pair');continue;}
   // A full buffer is not a prohibition on better pairs. Compare the actual
   // second-copy opportunity against an unneeded weak existing pair; never
   // seed retired openers or let pair count grow without a bound.
   const weak=pairs.map(x=>byId.get(x)).filter(x=>x&&!x.onField&&!x.target&&x.id!==id).sort((a,b)=>(a.completionChance??1)-(b.completionChance??1))[0];
   if(weak&&pairs.length<=desiredPairs&&price<=o.own.funds){
    const q=projectVisibleGain(o,{uid:-889001,id:shown[0].id,kind:'chess',items:[]},c).observation;
    const quality=pairQuality(q,c,d,ctx.best).find(x=>x.id===id);
    const gain=(quality?.completionChance??0)-(weak.completionChance??1);
    if(gain>=.12&&(quality.completionChance??0)>1.35*(weak.completionChance??1)){
     put(id,53-price,'improve-pair-quality');replacement.push({incoming:id,weak:weak.id,oldChance:weak.completionChance,newChance:quality.completionChance,price});
    }
   }
   continue;
  }
  if(!needBuffer)continue;
  // Seed only genuinely cheap economic cards. A retired tier-one combat
  // placeholder does NOT become a bank merely because it resells for one.
  const singleCount=ids.filter(x=>count(x)===1).length;
  if(n===0&&price<=2&&economic(r,price)&&singleCount<desiredPairs+1&&room>=3)put(id,40-price,'seed-economic-pair');
 }
 d.search.bridgeIds=[...new Set([...d.search.bridgeIds,...ids.filter(id=>count(id)>0||added.includes(id))])];
 const active=new Set(ids.filter(id=>count(id)>0).flatMap(id=>(groups.get(id)||[]).map(p=>p.uid)));
 // Do not fund a blind roll by dismantling the very portfolio we are building.
 // Explicit current key / capacity decisions still retain their own priority.
 const keep=new Set(ids.filter(id=>count(id)>=2||needBuffer&&count(id)===1).flatMap(id=>(groups.get(id)||[]).map(p=>p.uid)));
 d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!keep.has(uid));
 d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!active.has(uid));
 d.economy.releasePairUids=(d.economy.releasePairUids||[]).filter(uid=>!active.has(uid));
 d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]),...keep])];
 // An exhausted GOLDEN bank is no longer an ordinary pair. Keep usable field
 // members/identities/equipment, but make unused banks first funding candidates.
 const protectedSet=new Set(d.economy.protectedStructureUids||[]);
 const exhausted=all.filter(p=>c.chess[p.id].isGolden&&!selected.has(p.uid)&&!protectedSet.has(p.uid)&&!p.items?.length&&economic(c.chess[c.chess[p.id].baseId],baseQuoteUpper({id:c.chess[p.id].baseId,price:0},c)));
 d.economy.exhaustedMergeUids=exhausted.map(p=>p.uid);
 d.economy.disposableUids=[...new Set([...d.economy.disposableUids,...d.economy.exhaustedMergeUids])];
 d.search.pairPipeline={rewardTier:rewardTier(c,level),targetIds:keyTargetsAt(o,c,d,rewardTier(c,level)),desiredPairs,actualPairs:pairs.length,pairIds:pairs,singleIds:ids.filter(id=>count(id)===1),due,round,K:k,requestIds:added,qualityReplacement:replacement,exhaustedMergeUids:d.economy.exhaustedMergeUids,reason:needBuffer?'补充有用或经济对子，再继续找可见碰':'已有对子够用，比较新副本质量，优先兑现并寻找终端'};
 d.explanation.pairPipeline=d.search.pairPipeline;
}
