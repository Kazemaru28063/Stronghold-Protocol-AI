// Public, copy-weighted acquisition routes. No RNG, future shop or battle queries.
import {pairSearch} from './pair-search-v26.mjs';
import {assets} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {normalGroups,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {routeSpec} from './routes-v21.mjs';
import {tieredRewardUtility} from './reward-probability.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export function keyAccess(o,c,plan,options={}){
 const route=plan.route,k=options.tempoK??0,level=o.own.shop.level,spec=routeSpec(o,options);
 const held=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),names=new Set(held.map(p=>c.chess[p.id].canonicalFullName));
 const records=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&!o.public.bannedChess?.includes(r.baseId));
 const exact=o.stockEstimate?.kind==='exact-public',copies=r=>exact?Math.max(0,o.stockEstimate.remainingById[r.baseId]||0):1;
 const member=id=>new Set(held.filter(p=>pieceBonds(p,c).includes(id)).map(p=>c.chess[p.id].canonicalFullName)).size;
 const stages=[],add=(id,ns,tier,complete=ns.some(n=>names.has(n)))=>stages.push({id,names:ns,tier,complete});
 if(route==='sargon'){add('starter',['至简'],3);add('control',['缇缇'],5);add('terminal',['异客','佩佩'],6);}
 if(route==='yan'){add('income',['琳琅诗怀雅'],3);add('growth',['小满'],3);add('six-home',records.filter(r=>r.bonds.includes(spec.home)&&!names.has(r.canonicalFullName)).map(r=>r.canonicalFullName),5,member(spec.home)>=6);add('terminal',['烛煌'],5);add('late-growth',['溯光星源'],6);}
 if(route==='victoria'){add('growth',['薄绿'],3);add('growth-support',['号角'],5);add('terminal',['烛煌'],5);add('late-terminal',['维娜·维多利亚','焰影苇草'],6);}
 if(route==='kjerag'){add('ice-starter',['空弦','隐德来希'],3);add('cold-control',['灵知'],4);add('wind-control',['凛御银灰'],5);}
 if(route==='laterano'){add('ammo',['隐现','圣约送葬人'],1);add('growth-speed',['空弦'],3);add('ammo-growth',['莫斯提马'],4);add('ground-terminal',['圣约送葬人'],5);add('precision',['蕾缪安'],6);}
 if(route==='aegir'){add('terminal',['幽灵鲨','深巡'],3);add('speed',['空弦','白面鸮','断崖','瑕光','伊内丝'],3,member('raidShip')>=2||member('skillfulShip')>=2);add('income',['歌蕾蒂娅'],4);add('recovery',['浊心斯卡蒂'],5);}
 if(route==='kazimierz'){add('gravel',['砾'],2);add('indom',records.filter(r=>r.tier<=2&&r.bonds.includes('indomShip')&&!names.has(r.canonicalFullName)).map(r=>r.canonicalFullName),2,member('indomShip')>=2);add('blemishine',['瑕光'],3);add('raid',records.filter(r=>r.tier<=3&&r.bonds.includes('raidShip')&&!names.has(r.canonicalFullName)).map(r=>r.canonicalFullName),3,member('raidShip')>=2);add('deploy-growth',['远牙'],4);add('terminal',['玛恩纳'],5);}
 if(route==='siracusa'){add('low-family',records.filter(r=>r.tier<=2&&r.bonds.includes(spec.home)&&!names.has(r.canonicalFullName)).map(r=>r.canonicalFullName),2,member(spec.home)>=5);add('six-family',records.filter(r=>r.bonds.includes(spec.home)&&!names.has(r.canonicalFullName)).map(r=>r.canonicalFullName),4,member(spec.home)>=6);add('aroma',['阿罗玛'],4);add('support',['铃兰','安洁莉娜'],5);}
 if(route==='mixed'){add('small-growth',['空弦','断崖'],3);add('precision-growth',['莱恩哈特'],4);add('swift-growth',['引星棘刺'],5);}
 const unavailable=[],pending=stages.filter(s=>!s.complete),stage=pending.find(s=>{s.records=records.filter(r=>s.names.includes(r.canonicalFullName)&&copies(r)>0);if(!s.records.length)unavailable.push(s.id);return s.records.length;});
 const targetRecords=stage?.records||[],slots=l=>c.config.modes[o.public.modeId]?.shopSlots?.[String(l)]?.chess||Math.max(1,o.own.shop.slots.filter(s=>s?.kind==='chess').length);
 const probability=(pool,l)=>{const total=pool.reduce((n,r)=>n+copies(r),0),mass=pool.filter(r=>targetRecords.includes(r)).reduce((n,r)=>n+copies(r),0);return{total,mass,one:total?mass/total:0,shop:total?1-(1-mass/total)**slots(l):0};};
 const pairs=normalGroups(o,c),pairIds=new Set([...pairs].filter(([id,ps])=>ps.length>=1&&c.chess[id]&&(c.chess[id].bonds.includes(spec.home)||spec.keys.some(k=>k.name===c.chess[id].canonicalFullName))).map(([id])=>id));
 const levels=Array.from({length:o.own.shop.maxLevel||6},(_,i)=>{const l=i+1,pool=records.filter(r=>r.tier<=l),ordinary=probability(pool,l),home=probability(pool.filter(r=>r.bonds.includes(spec.home)),l),pairTotal=pool.reduce((n,r)=>n+copies(r),0),pairMass=pool.filter(r=>pairIds.has(r.baseId)).reduce((n,r)=>n+copies(r),0);
  // Native displays do not reserve copies; draws within a shop allow duplicates.
  const directed=o.own.bandId==='band_duyaoy'?1-(1-home.one)*(1-ordinary.one)**Math.max(0,slots(l)-1):o.own.bandId==='band_pepe'?home.shop:ordinary.shop;
  return{level:l,ordinary:ordinary.shop,directed,eligibleCopies:ordinary.total,targetCopies:ordinary.mass,pairHit:pairTotal?1-(1-pairMass/pairTotal)**slots(l):0,aggregateValue:plan.objectives.levels[i]?.value||0};});
 const firstTier=targetRecords.length?Math.min(...targetRecords.map(r=>r.tier)):level;
 let desired=stage?Math.max(firstTier,Math.min(stage.tier,...targetRecords.map(r=>r.tier))):level;
 if(stage&&['six-home','six-family'].includes(stage.id)){
  const owned=new Set(held.filter(p=>pieceBonds(p,c).includes(spec.home)).map(p=>c.chess[p.id].canonicalFullName));
  desired=levels.find(x=>new Set([...owned,...records.filter(r=>r.tier<=x.level&&r.bonds.includes(spec.home)&&copies(r)>0).map(r=>r.canonicalFullName)]).size>=6)?.level||desired;
 }
 const targetLevel=Math.max(level,desired),current=levels[level-1],target=levels[targetLevel-1];
 const price=Math.max(1,...targetRecords.filter(r=>r.tier<=targetLevel).map(r=>baseQuoteUpper({id:r.chessId,price:0},c)));
 const special=plan.specialRefreshes||0,pepe=o.own.bandId==='band_pepe',yan=o.own.bandId==='band_duyaoy';
 const usingDirected=(pepe||yan)&&special>0;
 const targetHit=target?.[usingDirected?'directed':'ordinary']||0;
 const rewardHits=levels.map(({level:l})=>tieredRewardUtility(Array.from({length:l},(_,i)=>records.filter(r=>r.tier===l-i).map(r=>({id:r.baseId,weight:copies(r),value:targetRecords.includes(r)?1:0}))),3));
 const poolHere=records.filter(r=>r.tier<=level),totalHere=poolHere.reduce((n,r)=>n+copies(r),0);
 const mergeSearchChance=clamp([...pairs].filter(([id,ps])=>pairIds.has(id)&&ps.length<3&&c.chess[id].tier<=level).reduce((n,[id,ps])=>{
  const r=c.chess[id],need=3-ps.length;if(copies(r)<need||!totalHere)return n;
  const p=copies(r)/totalHere,draws=slots(level),none=(1-p)**draws,one=draws*p*(1-p)**Math.max(0,draws-1);
  return n+Math.max(0,1-none-(need===2?one:0));
 },0));
 const pairOpportunity=pairSearch(o,c,{records,copies,level,slots:slots(level),rewardHit:rewardHits[Math.min(5,level)],rewardValue:plan.objectives.rewardAccess[Math.min(5,level)]?.value||0,targetHit:targetHit,targetPrice:price,targetLevel,home:spec.home,keys:spec.keys.map(k=>k.name),directedKind:usingDirected?(pepe?'home':'one-home'):'ordinary'});
 const waitingForTier=targetLevel>level,scarce=current.ordinary<.025&&targetLevel===level;
 const pathSpecial=pepe&&(special>0||[2,4,6].some(t=>t>level&&t<=targetLevel))||yan;
 return{route,stage:stage?.id||'refine-existing-roster',names:targetRecords.map(r=>r.canonicalFullName),targetIds:targetRecords.map(r=>r.baseId),targetLevel,firstTier,levels,current,target,price,special,usingDirected,pathSpecial,waitingForTier,scarce,unavailable,
  tokenOpportunityCost:pepe&&usingDirected&&waitingForTier?Math.max(0,(target.directed-current.directed))*(4+4*k):0,
  stopAtTier:!!stage&&targetLevel===level&&targetHit>=.025,preferredTripleTier:Math.min(6,targetLevel),rewardHits,mergeSearchChance,pairOpportunity,stock:exact?'exact-public':'unknown-uniform-proxy',
  scope:'Known key function and public remaining copies; per-shop probability, not guaranteed acquisition or safety'};
}
export function upgradeRouteValue(o,plan,{availableFunds=o.own.funds,merge=false}={}){
 const a=plan.keyAccess;if(!a)return null;
 const l=plan.level,next=Math.min(6,l+1),here=a.current,there=a.levels[next-1],wanted=a.targetLevel;
 const before=here[a.usingDirected?'directed':'ordinary'],after=there[a.usingDirected?'directed':'ordinary'];
 const waiting=Math.max(0,wanted-next),plannedRoll=a.target?.[a.pathSpecial?'directed':'ordinary']||0;
 // One automatic shop plus one affordable planned roll, not an unbounded
 // horizon bonus. A future strategy token is usable only along its real path.
 const hitWithinWindow=1-(1-(a.target?.ordinary||0))*(1-plannedRoll);
 const keyValue=a.rosterOptionValue??12;
 const unlock=wanted>l?(keyValue*hitWithinWindow+2)/Math.sqrt(1+waiting):Math.max(0,after-before)*keyValue;
 const pairLoss=Math.max(0,here.pairHit-there.pairHit)*3,probLoss=Math.max(0,before-after)*10;
 const holdCurrent=a.stopAtTier&&!merge?(2+4*before):0;
 const pairOpportunityCost=!merge&&a.pairOpportunity?.preferPair?Math.min(4,a.pairOpportunity.surplus):0;
 const reserve=a.price+(o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice||1),left=availableFunds-o.own.shop.upgradePrice;
 // A precursor upgrade can pay off across PREPs, but never invent current cash.
 const remaining=Math.max(0,(o.public.bossRound||14)-o.public.round),windowsNeeded=Math.max(1,waiting+(left>=reserve?0:1));
 const deferred=left>=reserve?1:Math.min(1,remaining/windowsNeeded)/(1+.25*windowsNeeded);
 const aggregateDelta=Math.max(-2,Math.min(2,(there.aggregateValue-here.aggregateValue)));
 return{value:unlock*deferred+aggregateDelta-pairLoss-probLoss-holdCurrent-pairOpportunityCost,pairOpportunityCost,unlock,deferred,pairLoss,probLoss,holdCurrent,left,purchaseReserve:reserve,targetLevel:wanted,stage:a.stage,keyValue,hitWithinWindow,pathSpecial:a.pathSpecial,windowsNeeded,
  scope:'Upgrade path opportunity; visible triple evaluated separately; no unconditional higher-tier bonus'};
}
export function refineAcquisitionCandidates(xs,o,c,{best,plan,options}){
 if(!(options.tempoK>0)||!plan.keyAccess)return;
 const a=plan.keyAccess,k=options.tempoK;
 const mergeOptions=xs.filter(x=>(x.upgradeMerge||x.deferredMerge)&&x.value>0),targetIds=new Set(a.targetIds);
 for(const x of xs){
  const f=x.offer||x.replacementOffer;
  if(f&&targetIds.has(c.chess[f.id]?.baseId)){
   const bonus=2+4*k;x.value+=bonus;x.keyAccessReason={bonus,stage:a.stage,reason:'可见牌完成当前阶段关键机制；不因更高本目标略过'};
  }
  if(x.action?.t==='g.levelUp'&&!x.upgradeMerge||x.fundingUpgrade){
   // Prefer a concrete useful triple bridge when one exists, not a blind jump.
   if(mergeOptions.length){x.value-=2;x.tripleOpportunityCost=2;}
  }
  if(x.upgradeMerge||x.deferredMerge){
   const m=x.upgradeMerge||x.deferredMerge,newTier=m.newRewardTier||m.rewardTier,oldTier=x.tempo?.oldRewardTier||Math.min(6,plan.level+1);
   const probabilityGain=(a.rewardHits[newTier-1]||0)-(a.rewardHits[oldTier-1]||0);
   // A higher reward tier can LOSE the current key. Reward that loss negatively,
   // e.g. Pepe's 2->3 triple for Minimalist must compete with 3->4 rewards.
   const bonus=probabilityGain*(a.rosterOptionValue??12)*(.4+.6*k);x.value+=bonus;x.keyRewardBridge={oldTier,newTier,probabilityGain,bonus,contents:'unseen'};
  }
  if(x.action?.t==='g.refresh'&&plan.level<6){
   const pairBonus=(a.pairOpportunity?.surplus||0)*(.4+.6*k);x.value+=pairBonus;x.existingPairSearch={...a.pairOpportunity,bonus:pairBonus};
   const gain=Math.max(0,(a.rewardHits[Math.min(5,plan.level+1)]||0)-(a.rewardHits[plan.level]||0));
   const bonus=a.mergeSearchChance*gain*(3+5*k);x.value+=bonus;x.lowTierMergeSearch={chance:a.mergeSearchChance,rewardHitGain:gain,bonus,scope:'One ordinary shop; holds must still be bought/frozen/upgraded, no guaranteed triple'};
  }
 }
 // Use the final visible acquisition score once. A reroll cannot cheaply erase it.
 const visible=Math.max(0,...xs.filter(x=>x.action?.t==='g.buy'&&(x.offer||x.combo)).map(x=>x.value));
 for(const x of xs.filter(x=>x.action?.t==='g.refresh')){const old=x.tempo?.foregoneVisibleOpportunity||0;x.value+=old-visible;if(x.tempo){x.tempo.risk+=visible-old;x.tempo.foregoneVisibleOpportunity=visible;}}
}
