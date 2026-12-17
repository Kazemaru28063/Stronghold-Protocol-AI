import {unavailableOnField} from '../operations-alliance/identity.mjs';
import {miraclePlan} from './miracle-investment.mjs';
import {inventoryNeeds,sharedNeeds,roleGold558} from '../operations-alliance/inventory-needs558.mjs';
import {counterKit} from '../operations-cover/counter-plan.mjs';
import {yanPrimary} from '../operations-alliance/yan-primary.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {doubleGravelOpening,kazGravelTarget} from '../operations-alliance/kaz-market-priorities.mjs';
import {completedBlemishineId} from './kaz-phone-goal.mjs';
import {inventoryBossRoster,projectedGoldPlan} from '../operations-alliance/inventory-boss-roster.mjs';
import {settledBossRoster} from '../operations-alliance/terminal-fit560.mjs';
import {sidePlan556} from './secondary-556.mjs';
import {memberCounts,pieceBonds} from '../operations-alliance/membership.mjs';
import {release616} from '../operations-alliance/stock-forecast616.mjs';
import {allocate617,stockPlan617} from '../operations-alliance/stock-obligations617.mjs';
import {adviseSales617} from './seat-advice617.mjs';

export const terminals={
 emperor:['玛恩纳'],pith:['克莱门莎'],jessica:['克莱门莎'],duyaoye:['烛煌'],
 pepe:['异客'],chiave:['荒芜拉普兰德','缄默德克萨斯']
};
// Strict evaluations may reroll an opening using its public ban list only.
// Each group can be filled by any one of its named cards.
const requiredAtOpening={
 emperor:[['砾'],['瑕光'],['玛恩纳']],chiave:[['忍冬'],['铃兰']],
 pepe:[['莱恩哈特'],['华法琳'],['魔王']],duyaoye:[['夕'],['溯光星源'],['烛煌']],
 pith:[['歌蕾蒂娅'],['克莱门莎','浊心斯卡蒂']],jessica:[['歌蕾蒂娅'],['克莱门莎']]
};
export function terminalNames(branch,chess){
 return branch==='duyaoye'?[yanPrimary(chess)]:(terminals[branch]??[]);
}
export function missingBaselineProducers(branch,banned,chess){
 const bans=new Set(banned);
 const available=new Set(Object.values(chess).filter(r=>!r.isGolden&&!r.isHidden&&(r.visible!==false||r.isDiy)&&
  !bans.has(r.baseId)&&!bans.has(r.chessId)).map(r=>r.canonicalFullName??r.name));
 const required=branch==='duyaoye'?[...requiredAtOpening.duyaoye.slice(0,-1),terminalNames(branch,chess)]:(requiredAtOpening[branch]??[]);
 return required.filter(group=>!group.some(name=>available.has(name))).map(group=>group.join('或'));
}
const production={
 duyaoye:['琳琅诗怀雅','小满','夕','溯光星源','望','录武官'],
 pepe:['莱恩哈特','华法琳','魔王'],
 pith:['歌蕾蒂娅','浊心斯卡蒂','瑕光','史尔特尔'],
 jessica:['空弦','断崖','白面鸮','歌蕾蒂娅'],
 chiave:['忍冬','铃兰','拉普兰德','安洁莉娜','阿罗玛','荒芜拉普兰德'],
 emperor:['砾','瑕光','远牙','焰尾']
};
export const productionNames=branch=>production[branch]??[];
const home={emperor:'kazimierzShip',duyaoye:'yanShip',pepe:'sargonShip',pith:'egirShip',jessica:'egirShip',chiave:'siracusaShip'};
const fieldGates={
 emperor:[['indomShip',2],['raidShip',2]],duyaoye:[['skillfulShip',2],['arcaneShip',2]],
 pepe:[['preciShip',3],['swiftShip',2]],chiave:[['swiftShip',2]],pith:[['raidShip',2]],jessica:[['skillfulShip',2]]
};
const contract553=()=>process.env.STRONGHOLD_OPS553==='1';
const gatesFor=branch=>contract553()&&branch==='chiave'?[]:fieldGates[branch]??[];
const investors=['琳琅诗怀雅','锡人'];
export function inventoryPriorities(o,c,branch,options={}){
 const {sargonSupportFallback=false}=options;
 const units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const name=p=>c.chess[p.id].canonicalFullName;
 const groups=new Map(),gold=new Set(),members=new Map();
 for(const p of units){
  const n=name(p);groups.set(n,(groups.get(n)??0)+1);
  if(c.chess[p.id].isGolden)gold.add(n);
  for(const b of pieceBonds(p,c)){if(!members.has(b))members.set(b,new Set());members.get(b).add(n);}
 }
 const revised=process.env.STRONGHOLD_OPERATIONS545==='1';
 const level=o.own.shop.level, boss=o.public.round>=(o.public.bossRound??14);
 const investorAvailable=!(o.public.bannedChess??[]).some(id=>c.chess[id]?.canonicalFullName===investors[0])&&
  !o.public.disabledBonds?.includes('investShip');
 const needs=sharedNeeds()?inventoryNeeds(o,c,branch,units):null;
 // A substitute requested for a missing carry must remain available until
 // the actual carry arrives. An unclaimed reward is not held inventory.
 const backupNeeded=process.env.CARRY588==='1'&&branch==='duyaoye'&&
  !groups.has('赤刃明霄陈')&&o.public.round>=(o.public.bossRound??14)-2;
 if(needs&&backupNeeded&&groups.has('烛煌')){
  const spare=units.filter(u=>name(u)==='烛煌').sort((a,b)=>+!!c.chess[b.id].isGolden-+!!c.chess[a.id].isGolden||a.uid-b.uid)[0];
  needs.protect.add(spare.uid);
 }
 const miracle=needs&&miraclePlan(o,c,units,home[branch],branch);
 for(const uid of miracle?.pin??[])needs.protect.add(uid);
 // The old and new rosters both request another set. State it in the order
 // so the settlement boundary never has to infer a route from an operator.
 const secondHoney=needs?.secondHoney??(process.env.STRONGHOLD_OPS558==='1'&&branch==='chiave'&&inventoryNeeds(o,c,branch,units).secondHoney);
 const sides=gatesFor(branch),end=terminalNames(branch,c.chess);
 const homeGoal=branch==='emperor'?(groups.has('瑕光')&&level>=4?6:3):branch==='duyaoye'?3:
  branch==='pith'||branch==='jessica'?5:branch==='pepe'&&!boss?3:6;
 const goals=[[home[branch],homeGoal],...sides];
 const finalRoles=projectedGoldPlan(o,c,branch,options,
  goals.filter(([b])=>b!=='skillfulShip'||!needs?.aspirationalSkill),end);
 const anchors=new Set([...end,...(production[branch]??[])]);
 if(branch==='duyaoye'&&Number(process.env.SP_REV560)>=20)anchors.add('塞雷娅');
 if(branch==='jessica')anchors.add('浊心斯卡蒂');
 const stock=stockPlan617(o,c,branch,{units,name,needs,goals,finalRoles},anchors);
 if(stock)finalRoles.promote=stock.promotable;
 const rev556=process.env.STRONGHOLD_OPS556==='1';
 const side=rev556?sidePlan556(o,c,branch,units,finalRoles.roster):null;
 const investorNames=members.get('investShip')??new Set();
 const yanCycle=Number(process.env.SP_REV560)>=20&&branch==='duyaoye';
 const claims=stock?.road?o.own.shop.slots.filter(s=>s?.kind==='chess'&&!s.sold&&
    stock.normal.get(c.chess[s.id].baseId)+1===(c.config.economy.mergeCountOverrides?.[s.id]||c.config.economy.mergeCount||3)):[];

 function score(r,reward=false,freePromotion=false){
  const n=r.canonicalFullName,count=groups.get(n)??0,core=production[branch]??[],index=core.indexOf(n);
  // A new ordinary copy can start a fresh cycle even after promotion.
  // These orders use cash on the current page, not speculative sale credit.
  if(!reward&&branch==='duyaoye'&&level>=3){
   const ordinary=units.filter(p=>p.id===r.baseId).length;
   const offer=o.own.shop.slots.find(s=>s&&!s.sold&&s.id===r.baseId);
   const investing=o.own.bonds.some(b=>b.bondId==='investShip'&&b.active);
   const liquid=n==='至简'||n==='诗怀雅'&&investing;
   const local=['惊蛰','星熊','诗怀雅'].includes(n);
   if(offer&&(liquid||local)&&o.own.funds>=offer.price){
    if(ordinary===2&&level>=4)return 138;
    // A spare ordinary can replace the gold identity. Two free spaces
    // cover both the new body and the coin without selling first.
    if(n==='诗怀雅'&&investing&&gold.has(n)&&!boss&&o.own.hand.filter(x=>!x).length>=2&&
      units.some(p=>name(p)===n&&c.chess[p.id].isGolden&&!p.items.length)&&
      !o.own.shop.slots.some(s=>s?.kind==='chess'&&!s.sold&&!groups.has(c.chess[s.id].canonicalFullName)&&
        [...core,...end,'塞雷娅'].includes(c.chess[s.id].canonicalFullName)))return 185;
    if(liquid)return 121;
    if(!boss&&level>=4&&(n!=='诗怀雅'||!gold.has(n))&&
       !claims.some(s=>s.id!==r.baseId&&o.own.funds-offer.price<s.price))return ordinary?116:96;
   }
  }
  if(!reward&&branch==='chiave'&&n==='拉普兰德'&&o.public.round<=11)return 165;
  // Without a primary damage dealer a late alternative is a real demand,
  // above a cheap promotion. It does not compete with the first primary.
  if(backupNeeded&&n==='烛煌'&&!count&&
     (boss||reward||o.own.funds>=r.price))return 188;
  if(needs?.capped(n))return 0;
  if(yanCycle){
   if(!boss&&n==='史尔特尔'&&(members.get('arcaneShip')?.size??0)>=1&&!reward)return 0;
   if((!(Number(process.env.SP_REV560)>=27)||reward)&&boss&&!count&&['华法琳','白面鸮','夜莺','闪灵','纯烬艾雅法拉','流明'].includes(n)&&
      !['塞雷娅','华法琳','白面鸮','夜莺','闪灵','纯烬艾雅法拉','流明'].some(k=>groups.has(k))&&
      (reward||o.own.funds>=r.price))return 144;
   if(boss&&!count&&n==='烛煌'&&(reward||o.own.funds>=r.price))return 153;
   // Count fieldable bodies, not the three base copies represented by a gold.
   if(n==='塞雷娅')return count<2?(count?164:173):!boss&&!gold.has(n)&&level>=5?138:0;
   if(n==='余'&&reward&&!count)return 158;
   if(n==='缪尔赛思'&&!count&&!side?.capped&&!o.public.disabledBonds?.includes('maniShip')&&(reward||!boss)){
    if(investorNames.size>=3)return 180;
    // One converter enables the carry's Arcane option even without the
    // investment multiplier. Keep priority below actual carries and producers.
    if(Number(process.env.SP_REV560)>=23&&!o.public.disabledBonds?.includes('arcaneShip')&&
       !unavailableOnField(o,'arcaneShip'))return 154;
   }
   if(n==='诗怀雅'&&reward&&o.own.bonds.some(b=>b.bondId==='investShip'&&b.active))return 151;
  }
  if(needs?.revealNow&&n==='伊内丝')return count?0:170;
  const focus=Number(process.env.SP_REV560)>=5&&!boss&&!reward&&level>=2;
  // A free reward does not displace paid search. Keep starter pairs, early
  // economy and low-HP field upgrades distinct from an extra late identity.
  const seekingSkill=focus&&branch==='jessica'&&level<=3&&o.own.lp>12&&
    (!groups.has('空弦')||!groups.has('断崖'));
  if(seekingSkill&&n==='琳琅诗怀雅'&&count===1)return 0;
  const intent=needs?.intent;
  if(intent?.complete(n))return n==='琳琅诗怀雅'?115:181;
  if(intent){
   // A distinct fourth identity isn't income unless the card has its own job.
   if(n==='锡人'&&!count&&investorNames.size>=3)return 0;
   if(branch==='chiave'&&n==='拉普兰德'&&gold.has(n)){
    if(intent.amount(n).regular>=2||intent.last)return 142;
    if(!boss&&o.own.shop.level<=2)return 116;
   }
   if(branch==='chiave'&&n==='忍冬'&&gold.has(n)&&intent.last)return 145;
   if(intent.last&&n==='瑕光'&&gold.has(n))return 0;
  }
  if(needs?.needsSuz&&branch==='emperor'&&n==='铃兰'&&(reward||groups.has('焰尾')))return count?142:176;
  const turnover=branch==='duyaoye'&&groups.has('夕')&&groups.has('溯光星源');
  if(rev556){
   if(side.capped&&n==='缪尔赛思')return 0;
   const secondary=side?.priority(r,reward);
   if(secondary)return secondary;
   if(branch==='chiave'&&n==='忍冬'&&gold.has(n)&&!boss&&groups.has('铃兰')&&
      units.filter(u=>name(u)===n&&c.chess[u.id].isGolden).length===1&&
      (gold.has('铃兰')||groups.get('铃兰')>=2))return 166;
   if(r.tier===5&&r.bonds.includes('investShip')&&!o.public.disabledBonds?.includes('investShip')&&
      investorNames.size<3&&!investorNames.has(n)&&
      (!boss||investorNames.size===2||o.public.round<(o.public.hiddenRound??15))&&!end.includes(n)){
    // A distinct third investor pays immediately. Never delay a missing main carry.
    const firstHigh=yanCycle&&Number(process.env.SP_REV560)>=22?176:143;
    return (investorNames.size===2?184:firstHigh)+Number(n==='凛御银灰'&&side?.sheragReady);
   }
  }
  if(revised&&process.env.STRONGHOLD_YAN551==='1'&&turnover&&boss&&
     o.public.round<(o.public.hiddenRound??15)&&n==='焰尾')return 124;
  if(process.env.STRONGHOLD_OPS552==='1'&&(turnover||o.own.bonds?.some(b=>b.bondId==='investShip'&&b.active))){
   if(n==='焰尾')return 124;
   if(n==='诗怀雅'&&!gold.has(n)&&count<2&&(reward||o.own.funds>=r.price&&o.own.hand.some(x=>!x)))return 125;
  }
  if(revised&&!boss){
   const investment=!!o.own.bonds?.some(b=>b.bondId==='investShip'&&b.active);
   if(n==='风笛'&&branch==='emperor'&&(members.get('indomShip')?.size??0)>=2)return 0;
   if(n==='焰尾'&&(turnover||investment&&['duyaoye','chiave'].includes(branch)))return 124;
   if(branch==='duyaoye'&&!gold.has(n)&&count<2){
    if(n==='诗怀雅'&&(reward||o.own.funds>=r.price&&o.own.hand.some(x=>!x)))return 125;
    if(n==='惊蛰'&&level<=3&&!reward)return 145;
   }
  }
  if(contract553()){
   if(branch==='chiave'&&n===investors[0]&&count&&level>=5&&!reward)return 0;
   if(branch==='duyaoye'&&n==='夕')return count?178:220;
   // A new copy pays both Yan and Miracle layers on gain. A finished gold is
   // not an instruction to liquidate the team for another four-coin purchase.
   if(branch==='duyaoye'&&n==='录武官'&&gold.has(n)&&reward&&!boss)return 78;
   if(!rev556&&branch==='emperor'&&!reward&&r.tier===5&&r.bonds.includes('investShip')&&
      !o.public.disabledBonds?.includes('investShip')&&members.get('investShip')?.size===2&&
      !members.get('investShip').has(n))return 135;
  }
  if(end.includes(n)&&!gold.has(n))return 240;
  if(Number(process.env.SP_REV560)>=9&&branch==='duyaoye'&&!boss&&!gold.has(n)){
   const canCopy=groups.has('小满')&&(members.get('yanShip')?.size??0)>=3&&!groups.has('夕')&&!groups.has('溯光星源');
   // A free interim donor has to fit. Leave third-investor and producer priority alone.
   if(reward&&canCopy&&n==='塞雷娅'&&!count)return 131;
   if(reward&&n==='星熊')return 96;
  }
  if(!reward&&branch==='duyaoye'&&n==='诗怀雅'&&count<2)return 0;
  if(branch==='duyaoye'&&n==='塞雷娅')return !gold.has(n)&&count<2&&(groups.has('夕')||groups.has('溯光星源'))?180:0;
  if(branch==='duyaoye'&&n===investors[0]&&o.public.round>10&&count!==1)return 0;
  if(n===investors[0]){
   if(gold.has(n)||count>=3)return 0;
   if(count)return investorAvailable&&!boss?110:0;
   if(branch==='duyaoye'&&level<=3&&o.public.round<=8)return 215;
  }
  if(branch==='chiave'&&n===investors[0]&&!count&&!boss)return 212;
  if(branch==='emperor'&&n==='砾'){
   const {copies,limit}=kazGravelTarget(o,c,units);
   return copies<limit?206:0;
  }
  if(branch==='emperor'&&n==='瑕光')return completedBlemishineId(o,c)?0:190;
  if(branch==='emperor'&&n==='焰尾'&&!boss)return 170;
  // Warfarin or Civilight can already support a field producer while waiting
  // for Leonhardt. Titi is a one-copy fallback, never a shop-level objective.
  if(sargonSupportFallback&&branch==='pepe'&&n==='缇缇'&&!boss&&!count&&!groups.has('莱恩哈特')&&
     (groups.has('华法琳')||groups.has('魔王')))return 180;
  if(index>=0&&!gold.has(n)){
   if(branch==='pepe')return 205-count*5-index;
   if(branch==='pith'&&['瑕光','史尔特尔'].includes(n)&&!count&&['瑕光','史尔特尔'].some(x=>groups.has(x)))return 0;
   return 188-index-Math.min(12,count*3);
  }

  if(finalRoles.promote.has(n)&&!gold.has(n)&&count){
   // A completed member is an actual construction purchase. An unfinished
   // pair is only a preference for operations, not a freeze or credit order.
   if(count>=2)return 138;
   if(reward&&!boss)return 73;
  }
  if(count)return 0;
  const unmet=(b,k)=>r.bonds.includes(b)&&!o.public.disabledBonds?.includes(b)&&(members.get(b)?.size??0)<k;
  let optionalSkill=false;
  for(const [b,k] of sides){
   if(branch==='emperor'&&b==='raidShip'&&(members.get('indomShip')?.size??0)<2)continue;
   const needed=branch==='pepe'&&!boss?(groups.has('莱恩哈特')?2:1):k;
   if(unmet(b,needed)){
    // Pre-starter flexibility is not an active production need. Keep a free
    // credential as a fallback, below an available producer such as Thorns.
    if(branch==='duyaoye'&&b==='skillfulShip'&&!groups.has('溯光星源')&&(focus||freePromotion&&!boss)){
     optionalSkill=true;
     continue;
    }
    if(focus&&branch==='duyaoye'){
     // Before Dusk, only buy a cheap Arcane identity or a productive one.
     if(b==='arcaneShip'&&!groups.has('夕')&&!groups.has('溯光星源')&&
        ((members.get(b)?.size??0)>0||r.tier>1))continue;
    }
    if(seekingSkill&&b==='skillfulShip'&&(members.get(b)?.size??0)>0)continue;
    const productive=['缇缇','至简','莎草','妮芙','安洁莉娜','阿罗玛'].includes(n);
    return (branch==='emperor'&&b==='indomShip'?200:134)+Number(productive)*5;
   }
  }
  if(investorAvailable&&investors.includes(n)&&!boss)return 126;
  if((branch==='emperor'&&!groups.has('砾')||branch==='pepe'&&level<3)&&!reward)return 0;
  if(unmet(home[branch],homeGoal)){
   if(seekingSkill&&(members.get(home[branch])?.size??0)>=3)return 0;
   return 88;
  }
  return reward&&r.tier===5&&investorAvailable&&unmet('investShip',3)?82:reward&&optionalSkill?45:0;
 }
 // Rank promotion alternatives by the next missing role. A second ordinary
 // Suzuran remains useful; Angelina can be found later at shop five.
 function rewardScores(ids,source='merge'){
  const values=new Map(ids.map(id=>[id,score(c.chess[id],true,source==='merge')]));
  if(Number(process.env.SP_REV560)>=18&&branch==='duyaoye'&&!boss&&level>=5){
   for(const id of ids){
    const r=c.chess[id];
    if(r.tier>3||!r.bonds.includes('yanShip'))continue;
    const held=units.filter(p=>!c.chess[p.id].isGolden&&c.chess[p.id].baseId===r.baseId).length;
    if(held)values.set(id,Math.max(values.get(id),held>=2?115:98));
   }
  }
  // The free offer is already public. Construction and the first high investor
  // retain priority. A new Miracle name beats an otherwise blank redemption.
  if(miracle)for(const id of ids){
   const r=c.chess[id],rank=miracle.rank(r);
   const income=source==='merge'?miracle.visionRank(r):0;
   if(income)values.set(id,Math.max(values.get(id),56+income));
   if(source==='merge'&&miracle.partnerRank(r.canonicalFullName))
    values.set(id,Math.max(values.get(id),58+miracle.partnerRank(r.canonicalFullName)));
   if(rank)values.set(id,Math.max(values.get(id),50+rank));
   if(rank&&r.canonicalFullName==='录武官')values.set(id,Math.max(values.get(id),branch==='duyaoye'?70:42));
  }
  const copies=groups.get('铃兰')??0;
  if(revised&&branch==='duyaoye'&&investorAvailable&&(members.get('investShip')?.size??0)<3){
   for(const id of ids){
    const r=c.chess[id];
    if(r.canonicalFullName==='夕')values.set(id,260);
    else if(r.tier===5&&r.bonds.includes('investShip')&&!groups.has(r.canonicalFullName))
     values.set(id,250);
   }
   return values;
  }
  if(branch==='emperor'&&source==='merge'&&investorNames.size===2&&!o.public.disabledBonds?.includes('investShip')){
   for(const id of ids){
    const r=c.chess[id];
    if(r.tier===5&&r.bonds.includes('investShip')&&!investorNames.has(r.canonicalFullName))values.set(id,200);
   }
  }
  if(branch!=='chiave')return values;
  const investorCount=members.get('investShip')?.size??0;
  const firstFiveInvestor=!o.public.disabledBonds?.includes('investShip')&&
   investorCount<3&&(investorAvailable||investorCount===2)&&!units.some(p=>{
   const held=c.chess[p.id];return held.tier===5&&held.bonds.includes('investShip');
  });
  for(const id of ids){
   const r=c.chess[id];
   if(firstFiveInvestor&&r.tier===5&&r.bonds.includes('investShip')&&!groups.has(r.canonicalFullName)){
    // An available third investor takes precedence over a duplicate producer.
    values.set(id,Math.max(values.get(id),contract553()&&r.canonicalFullName==='凛御银灰'?189:186));
   }else if(r.canonicalFullName==='铃兰'&&copies>=2&&!gold.has('铃兰')){
    const angelina=ids.find(other=>c.chess[other].canonicalFullName==='安洁莉娜');
    if(angelina&&values.get(angelina)>0)values.set(id,Math.min(values.get(id),values.get(angelina)-0.5));
   }
  }
  return values;
 }
 return {score,rewardScores,units,gold,groups,name,homeGoal,side,needs,goals,secondHoney,finalRoles,miracle,stock};
}

