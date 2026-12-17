import {combatBondDisabled} from '../operations-alliance/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

const visionSources=['圣约送葬人','寒檀'];
const thorn='引星棘刺';
const homeProducers=['录武官','伺夜','安洁莉娜'];
// Reserve identities count. Keep one representative of each required name,
// preferring a producer over a spare third name. Never count a pending grant.
export function miraclePlan(o,c,units,home,branch){
 const road=o.public.round<(o.public.bossRound??14);
 const mira=new Map(),vision=new Map(),native=new Set();
 const enabled=!combatBondDisabled(o,'miraShip'),canSee=!combatBondDisabled(o,'visiShip');
 for(const u of units){
  if(u.zone==='temp')continue;
  const r=c.chess[u.id],b=pieceBonds(u,c),n=r.canonicalFullName;
  const remember=map=>{
   const prev=map.get(n);
   if(!prev||(!c.chess[prev.id].isGolden&&r.isGolden))map.set(n,u);
  };
  if(enabled&&b.includes('miraShip')){
   if(b.includes(home))native.add(n);
   remember(mira);
  }
  if(canSee&&b.includes('visiShip'))remember(vision);
 }
 const cross=mira.has(thorn),local=['duyaoye','chiave'].includes(branch);
 const missing=mira.size===1&&(native.size>0||cross);
 const rank=r=>{
  if(!enabled||!road||!r?.bonds.includes('miraShip')||mira.size>=2||mira.has(r.canonicalFullName))return 0;
  const n=r.canonicalFullName;
  if(n===thorn&&(missing||local))return 6;
  if(r.bonds.includes(home)&&local)return 5;
  if(!missing||(!native.size&&r.price>3))return 0;
  return n==='风丸'?4:n==='能天使'?3:1;
 };
 const present=id=>o.own.bonds.find(b=>(b.bondId??b.id)===id);
 const high=id=>!combatBondDisabled(o,id)&&(present(id)?.layers??0)>=40;
 const fed=high('skillfulShip')||high('raidShip')||present('lateranoShip')?.active;
 const source=visionSources.find(n=>vision.has(n));
 const visionRank=r=>{
  if(!canSee||!road||source||!openWindow||r?.tier!==5||!visionSources.includes(r.canonicalFullName))return 0;
  // Without the attack-speed setup there may be no ammunition trigger.
  // Do not displace a useful free unit for speculative income.
  return r.canonicalFullName==='寒檀'?1:fed?2:0;
 };
 // The discount is latched by the engine. Two identities alone do not produce income.
 // Only reserve the pair when the generator is working or there is a real
 // production gap to fill. Do not convert an incidental reward into a lock.
 const has=n=>units.some(u=>u.zone!=='temp'&&c.chess[u.id]?.canonicalFullName===n);
 const producing=branch==='emperor'?has('砾')&&has('瑕光'):
   branch==='duyaoye'?has('夕')||has('溯光星源'):
   branch==='chiave'?has('忍冬')&&has('铃兰'):
   branch==='jessica'?has('空弦')||has('断崖'):has('歌蕾蒂娅');
 const running=source&&o.own.board.some(u=>c.chess[u.id]?.canonicalFullName===source);
 const openWindow=!producing&&o.public.round+1<(o.public.bossRound??14)&&(present('visiShip')?.layers??0)<150;
 const activePlan=road&&source&&(openWindow||running&&(present('visiShip')?.layers??0)<150)&&
   (source==='寒檀'||fed);
 const waiting=!!activePlan&&vision.size===1;
 const partnerRank=n=>waiting?(n==='伊内丝'?2:n==='诗怀雅'?1:0):0;
 const protect=(map,priority)=>[...map.keys()].sort((a,b)=>priority(b)-priority(a)).slice(0,2).map(n=>map.get(n).uid);
 const miracleUids=missing||mira.size>=2?protect(mira,n=>n===thorn?4:native.has(n)?3:homeProducers.includes(n)?2:1):[];
 const visionUids=activePlan?protect(vision,n=>n===source?3:n==='伊内丝'?2:1):[];
 return {missing,rank,pin:[...miracleUids,...visionUids],active:mira.size>=2,miracleUids,visionUids,visionRank,partnerRank,waiting};
}

// Only the current page, without selling, rolling, or freezing for a partner.
export function optionalOffer(o,c,p,best,branch){
 const plan=p.miracle;
 if(!plan||o.public.round>=(o.public.bossRound??14))return;
 const shop=o.own.shop,early=branch==='duyaoye'&&shop.level<=3&&
   (best.selectedUids.length<5||best.unmetNeeds?.some(n=>['opening-holder','recovery'].includes(n.id)));
 const moreRolls=o.public.round+1<(o.public.bossRound??14)||o.own.funds>=8;
 const choices=[];
 for(const [slot,s] of shop.slots.entries()){
  if(!s||s.sold||s.kind!=='chess'||s.price>o.own.funds)continue;
  const r=c.chess[s.id],n=r.canonicalFullName;
  if(p.groups.has(n))continue;
  const partner=plan.partnerRank(n),combat=early&&n==='风丸';
  const rank=partner?6+partner:moreRolls?plan.rank(r):0;
  if(!combat&&!rank)continue;
  // A first outsider such as Thorns needs its own combat / production
  // justification. A free reward can carry that value, a forced buy cannot.
  if(!partner&&!combat&&!plan.missing&&!r.bonds.includes('yanShip')&&!r.bonds.includes('siracusaShip'))continue;
  const reason=partner?'vision-second':combat?'opening-power':plan.missing?'miracle-second':'miracle-home';
  choices.push({id:r.baseId,slot,price:s.price,rank,reason});
 }
 return choices.sort((a,b)=>b.rank-a.rank||a.price-b.price||a.slot-b.slot)[0];
}

// Operations grants a spare-cash request only after actual upgrade, equipment
// and promotion costs are known. Never mortgage the next level or a visible pair.
export function allowOptionalOffer(o,c,d){
 const row=d.economy.incomeOffer;
 // Swire has a separate low-priority turnover order in Yan. Defer only
 // that order on a direct choice between the two second names.
 const defer=r=>row?.reason==='vision-second'&&c.chess[row.id].canonicalFullName==='伊内丝'&&
  c.chess[r.id]?.canonicalFullName==='诗怀雅'&&r.priority===125&&!r.causesMerge&&!r.currentCore;
 if(!row||d.cards.some(r=>!defer(r)&&(r.acquire!=='pair'||r.pipeline==='visible-completion'))||
    d.items.some(r=>r.retain||r.purchaseForLater)||!o.own.hand.some(p=>!p))return;
 const h=o.own.shop,s=h.slots[row.slot],goal=d.search;
 if(!s||s.sold||s.id!==row.id||s.price!==row.price||h.rewardOffer)return;
 const fee=goal.allowUpgrade&&h.level<goal.maxLevel&&o.own.funds>=h.upgradePrice?h.upgradePrice:0;
 if(o.own.funds-s.price<fee+(d.economy.reserveCash||0))return;
 if(goal.phase==='build-bridge'&&goal.pairPipeline?.actualPairs&&h.frozen)return;
 d.cards=d.cards.filter(r=>r.id!==row.id&&!defer(r));
 d.cards.push({id:row.id,slot:row.slot,price:s.price,acquire:'use',purpose:'side-member',
  funding:'ordinary',urgency:'normal',priority:60,strategicValue:6,strategicUrgency:6,
  pipeline:row.reason});
}
