import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining,visibleTriples} from './opportunities.mjs';

// An explicit, fixed-K strategy milestone. No deadline can silently release it.
// Operations still owns exact funding and the freeze/upgrade/purchase sequence.
export const usesSiracusaFiveGate=(options={})=>options.route==='siracusa'&&(options.tempoK===.6||options.siracusaHighInheritance===true);
export function siracusaFiveReadiness(o,c,options={}){
 if(!usesSiracusaFiveGate(options))return null;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&(r.visible!==false||r.isDiy));
 const named=n=>records.find(r=>r.canonicalFullName===n),held=n=>all.filter(p=>c.chess[p.id].canonicalFullName===n);
 const investors=[...new Set(all.filter(p=>pieceBonds(p,c).includes('investShip')).map(p=>c.chess[p.id].canonicalFullName))];
 const criteria={nymph:held('妮芙').length>0,threeDistinctInvestors:investors.length>=3,suzuran:held('铃兰').length>0,goldenHoneysuckle:held('忍冬').some(p=>c.chess[p.id].isGolden)};
 const visible=r=>o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===r.baseId)||(o.own.shop.rewardOffer?.slots||[]).some(s=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]?.baseId===r.baseId);
 const reachable=r=>r&&(!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)&&remaining(o,r.baseId)!==0||visible(r));
 const investorCandidates=records.filter(r=>r.tier<=5&&r.bonds.includes('investShip')&&!investors.includes(r.canonicalFullName));
 const missingNames=[...(!criteria.nymph?['妮芙']:[]),...(!criteria.suzuran?['铃兰']:[]),...(!criteria.goldenHoneysuckle?['忍冬']:[]),...(!criteria.threeDistinctInvestors?investorCandidates.map(r=>r.canonicalFullName):[])];
 const blocked=[];
 for(const n of ['妮芙','铃兰'])if(!held(n).length&&!reachable(named(n)))blocked.push({name:n,reason:'public-pool-unavailable',remaining:remaining(o,named(n)?.baseId)});
 const honey=named('忍冬'),mergeCount=c.config.economy.mergeCountOverrides?.[honey?.baseId]||c.config.economy.mergeCount||3;
 if(!criteria.goldenHoneysuckle&&held('忍冬').length<mergeCount&&!reachable(honey))blocked.push({name:'金忍冬',reason:'missing-ordinary-copies-unavailable',held:held('忍冬').length,needed:mergeCount});
 if(!criteria.threeDistinctInvestors&&investors.length+investorCandidates.filter(reachable).length<3)blocked.push({name:'三种投资人',reason:'not-enough-publicly-available-distinct-identities',held:investors});
 return {enabled:true,criteria,prerequisitesReady:Object.values(criteria).every(Boolean),investors,missingNames:[...new Set(missingNames)],blocked,status:blocked.length?'blocked-public-pool':Object.values(criteria).every(Boolean)?'await-visible-funded-merge':'assemble-at-four',scope:'Siracusa K=0.6 and explicitly inherited K=1; no round/deadline bypass; unknown future returns are not assumed'};
}
export function applySiracusaFiveProfile(o,c,options,profile){
 const gate=siracusaFiveReadiness(o,c,options);if(!gate)return profile;
 profile.readiness.siracusaFiveGate=gate;
 if(o.own.shop.level<3)return profile;
 const records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&(r.visible!==false||r.isDiy));
 profile.buyKeys=[...new Set([...profile.buyKeys,...gate.missingNames])];
 if(o.own.shop.level===3)return profile;
 // Once the earlier home entry stage has reached shop three, use four-tier
 // merges for the complete five-tier engine. Honey is a lower-tier purchase.
 if(!gate.prerequisitesReady){
  profile.stage='four-engine';profile.targetNames=gate.missingNames;profile.targets=records.filter(r=>gate.missingNames.includes(r.canonicalFullName));
  profile.targetTier=5;profile.primaryMissing=false;profile.bridgeMode=o.own.shop.level<4;profile.phase='build-bridge';profile.maxLevel=Math.max(o.own.shop.level,4);
 }else if(o.own.shop.level===4){
  profile.stage='engine-ready-six-bridge';profile.targetNames=['荒芜拉普兰德','缪尔赛思'];profile.targets=records.filter(r=>profile.targetNames.includes(r.canonicalFullName));
  profile.targetTier=6;profile.primaryMissing=false;profile.bridgeMode=true;profile.phase='build-bridge';profile.maxLevel=5;
 }
 return profile;
}
export function applySiracusaFiveDemand(o,c,d,profile,options){
 const gate=siracusaFiveReadiness(o,c,options);if(!gate)return;
 d.explanation.siracusaFiveGate=gate;
 d.search.siracusaFiveGate={enabled:true,prerequisitesReady:gate.prerequisitesReady,blocked:gate.blocked,requiresVisibleFundedMerge:true};
 if(o.own.shop.level===4){
  d.search.allowUpgrade=false; // only the executor's real freeze/merge path may advance
  d.search.maxLevel=gate.prerequisitesReady?5:4;
  // A committed frozen triple can be bought next PREP. This spends only the
  // current upgrade quote; future income is never counted as cash now.
  d.search.allowDeferredBridgePurchase=options.stageGoals138===true&&gate.prerequisitesReady;
  d.search.phase='build-bridge';d.search.tier=gate.prerequisitesReady?6:5;
  const wanted=new Set(gate.missingNames);
  d.search.targetIds=profile.targets.map(r=>r.baseId);
  d.search.rewardTargetIds=profile.targets.filter(r=>r.tier===d.search.tier).map(r=>r.baseId);
  for(const s of [...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots||[])]){
   const r=c.chess[s?.id];if(!s||s.sold||s.kind!=='chess'||!r||!wanted.has(r.canonicalFullName))continue;
   const old=d.cards.findIndex(x=>x.id===r.baseId);if(old>=0)d.cards.splice(old,1);
   d.cards.push({id:r.baseId,priority:r.canonicalFullName==='铃兰'?165:r.canonicalFullName==='妮芙'?160:150,purpose:'key',acquire:assets(o).some(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r.baseId)?'repeat':'use',urgency:'normal',allowDeferredMerge:true});
  }
 }
 // Do not sell the newly completed engine to finance the upgrade it unlocked.
 const all=assets(o).filter(p=>p.kind==='chess'),keep=[];
 for(const n of ['妮芙','铃兰','忍冬',...gate.investors]){
  const candidates=all.filter(p=>c.chess[p.id]?.canonicalFullName===n).sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden));
  if(n==='忍冬'&&!gate.criteria.goldenHoneysuckle)keep.push(...candidates.map(p=>p.uid));else if(candidates.length)keep.push(candidates[0].uid);
 }
 d.economy.protectedStructureUids=[...new Set([...d.economy.protectedStructureUids,...keep])];
 d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!keep.includes(uid));
}
export function siracusaFiveUpgradeEvidence(o,c,d){
 const gate=d.search.siracusaFiveGate;
 if(!gate?.enabled||o.own.shop.level!==4)return {applies:false,allowed:true};
 if(!gate.prerequisitesReady)return {applies:true,allowed:false,reason:'five-engine-incomplete',blocked:gate.blocked};
 const triples=visibleTriples(o,c,{...d,search:{...d.search,rewardTier:6,tier:6}}).filter(t=>t.bridge&&t.buyTier===5);
 const funded=triples.filter(t=>o.own.funds>=o.own.shop.upgradePrice+t.cost);
 // Native buys require a free hand slot even for the last merging copy.
 // Reserve all intermediate purchase slots; existing capacity services may
 // release authorized reserves before upgrading, never after spending access.
 const freeHand=o.own.hand.filter(p=>!p).length-o.own.temp.filter(Boolean).length;
 const executable=funded.filter(t=>freeHand>=t.need);
 // Partial funding deliberately promises ONLY the upgrade today. It needs
 // no empty purchase slot until next PREP's actual buy; reserving that slot
 // now can veto a legal upgrade merely because a summon is still parked.
 // Fully funded same-PREP purchases retain the strict capacity check above.
 const deferred=!funded.length&&d.explanation?.goal138&&d.search.allowDeferredBridgePurchase&&o.own.shop.frozen&&o.own.funds>=o.own.shop.upgradePrice?triples:[];
 return {applies:true,allowed:executable.length>0||deferred.length>0,reason:executable.length?'visible-merge-and-complete-native-budget':deferred.length?'frozen-visible-merge-upgrade-now-buy-next-prep':funded.length?'merge-purchase-capacity-pending':triples.length?'upgrade-plus-merge-not-yet-funded':'no-visible-merge',freeHand,opportunity:executable[0]||deferred[0]||funded[0]||triples[0]||null};
}