export function applyInventoryOrders(o,c,ctx,options){
 const branch=options.branch,d=ctx.demand,p=inventoryPriorities(o,c,branch,{...options,projectedUids:ctx.best?.selectedUids});
 const orders=new Map();
 for(const s of o.own.shop.slots){
  if(s?.kind!=='chess'||s.sold)continue;
  const r=c.chess[s.id],priority=p.score(r);
  if(!priority)continue;
  const finish=p.needs?.intent?.complete(r.canonicalFullName);
  orders.set(r.baseId,{id:r.baseId,acquire:p.groups.has(r.canonicalFullName)?'repeat':'use',
   purpose:p.needs?.revealNow&&r.canonicalFullName==='伊内丝'?'counter':priority>=180?'key':investors.includes(r.canonicalFullName)?'opening-asset':'side-member',
   ...(p.secondHoney&&r.canonicalFullName==='忍冬'?{additionalGold:true}:{}),
   priority,urgency:priority>=180?'now':'normal',allowDeferredMerge:!finish,
   ...(finish?{completeCurrent:true}:{}),
   ...(branch==='emperor'&&r.canonicalFullName==='砾'&&!p.groups.has('砾')?{startsProduction:true}:{})});
 }
 d.cards=[...orders.values()];d.repair=null;d.holdForStrength=false;
 if(process.env.STRONGHOLD_OPERATIONS545==='1'&&branch==='duyaoye'&&p.groups.get('塞雷娅')>=2&&
    (!(Number(process.env.SP_REV560)>=20)||!p.score(c.chess[p.units.find(u=>p.name(u)==='塞雷娅').id])))
  d.search.investmentBlockedIds=[...new Set([...(d.search.investmentBlockedIds??[]),...p.units.filter(u=>p.name(u)==='塞雷娅').map(u=>c.chess[u.id].baseId)])];
 d.search.tier=ctx.profile.targetTier;d.stageId=options.route+':'+ctx.profile.stage;
 if(branch==='emperor'&&doubleGravelOpening(o,c,p.units))d.search.tier=2;
 if(branch==='duyaoye'||branch==='pepe'||branch==='chiave'){
  // The fixed band preference below is the complete refresh authority for these routes.
  delete d.search.allowPaidRefresh;
  d.search.specialRefresh=ctx.profile.specialRefresh;
  d.search.refreshPriority=ctx.profile.refreshPriority;
 }

 // The shop and free rewards use the same visible-inventory priority.
 ctx.inventoryPriority=p;
 const gear=new Set(['简易通讯机','寻呼模块',...(o.public.round<=9?['见钱眼开玩偶','精打细算玩偶']:[])]);
 for(const [slot,s] of o.own.shop.slots.entries()){
  if(s?.kind!=='item'||s.sold||!gear.has(c.items[s.id]?.name))continue;
  const sameOffer=x=>x.id===s.id&&(x.slot==null||x.slot===slot);
  const old=d.items.find(sameOffer);
  d.items=d.items.filter(x=>!sameOffer(x));
  d.items.push({...old,id:s.id,slot,purpose:old?.purpose??'opening-asset',retain:true,purchaseForLater:true,funding:'commitment',priority:old?.priority??100});
 }
}

export function canCarryPackage(p,c,homeId){
 const bs=pieceBonds(p,c);
 return p.ownerUid==null&&p.zone!=='temp'&&p.items.length<2&&bs.length===1&&bs[0]===homeId&&
  !p.items.some(it=>c.items[it.id]?.canGiveBond||c.items[it.id]?.giveBondId||c.items[it.id]?.name==='商业包装方案');
}

export function baselineSaleSequence(o,c,ctx,options,memory={}){
 const {units,gold,name,homeGoal}=ctx.inventoryPriority,branch=options.branch;
 // Temporary deployment does not convert a bank purchase into protected capital.
 // A real production, identity, investment or five-gold commitment below can.
 const banked=new Set((memory.bankHoldings??[]).map(row=>row.uid));
 const needs=ctx.inventoryPriority.needs;
 const selected=new Set(ctx.best.selectedUids),kept=new Set(needs?.protect??[]);
 const rank=u=>Number(c.chess[u.id].isGolden)*100+Number(selected.has(u.uid))*10+(u.items?.length??0);
 const ranked=units.slice().sort((a,b)=>rank(b)-rank(a)||a.uid-b.uid);
 const end=terminalNames(branch,c.chess);
 const core=new Set([...end,...(production[branch]??[])]);
 if(ctx.inventoryPriority.stock&&branch==='jessica')core.add('浊心斯卡蒂');
 if(branch==='duyaoye'&&(Number(process.env.SP_REV560)>=20||ranked.some(u=>['夕','溯光星源'].includes(name(u)))))core.add('塞雷娅');
 const temps=new Set((memory.openingTemps??[]).filter(x=>x.round<o.public.round&&o.public.round<=3).map(x=>x.uid));
 const flying=o.own.nextEnemies?.some(e=>e.fly);
 const shooters=flying?ranked.filter(u=>counterKit(u,c).primaryAir>0):[];
 // On the road, a full projected field is an estimate of current strength.
 // Lock the production / identity skeleton below, not its interchangeable seats.
 const skeletonOnly=Number(process.env.SP_REV560)>=17&&needs?.road&&o.public.round>3;
 const lastShooter=skeletonOnly&&shooters.length===1?shooters[0].uid:null;
 // A free positional stacker may play this wave without becoming unsellable.
 // Real route cores, sole anti-air and separately protected gates still win.
 const temporary=new Set(ranked.filter(u=>['流明','空弦'].includes(name(u))&&!core.has(name(u))&&
  !u.items?.length&&!(shooters.length===1&&shooters[0].uid===u.uid)).map(u=>u.uid));
 const releasable=u=>temps.has(u.uid)&&!u.items?.length&&!c.chess[u.id].isGolden&&
  ranked.filter(v=>name(v)===name(u)).length===1&&!(shooters.length===1&&shooters[0].uid===u.uid);
 for(const u of ranked){
  const n=name(u);
  const fieldLock=selected.has(u.uid)&&(!skeletonOnly||u.items?.length)&&!banked.has(u.uid)&&!releasable(u)&&!temporary.has(u.uid);
  if(u.uid<0||fieldLock||end.includes(n)&&!gold.has(n))kept.add(u.uid);
  if(core.has(n)&&(!gold.has(n)||c.chess[u.id].isGolden&&!ranked.some(v=>kept.has(v.uid)&&name(v)===n)))kept.add(u.uid);
 }
 for(const [bond,target] of [[home[branch],homeGoal],...gatesFor(branch)]){
  if(unavailableOnField(o,bond)||bond==='skillfulShip'&&needs?.aspirationalSkill)continue;
  const names=new Set(ranked.filter(u=>kept.has(u.uid)&&pieceBonds(u,c).includes(bond)).map(name));
  for(const u of ranked){
   if(names.size>=target)break;
   if(pieceBonds(u,c).includes(bond)&&!names.has(name(u))){kept.add(u.uid);names.add(name(u));}
  }
 }
 if(!unavailableOnField(o,'investShip')){
  const invested=ranked.filter(u=>pieceBonds(u,c).includes('investShip'));
  // Keep the low-tier pair while building the gate, then one representative
  // per distinct investor. Additional names can be liquidated once three stay.
  for(const n of investors){
   const group=invested.filter(u=>name(u)===n);
   if(group.length)kept.add(group[0].uid);
   if(n===investors[0]&&!gold.has(n)&&group.length===2)kept.add(group[1].uid);
  }
  if(process.env.STRONGHOLD_OPS556==='1'&&ctx.inventoryPriority.side?.sheragReady){
   const sp=invested.find(p=>name(p)==='凛御银灰'&&p.zone!=='temp');
   if(sp)kept.add(sp.uid);
  }
  const preserved=new Set(invested.filter(u=>kept.has(u.uid)).map(name));
  for(const u of invested){
   if(preserved.size>=3)break;
   if(!preserved.has(name(u))){kept.add(u.uid);preserved.add(name(u));}
  }
 }
 if(process.env.STRONGHOLD_OPS552==='1'&&branch==='emperor'&&(o.own.bonds?.find(b=>(b.bondId||b.id)==='indomShip')?.layers??0)<200){
  // Gold is one deployable body; preserve a second body while building layers.
  for(const u of ranked.filter(u=>name(u)==='砾').slice(0,2))kept.add(u.uid);
 }
 if(contract553()&&branch==='duyaoye'&&o.public.round<(o.public.bossRound??14)){
  for(const u of ranked)if(name(u)==='夕')kept.add(u.uid);
 }
 // Only exchange a real, unequipped economy duplicate. A visible shop offer
 // cannot replace a currently owned identity until the purchase has settled.
 const redeemGold=new Set();
 if(contract553()&&o.public.round<11){
  for(const u of ranked){
   const n=name(u),r=c.chess[u.id];
   if(u.uid<=0||!r.isGolden||u.items?.length||!r.bonds.includes(home[branch])||core.has(n)||r.tier>2)continue;
   if(n==='普罗旺斯'&&gold.has('普罗旺斯')&&ctx.inventoryPriority.groups.has('铃兰')&&!gold.has('忍冬'))continue;
   const twin=ranked.find(v=>v.uid>0&&name(v)===n&&!c.chess[v.id].isGolden&&v.zone!=='temp');
   if(!twin||!['普罗旺斯','德克萨斯'].includes(n)&&!r.garrisonIds?.some(id=>c.garrisons?.[id]?.eventType==='SERVER_GAIN'))continue;
   kept.add(twin.uid);kept.delete(u.uid);redeemGold.add(u.uid);
  }
 }
 if(process.env.STRONGHOLD_OPS556==='1'){
  const protect=ctx.inventoryPriority.side?.protect??[];
  for(const uid of protect)kept.add(uid);
  if(branch==='chiave'&&gold.has('忍冬')&&ctx.inventoryPriority.groups.has('铃兰')&&
     o.public.round<(o.public.bossRound??14)&&ranked.filter(u=>name(u)==='忍冬'&&c.chess[u.id].isGolden).length===1){
   for(const u of ranked.filter(u=>name(u)==='忍冬'&&!c.chess[u.id].isGolden&&u.zone!=='temp').slice(0,2))kept.add(u.uid);
  }
 }
 // A bridge for a currently inactive production line is liquid before a
 // working gate. Don't release its last partner for an unrelated purchase.
 if(needs?.full&&branch==='emperor'&&needs.road){
  for(const p of ranked)if(name(p)==='砾'&&!needs.protect.has(p.uid)&&!c.chess[p.id].isGolden&&
     !p.items?.length&&!selected.has(p.uid))kept.delete(p.uid);
 }
 const bridgeCash=new Set();
 if(needs?.aspirationalSkill&&ctx.inventoryPriority.groups.has('夕')&&
    o.own.shop.slots.some(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]?.canonicalFullName==='夕')){
  for(const p of ranked)if(name(p)==='格雷伊'&&!p.items?.length&&!c.chess[p.id].isGolden&&
   pieceBonds(p,c).every(b=>b==='skillfulShip')){
   kept.delete(p.uid);bridgeCash.add(p.uid);
  }
 }
 const boss=o.public.round>=(o.public.bossRound??14);
 const elites=ranked.filter(u=>c.chess[u.id].isGolden);
 if(roleGold558()&&(boss||branch!=='duyaoye')){
  const plan=ctx.inventoryPriority.finalRoles;
  for(const n of plan.names){
   const useful=ranked.filter(u=>name(u)===n);
   // Do not let hard gold protection override independent sale reasons.
   if(ctx.inventoryPriority.stock?.road&&!core.has(n)&&!plan.promote.has(n))continue;
   const copies=plan.promote.has(n)&&!gold.has(n)?2:1;
   for(const u of useful.slice(0,copies))kept.add(u.uid);
  }
 }else if(!roleGold558()&&new Set(elites.map(name)).size>=5&&elites.some(u=>!kept.has(u.uid))){
  const atBoss={...o,public:{...o.public,round:Math.max(o.public.round,o.public.bossRound??14)}};
  const final=new Set(inventoryBossRoster(atBoss,c,ctx.best.selectedUids,options));
  const chosenGold=elites.filter(u=>final.has(u.uid));
  if(chosenGold.length>=5)for(const u of chosenGold)kept.add(u.uid);
 }
 const openingSwapUids=[];
 if(['PlanC','StudentC','StudentCReplay'].includes(process.env.OPENING544)){
  for(const u of ranked)if(releasable(u)&&!kept.has(u.uid)){
   openingSwapUids.push(u.uid);
   kept.add(u.uid);
  }
 }
 // A forced grant can overflow even with every sale protected. At BOSS only,
 // consent to cash a spare ordinary copy outside the concrete final lineup.
 let overflowSaleUids=[];
 if(o.public.round>=(o.public.bossRound??14)&&o.own.temp?.some(Boolean)&&o.own.hand?.every(Boolean)){
  const final=new Set(inventoryBossRoster(o,c,ctx.best.selectedUids,options));
  const finalNames=new Set(ranked.filter(u=>final.has(u.uid)).map(name));
  const spare=ranked.filter(u=>['hand','temp'].includes(u.zone)&&!final.has(u.uid)&&!u.items?.length&&!c.chess[u.id].isGolden&&
   ranked.some(v=>v.uid!==u.uid&&name(v)===name(u)));
  spare.sort((a,b)=>Number(end.includes(name(a)))-Number(end.includes(name(b)))||
   Number(finalNames.has(name(a)))-Number(finalNames.has(name(b)))||
   c.chess[a.id].tier-c.chess[b.id].tier||b.uid-a.uid);
  overflowSaleUids=spare.map(u=>u.uid);
 }
 const revised=process.env.STRONGHOLD_OPERATIONS545==='1';
 const terminalOffer=o.own.shop.slots.some(s=>s?.kind==='chess'&&!s.sold&&end.includes(c.chess[s.id]?.canonicalFullName));
 const last=process.env.STRONGHOLD_OPERATIONS546==='1'&&o.public.round>=(o.public.hiddenRound??15);
 if(revised&&boss&&(terminalOffer||last)){
  const final=new Set(inventoryBossRoster(o,c,ctx.best.selectedUids,options));
  for(const u of ranked){
   if(u.uid<=0||u.zone==='board'||u.items?.length||final.has(u.uid)||!last&&(core.has(name(u))&&
      ranked.filter(v=>name(v)===name(u)).length===1||investors.includes(name(u))))continue;
   kept.delete(u.uid);
  }
 }
 // A fallback offer for one missing slot, never cash collateral. The executor
 // consumes it only on an actual blocked purchase, reward, or native overflow.
 const sideGoals=ctx.inventoryPriority.side;
 const liveSide=Number(process.env.SP_REV560)>=4?new Set(sideGoals?.endPlan?.protect??sideGoals?.protect??[]):sideGoals?.endPlan?.protect;
 if(liveSide)for(const uid of liveSide)kept.add(uid);
 const slotFallback=[];
 if(process.env.STRONGHOLD_OVERFLOW557==='1'&&o.own.hand.every(Boolean)){
  const final=boss?inventoryBossRoster(o,c,ctx.best.selectedUids,options):[...selected];
  const field=new Set(final);
  const counts=memberCounts(o,c,final);
  const stock=new Map();
  for(const p of ranked){
   if(c.chess[p.id].isGolden||p.uid<=0)continue;
   const n=name(p);
   if(!stock.has(n))stock.set(n,[]);
   stock.get(n).push(p);
  }
  for(const [n,group] of stock){
   // One candidate per name. No sale which returns equipment to the just freed slot.
   const overflow=process.env.STRONGHOLD_OPS558==='1'&&(o.own.temp.some(Boolean)||o.own.shop.rewardOffer);
   const backing=overflow&&ranked.find(u=>name(u)===n&&c.chess[u.id].isGolden&&u.zone==='board');
   const pick=group.find(u=>['temp','hand'].includes(u.zone)&&!field.has(u.uid)&&!u.items?.length)
     ??(n==='缪尔赛思'?group.find(u=>['temp','hand'].includes(u.zone)&&!u.items?.length):null)
     ??(backing&&!end.includes(n)&&!core.has(n)&&
       (group.find(u=>u.zone==='temp'&&!u.items?.length)??group.find(u=>u.zone==='hand'&&!u.items?.length)));
   if(!pick||liveSide?.has(pick.uid)||needs?.protect.has(pick.uid))continue;
   const bonds=pieceBonds(pick,c);
   if(n==='缪尔赛思'&&field.has(pick.uid)){
    const without=memberCounts(o,c,final.filter(id=>id!==pick.uid));
    if(Object.keys(counts).some(b=>b!=='maniShip'&&counts[b].tier>without[b].tier))continue;
   }
   // Only while clearing a forced overflow. A gold copy can already
   // cover a stored normal's name even though gold cannot be a pair.
   const backed=overflow&&ranked.some(u=>name(u)===n&&c.chess[u.id].isGolden&&u.zone!=='temp');
   const duplicate=group.length>=2||backed;
   const spent=n==='缪尔赛思'&&boss;
   const support=n==='塞雷娅'&&boss&&branch==='chiave';
   // The projected roster may have picked every duplicate. This surplus
   // cannot satisfy any additional name threshold over the deployed gold.
   const excess=backing&&field.has(pick.uid)&&field.has(backing.uid)&&
    !end.includes(n)&&!core.has(n)&&!bonds.includes('investShip');
   if(!spent&&!support&&(!duplicate||field.has(pick.uid)&&!excess))continue;
   // The last copy of an identity, an equipped unit and the active roster are excluded.
   // Preserve partners that give immediate promotion, a core gold or an income engine.
   const bonus=(o.own.shop.slots??[]).some(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]?.baseId===c.chess[pick.id].baseId);
   const cost=excess?180:spent?0:support&&!duplicate?1:10+Number(core.has(n))*50+
    Number(end.includes(n))*60+Number(bonds.includes(home[branch]))*15+
    Number(bonds.includes('investShip'))*10+Number(bonus)*25+c.chess[pick.id].tier;
   slotFallback.push({uid:pick.uid,cost,reason:excess?'领奖或临时区溢出，已上同名金卡，放弃无装备的多余普通牌':spent?'转职已取得，无需调和补档':support&&!duplicate?'结局未入选的辅助':'按碰牌与构筑价值拆最低优先级对子'});
  }
  // The old roster can still contain a second, spent producer. Never
  // grant a standing permission to sell it. A funded, blocked request
  // must be rechecked and the retained copy must already be deployed.
  if(needs?.road&&branch==='emperor'&&needs.full&&(process.env.STRONGHOLD_PAIRED558!=='1'||process.env.STRONGHOLD_CAP_REVIEW558==='1')&&
     ranked.some(u=>name(u)==='砾'&&needs.protect.has(u.uid)&&u.zone==='board')){
   const spare=ranked.find(u=>u.uid>0&&name(u)==='砾'&&!needs.protect.has(u.uid)&&
    !u.items?.length&&!c.chess[u.id].isGolden&&['board','hand'].includes(u.zone));
   if(spare&&!slotFallback.some(row=>row.uid===spare.uid))
    slotFallback.push({uid:spare.uid,replaceOnBoard:spare.zone==='board',cost:3,reason:'实付缺位，不屈已满且场上另留砾，腾出多余的普通砾'});
  }
  if(roleGold558()&&needs?.road){
   // A temporarily fielded gold can have combat value, but receives no
   // blanket protection at capacity if it is outside the actual build.
   const relevant=new Set([home[branch],'investShip',...gatesFor(branch).map(([b])=>b)]);
   for(const u of elites){
    if(!['board','hand'].includes(u.zone)||u.items?.length||needs.protect.has(u.uid)||core.has(name(u))||
       ctx.inventoryPriority.finalRoles.names.has(name(u))||pieceBonds(u,c).some(b=>relevant.has(b)))continue;
    slotFallback.push({uid:u.uid,replaceOnBoard:u.zone==='board',cost:branch==='duyaoye'&&!boss?0.2:42,
     reason:'本次购买缺位，允许释放无装备且不承担构筑职责的闲置金卡'});
   }
  }
  // A visible merge can replace a gold used solely as a fifth name.
  // Authorize this only for the actual third copy, never for a refresh.
  if(!roleGold558()&&needs?.road&&(process.env.STRONGHOLD_PAIRED558!=='1'||process.env.STRONGHOLD_CAP_REVIEW558==='1')&&
     new Set(elites.map(name)).size>=5){
   const relevant=new Set([home[branch],'investShip',...gatesFor(branch).map(([bond])=>bond)]);
   const promote=(o.own.shop.slots??[]).filter(s=>s?.kind==='chess'&&!s.sold&&s.price<=o.own.funds&&
    !gold.has(c.chess[s.id].canonicalFullName)&&stock.get(c.chess[s.id].canonicalFullName)?.length===2&&
    (c.config.economy.mergeCountOverrides?.[c.chess[s.id].baseId]??c.config.economy.mergeCount??3)===3);
   for(const u of elites){
    if(!['board','hand'].includes(u.zone)||field.has(u.uid)||u.items?.length||core.has(name(u))||needs.protect.has(u.uid)||
       pieceBonds(u,c).some(b=>relevant.has(b)))continue;
    if(promote.length)slotFallback.push({uid:u.uid,replaceOnBoard:u.zone==='board',cost:105,onlyFor:promote.map(s=>s.id),
     reason:'可见第三张成金，释放只为凑五绝技保留的非构筑金卡'});
   }
  }
  if(Number(process.env.SP_REV560)>=4){
   for(const p of ranked){
    if(p.zone!=='hand'||p.uid<=0||p.items?.length||field.has(p.uid)||liveSide?.has(p.uid)||
        needs?.protect.has(p.uid)||c.chess[p.id].isGolden||stock.get(name(p))?.length!==1)continue;
    if(!ranked.some(u=>name(u)===name(p)&&field.has(u.uid)&&c.chess[u.id].isGolden))continue;
    if(!boss&&(end.includes(name(p))||core.has(name(p))))continue;
    slotFallback.push({uid:p.uid,cost:4,reason:'实际成交缺位，保留已上场同名金卡，释放无对子普通副本'});
   }
  }
  if(Number(process.env.SP_REV560)>=12&&needs?.road&&ctx.inventoryPriority.finalRoles?.roster?.length){
   // A provisional team can consume an extra home gold which the real field
   // does not need. Prove the replacement on the exact inventory, including
   // all role thresholds and the number of distinct usable golds.
   // Remove the provisional selector's preference before testing an alternative.
   const alternative=projectedGoldPlan(o,c,branch,{...options,projectedUids:undefined},
     ctx.inventoryPriority.goals.filter(([b])=>b!=='skillfulShip'||!needs.aspirationalSkill),end);
   const finalNames=alternative.names;
   const plan=new Set(alternative.roster);
   const targets=new Set([home[branch],'investShip','suntShip',...gatesFor(branch).map(([b])=>b)]);
   for(const u of elites){
    if(u.zone!=='hand'||u.items?.length||needs.protect.has(u.uid)||core.has(name(u))||
       finalNames.has(name(u))||liveSide?.has(u.uid)||!pieceBonds(u,c).includes(home[branch]))continue;
    if(pieceBonds(u,c).includes('investShip'))continue;
    const substitutes=ranked.filter(v=>plan.has(v.uid)&&!field.has(v.uid)&&c.chess[v.id].isGolden&&
     v.zone!=='temp'&&pieceBonds(v,c).includes(home[branch]));
    if(field.has(u.uid)&&!substitutes.some(v=>{
     const after=memberCounts(o,c,final.map(id=>id===u.uid?v.uid:id));
     return [...targets].every(b=>(after[b]?.tier??0)>=(counts[b]?.tier??0));
    }))continue;
    slotFallback.push({uid:u.uid,cost:162,confirmedOnly:true,
     reason:'实际成交缺位，终局无需该本家金卡，替补可保主副档位与绝技'});
   }
  }
  // At capacity an otherwise protected filler can give way to a paid
  // promotion. Preserve the current production gates and every real pair.
  if(!boss&&o.own.shop.level>=4){
   const incoming=new Set(o.own.shop.slots.filter(s=>s?.kind==='chess'&&!s.sold&&s.price<=o.own.funds).map(s=>s.id));
   const thirds=[...incoming].filter(id=>{
    const need=3-ranked.filter(p=>p.id===id).length;
    const shown=o.own.shop.slots.filter(s=>s&&!s.sold&&s.id===id);
    return need>=1&&need<=2&&shown.length>=need&&shown.slice(0,need).reduce((v,s)=>v+s.price,0)<=o.own.funds;
   });
   const income=branch==='duyaoye'?[...incoming].filter(id=>['至简','星熊','惊蛰','诗怀雅'].includes(c.chess[id].canonicalFullName)):[];
   if(thirds.length||income.length)for(const p of ranked){
    const n=name(p),bs=pieceBonds(p,c);
    if(p.uid<=0||p.items?.length||core.has(n)||incoming.has(p.id)||liveSide?.has(p.uid)||needs?.protect.has(p.uid)||
       ctx.inventoryPriority.miracle?.miracleUids.includes(p.uid)||ctx.inventoryPriority.miracle?.visionUids.includes(p.uid)||
       bs.includes('investShip')||ranked.some(v=>p.uid!==v.uid&&p.id===v.id)||slotFallback.some(x=>x.uid===p.uid))continue;
    const unsafe=ctx.inventoryPriority.goals.some(([b,goal])=>{
     if(!bs.includes(b))return false;
     const names=xs=>new Set(xs.filter(v=>pieceBonds(v,c).includes(b)).map(name)).size;
     const have=names(ranked);
     const gate=(c.bonds[b]?.thresholds||[]).filter(k=>k<=goal&&k<=have).at(-1)??0;
     return names(ranked.filter(v=>v.uid!==p.uid))<gate;
    });
    const allowed=!bs.includes(home[branch])&&p.zone==='hand'&&!bs.some(b=>ctx.inventoryPriority.goals.some(([k])=>b===k))
     ?[...new Set([...thirds,...income])]:thirds;
    if(!unsafe&&allowed.length)slotFallback.push({uid:p.uid,replaceOnBoard:p.zone==='board',onlyFor:allowed,confirmedOnly:true,
     cost:4+Number(bs.includes(home[branch]))*4+Number(selected.has(p.uid))*2,reason:'实付时释放非关键单张，保留生产档位与对子'});
   }
  }
  if(liveSide?.size||needs?.protect.size)for(let i=slotFallback.length-1;i>=0;i--)if(liveSide?.has(slotFallback[i].uid)||needs?.protect.has(slotFallback[i].uid))slotFallback.splice(i,1);
  slotFallback.sort((a,b)=>a.cost-b.cost||a.uid-b.uid);
 }
 // A commitment to a frozen promotion can use a single liquid role even
 // while it is on the board. This offer is never ordinary refresh funding.
 let upgradeOffer;
 const shop=o.own.shop;
 if(Number(process.env.SP_REV560)>=7&&shop.level===3&&ctx.profile?.targetTier>=5&&ctx.inventoryPriority?.groups&&
    !boss&&ranked.length>=5&&o.own.lp>12&&!ranked.some(p=>!kept.has(p.uid)&&!p.items?.length)&&
    shop.slots.some(s=>s?.kind==='chess'&&!s.sold&&ranked.filter(p=>p.id===s.id).length===2)){
  const option=ranked.find(p=>p.uid>0&&!p.items?.length&&!c.chess[p.id].isGolden&&
    !liveSide?.has(p.uid)&&!needs?.protect.has(p.uid)&&!core.has(name(p))&&
    ctx.inventoryPriority.groups.get(name(p))===1&&
    !shop.slots.some(s=>s&&!s.sold&&s.id===p.id)&&
    c.chess[p.id].garrisonIds?.some(id=>c.garrisons?.[id]?.eventType==='SERVER_CHESS_SOLD')&&
    !pieceBonds(p,c).some(b=>b===home[branch]||b==='investShip'||o.own.bonds?.some(v=>v.bondId===b&&v.active))&&
    !(flying&&shooters.length===1&&shooters[0].uid===p.uid));
  if(option)upgradeOffer={uid:option.uid,id:option.id,baseId:c.chess[option.id].baseId,order:0,loss:0,canSell:true};
 }
 // Compute the potential after each individual sale, ignoring offers and summons.
 const spentGold=new Set(),blockedSale=new Set();
 const projected=new Set(settledBossRoster(o,c,branch,ctx.inventoryPriority.finalRoles?.roster??[]));
 if(branch==='chiave'){
  const homeUnits=ranked.filter(p=>p.uid>0&&p.zone!=='temp'&&pieceBonds(p,c).includes('siracusaShip'));
  const floor=Math.min(6,new Set(homeUnits.map(name)).size);
  for(const u of homeUnits){
   const others=homeUnits.filter(v=>v!==u);
   if(new Set(others.map(name)).size<floor){
    blockedSale.add(u.uid);kept.add(u.uid);redeemGold.delete(u.uid);continue;
   }
   if(!['普罗旺斯','德克萨斯'].includes(name(u))||liveSide?.has(u.uid))continue;
   if(name(u)==='普罗旺斯'&&gold.has(name(u))&&!gold.has('忍冬')&&ctx.inventoryPriority.groups.has('铃兰'))continue;
   if(c.chess[u.id].isGolden&&(!u.items?.length||u.items.length===1&&c.items[u.items[0].id]?.canGiveBond)){
    kept.delete(u.uid);redeemGold.add(u.uid);
   }
  }
 }
 if(branch==='duyaoye'){
  const plan=projected;
  const banker=ranked.find(u=>c.chess[u.id].isGolden&&name(u)==='琳琅诗怀雅'&&plan.has(u.uid));
  if(banker)kept.add(banker.uid);
  // Don't let an incidental provisional field promotion withdraw a quoted
  // spare after the first sale. Re-check actual gates and the final roster.
  const usableThird=o.own.shop.level>=5&&o.own.shop.slots.some(s=>s&&!s.sold&&c.items[s.id]?.name?.includes('拟态物质'))&&
   ranked.some(p=>!c.chess[p.id].isGolden&&c.chess[p.id].tier>=5&&pieceBonds(p,c).includes('yanShip')&&ranked.some(q=>q!==p&&q.id===p.id));
  if(usableThird&&!boss)for(const u of ranked){
   if(u.zone!=='hand'||plan.has(u.uid)&&c.chess[u.id].isGolden||u.items?.length||core.has(name(u))||needs?.protect.has(u.uid)||liveSide?.has(u.uid)||
     name(u)==='塞雷娅'||!pieceBonds(u,c).includes('yanShip')||ranked.some(p=>p!==u&&name(p)===name(u)))continue;
   const rest=ranked.filter(p=>p!==u);
   if(new Set(rest.filter(p=>pieceBonds(p,c).includes('yanShip')).map(name)).size<3)continue;
   if(pieceBonds(u,c).some(b=>b!=='yanShip'&&o.own.bonds.some(z=>z.bondId===b&&z.active)&&
    new Set(rest.filter(p=>pieceBonds(p,c).includes(b)).map(name)).size<2))continue;
   kept.delete(u.uid);
  }
  if(Number(process.env.SP_REV560)>=20){
   const producers=ranked.filter(p=>name(p)==='塞雷娅').slice(0,2);
   if(!boss)producers.push(...ranked.filter(p=>name(p)==='余').slice(0,1));
   if(!boss&&process.env.CARRY588==='1'&&o.public.round>=(o.public.bossRound??14)-2&&!ranked.some(u=>name(u)==='赤刃明霄陈'))
    producers.push(...ranked.filter(p=>name(p)==='烛煌'&&needs?.protect.has(p.uid)).slice(0,1));
   for(const p of producers){kept.add(p.uid);blockedSale.add(p.uid);}
  }
  if(Number(process.env.SP_REV560)>=20&&boss){
   const anchor=ranked.find(p=>name(p)==='烛煌');
   const heal=!ranked.some(u=>name(u)==='塞雷娅')&&ranked.find(p=>['华法琳','白面鸮','夜莺','闪灵','纯烬艾雅法拉','流明'].includes(name(p)));
   for(const p of [anchor,heal])if(p){kept.add(p.uid);blockedSale.add(p.uid);}
   for(const p of ranked)if(name(p)==='流明'&&p!==heal&&!p.items.length&&!liveSide?.has(p.uid)&&
      !ctx.inventoryPriority.miracle?.pin?.includes?.(p.uid))kept.delete(p.uid);
  }
  const turnoverNames=new Set(['星熊','角峰','惊蛰','诗怀雅']);
  const functional=ranked.filter(u=>!turnoverNames.has(name(u)));
  const homeCount=new Set(functional.filter(p=>pieceBonds(p,c).includes('yanShip')).map(name)).size;
  for(const u of ranked){
   if(name(u)==='塞雷娅'&&ranked.some(p=>['夕','溯光星源'].includes(name(p)))){kept.add(u.uid);blockedSale.add(u.uid);}
   if(!c.chess[u.id].isGolden||u.items?.length||liveSide?.has(u.uid)||Number(process.env.SP_REV560)>=20&&blockedSale.has(u.uid))continue;
   const twin=ranked.find(p=>p!==u&&p.uid>0&&p.zone!=='temp'&&name(p)===name(u)&&!c.chess[p.id].isGolden);
   if(!boss&&twin&&!core.has(name(u))&&pieceBonds(u,c).includes('yanShip')){
    kept.add(twin.uid);kept.delete(u.uid);spentGold.add(u.uid);continue;
   }
   if(!turnoverNames.has(name(u)))continue;
   if(!boss&&ctx.inventoryPriority.miracle?.visionUids.includes(u.uid)&&!twin)continue;
   if(flying&&shooters.includes(u)&&(selected.has(u.uid)||u.zone==='board')){kept.add(u.uid);continue;}
   if(homeCount<3||plan.has(u.uid)&&boss||ranked.length<=(o.own.deployCap??8))continue;
   if(pieceBonds(u,c).some(b=>['arcaneShip','skillfulShip'].includes(b)&&
    new Set(functional.filter(p=>pieceBonds(p,c).includes(b)).map(name)).size<2&&
    o.own.bonds.some(v=>v.bondId===b&&v.active&&v.layers>0)))continue;
   kept.delete(u.uid);spentGold.add(u.uid);
  }
 }
 // A named source may take Harmony's reserve slot only if the actual
 // converted owners plus existing natural members can still reach three.
 if(!boss&&sideGoals?.target&&sideGoals.waiting.length){
  const b=sideGoals.target,vendor=b==='kjeragShip'?'耶拉':'洛洛';
  const natural=new Set(ranked.filter(u=>pieceBonds(u,c).includes(b)&&name(u)!=='缪尔赛思').map(name));
  const owners=sideGoals.waiting.filter(u=>sideGoals.carrier(u)>0&&!natural.has(name(u)));
  const offer=o.own.shop.slots.find(s=>s&&!s.sold&&c.chess[s.id]?.canonicalFullName===vendor&&s.price<=o.own.funds);
  const spare=ranked.find(u=>u.zone==='hand'&&name(u)==='缪尔赛思'&&!u.items?.length&&!c.chess[u.id].isGolden);
  if(offer&&spare&&owners.length&&natural.size>=2)
   slotFallback.push({uid:spare.uid,cost:1,onlyFor:[offer.id],reason:'两名本系角色在库且已有转职承接者，兑现材料时可释放调和'});
 }
  if(last){
  const actual=new Set(inventoryBossRoster(o,c,ctx.best.selectedUids,options));
  for(const u of ranked)if(u.zone==='hand'&&u.items?.length&&!actual.has(u.uid)&&!liveSide?.has(u.uid)&&
     !blockedSale.has(u.uid)&&!core.has(name(u))&&o.own.hand.filter(x=>!x).length+1>=u.items.length)kept.delete(u.uid);
 }
 if(Number(process.env.SP_REV560)>=18&&branch==='duyaoye'&&!boss){
  // Completed, non-essential promotions are liquid. A newly merged tank
  // cannot acquire a new hard lock merely by replacing a projected filler.
  for(const u of ranked){
   if(!kept.has(u.uid)&&!core.has(name(u))&&!u.items?.length&&c.chess[u.id].isGolden&&
      !(Number(process.env.SP_REV560)>=20&&name(u)==='余')&&
      !ctx.inventoryPriority.miracle?.visionUids.includes(u.uid)&&
      !pieceBonds(u,c).includes('investShip'))spentGold.add(u.uid);
  }
 }
 // Ordering only. Never unlock a protected unit just because it is gold.
 const projectedGold=elites.filter(p=>projected.has(p.uid));
 const five=boss&&new Set(projectedGold.map(name)).size>=5&&!unavailableOnField(o,'suntShip');
 for(const p of elites){
  if(five&&projected.has(p.uid)){kept.add(p.uid);spentGold.delete(p.uid);continue;}
  if(kept.has(p.uid)||core.has(name(p))||liveSide?.has(p.uid)||projected.has(p.uid)||p.items?.length||
     pieceBonds(p,c).includes('investShip')||ctx.inventoryPriority.miracle?.pin?.includes(p.uid))continue;
  if(c.chess[p.id].tier<=3&&p.zone==='hand')spentGold.add(p.uid);
 }
 if(lastShooter!=null){kept.add(lastShooter);blockedSale.add(lastShooter);}
 const protection={kept,blocked:blockedSale,core,side:liveSide,spent:spentGold,ranked,redeem:redeemGold,slotFallback};
 const inventory=ctx.inventoryPriority.stock;
 const stock=inventory?allocate617(o,c,ctx,protection):release616(o,c,options,ctx,protection);
 if(stock){
  if(ctx.best.stock616)ctx.best.stock616.releases=stock;
  if(inventory)ctx.best.stock617=stock;
  if(!boss){
   for(const id of stock.pins)blockedSale.add(id);
   if(stock.pins.includes(upgradeOffer?.uid))upgradeOffer=undefined;
   overflowSaleUids=overflowSaleUids.filter(id=>!blockedSale.has(id));
  }
 }
 for(let i=slotFallback.length-1;i>=0;i--)if(blockedSale.has(slotFallback[i].uid))slotFallback.splice(i,1);
 const byUid=new Map((inventory?.cards??[]).map(x=>[x.uid,x]));
 const rows=ranked.map(u=>({uid:u.uid,id:u.id,baseId:c.chess[u.id].baseId,selected:selected.has(u.uid),
  ...(byUid.has(u.uid)?{holding:byUid.get(u.uid).kind}:{}),
  ...(temporary.has(u.uid)&&!kept.has(u.uid)?{temporaryStacker:true}:{}),
  ...(skeletonOnly&&selected.has(u.uid)&&!kept.has(u.uid)?{fieldFiller:true}:{}),
  ...(!boss&&branch==='duyaoye'&&!c.chess[u.id].isGolden&&['诗怀雅','惊蛰','星熊','至简'].includes(name(u))?{reserveForPair:true}:{}),
  ...(spentGold.has(u.uid)?{spentGold:true}:{}),
  canSell:!kept.has(u.uid),economicBody:!kept.has(u.uid),loss:kept.has(u.uid)?1:0}));
 const salePriority=r=>redeemGold.has(r.uid)?-3:
  contract553()&&branch==='chiave'?(c.chess[r.id].canonicalFullName==='野鬃'?-2:c.chess[r.id].canonicalFullName==='灰毫'?-1:0):
  !revised||branch!=='emperor'?0:
  c.chess[r.id].canonicalFullName==='德克萨斯'?-1:c.chess[r.id].canonicalFullName==='砾'?1:0;
 const saleRank=r=>{
   if(inventory?.road&&byUid.get(r.uid)?.pair)return 12;
   // Completed, unused cheap golds have no remaining pair option.
   if(inventory?.road&&spentGold.has(r.uid)&&!byUid.get(r.uid)?.gear&&
      (!r.selected||r.holding==='flex'&&byUid.get(r.uid)?.p.zone==='hand'))return -12;
   if(stock&&spentGold.has(r.uid)&&ranked.some(x=>x.id===r.baseId&&kept.has(x.uid)))return -13;
   if(stock?.soft.includes(r.uid)&&!spentGold.has(r.uid)&&!banked.has(r.uid)&&
      !['格雷伊','普罗旺斯','德克萨斯','至简'].includes(c.chess[r.id].canonicalFullName))return 10;
   if(Number(process.env.SP_REV560)>=20&&branch==='duyaoye'&&r.temporaryStacker)return -11;
   if(spentGold.has(r.uid)){
    // Before the boss, an active fighter still has value when the bench
    // already holds cash. Unused promotions retain first liquidation priority.
    if(!boss&&r.selected&&ranked.some(u=>u.zone==='hand'&&!kept.has(u.uid)&&!u.items?.length&&
       ['德克萨斯','普罗旺斯','格雷伊','至简'].includes(name(u))))return 1;
    return -12;
   }
   if(branch==='duyaoye'&&!boss){
    const card=c.chess[r.id];
    if(!card.isGolden&&ranked.some(p=>p.uid!==r.uid&&p.id===r.id))return 12;
    if(!card.isGolden&&(card.bonds.includes('yanShip')||card.canonicalFullName==='至简'))return 7;
   }
   if(redeemGold.has(r.uid))return -8;
   // Retire an idle income pair before selling a spare producer. Respect
   // all independent locks, equipment, board and promotion obligations.
   if(!boss&&r.holding==='flex'&&!r.selected&&c.chess[r.id].bonds.includes('visiShip')&&
      !ctx.inventoryPriority.miracle?.visionUids.includes(r.uid)&&
      !ranked.some(x=>x.uid!==r.uid&&x.id===r.id))return -3;
   if(boss&&needs){
    const plan=ctx.inventoryPriority.miracle;
    if(c.chess[r.id].bonds.includes('investShip'))return 60;
    if(plan?.miracleUids.includes(r.uid))return 50;
    if(plan?.visionUids.includes(r.uid))return 40;
   }
   if(needs?.intent){
    const n=c.chess[r.id].canonicalFullName;
    const spare=ranked.some(u=>u.uid!==r.uid&&name(u)===n&&kept.has(u.uid));
    if(n==='德克萨斯'&&c.chess[r.id].isGolden&&spare)return -8;
    if(n==='拉普兰德'&&branch==='chiave'&&!boss)return 9;
   }
   if(bridgeCash.has(r.uid)||c.chess[r.id].canonicalFullName==='格雷伊'&&!c.chess[r.id].isGolden)return -4;
   if(inventory?.road&&r.holding==='flex'&&!r.selected&&!byUid.get(r.uid)?.gold&&
      !byUid.get(r.uid)?.finance&&!byUid.get(r.uid)?.gear)return -1;
  if(process.env.STRONGHOLD_OPS556!=='1'||branch!=='chiave')return salePriority(r);
  const p=c.chess[r.id],n=p.canonicalFullName;
  // An old spare with no construction, pair, economic or five-elite use goes first.
  return salePriority(r)+4*Number(core.has(n)||p.bonds.includes(home[branch]))+
   2*Number(!p.isGolden&&ranked.filter(v=>v.id===r.id).length===2)+Number(p.isGolden)+
   3*Number(p.bonds.includes('investShip'));
 };
 // A spare carrier can fund a purchase only when an actual kept unit
 // can receive the returned package. This never authorizes a blind roll.
 const recoverable=new Set();
 for(const p of ranked){
  if(kept.has(p.uid)||!p.items?.length)continue;
  if(p.items.length===1&&c.items[p.items[0].id]?.name==='商业包装方案'){
   if(ranked.some(u=>kept.has(u.uid)&&canCarryPackage(u,c,home[branch]))&&
      (p.zone==='hand'||o.own.hand.some(x=>!x)))recoverable.add(p.uid);
  }else if(last)recoverable.add(p.uid);
 }
 const sales=rows.filter(r=>r.canSell).reverse().sort((a,b)=>saleRank(a)-saleRank(b)||
   Number(a.holding==='core')-Number(b.holding==='core')).map((r,order)=>({...r,
   ...(Number(process.env.SP_REV560)>=2&&boss&&ranked.some(v=>v.uid!==r.uid&&c.chess[v.id].baseId===c.chess[r.id].baseId&&c.chess[v.id].isGolden&&selected.has(v.uid))?{surplusToGold:true}:{}),
   ...(redeemGold.has(r.uid)&&ranked.some(p=>p.uid===r.uid&&p.items?.length===1&&c.items[p.items[0].id]?.canGiveBond)&&
      sideGoals?.target&&ranked.some(p=>!p.items?.length&&sideGoals.carrier(p)>0)?{reclaimConverter:true}:{}),
   ...(recoverable.has(r.uid)?{recoverEquipment:true}:{}),
   // A hidden-boss reserve has no next round. Only release an already
   // sellable bench surplus outside both teams and any visible promotion.
   ...(Number(process.env.SP_REV560)>=21&&last&&branch==='duyaoye'&&!r.selected&&
      !ctx.inventoryPriority.finalRoles?.roster?.includes(r.uid)&&
      ranked.some(p=>p.uid===r.uid&&p.zone==='hand'&&!p.items?.length)&&
      !o.own.shop.slots.some(s=>s&&!s.sold&&s.id===r.id)?{finalCash:true}:{}),
   ...(needs?.intent&&saleRank(r)===-8?{redeemSpareFirst:true}:{}),order,cumulativeLoss:0,reason:'surplus-to-current-and-final-roster'}));
 adviseSales617(o,c,ctx,sales,saleRank);
 return {sales,unitValues:rows,protectedUids:[...kept],upgradeOffer,openingSwapUids,overflowSaleUids,slotFallback};
}
