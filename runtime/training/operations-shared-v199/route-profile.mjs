import {yanPrimary} from '../operations-alliance/yan-primary.mjs';
import {responsibility196} from '../operations-alliance/responsibility-v196.mjs';
// Fixed route intent only. This module never emits a native action or predicts a shop.
// Copy-readiness units are purpose-specific, not combat power / bond headcount.
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from '../operations-alliance/membership.mjs';
import {routeSpec} from '../operations-alliance/routes-v129as.mjs';
import {remaining} from './opportunities.mjs';
import {transferPlan} from '../operations-shared-v77e/late-construction.mjs';
import {aegirTransferPlan} from './aegir-transfer.mjs';
import {chiaveBridgeSlot} from './shop-access.mjs';

export function routeProfile(o,c,options,memory={}) {
  const route=options.route,level=o.own.shop.level,k=options.tempoK,spec=routeSpec(o,options);
  const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
  const records=Object.values(c.chess).filter(r=>!r.isGolden&&(r.visible!==false||r.isDiy)&&!r.isHidden);
  const named=n=>records.find(r=>r.canonicalFullName===n),pieces=n=>all.filter(p=>c.chess[p.id].canonicalFullName===n),has=n=>pieces(n).length>0;
  const available=r=>r&&!o.public.bannedChess?.includes(r.baseId)&&remaining(o,r.baseId)!==0;
  const names=b=>new Set(all.filter(p=>pieceBonds(p,c).includes(b)).map(p=>c.chess[p.id].canonicalFullName));
  const home=names(spec.home),wantedHome=route==='aegir'?3:6;
  // Ownership readiness must include native Harmony. Keep the real names
  // separately for missing-identity requests; Mu and Pith share one wildcard.
  const ownedCounts=memberCounts(o,c,all.map(p=>p.uid));
  const homeCapacity=ownedCounts[spec.home]?.count||0;
  let stage='refine',targetNames=[],tier=level,missing=false,bridge=false,maxLevel=6;
  let repeatNames=[],blockedNames=[],side=[...spec.side],readiness={},buyKeys=spec.keys.filter(x=>x.value>=5).map(x=>x.name);
  const set=(s,ns,t,required=false,b=false)=>{stage=s;targetNames=ns;tier=t;missing=required;bridge=b&&t>level;};
  const lacking=ns=>ns.filter(n=>!has(n));
  const lowBond=(bond,exclude=[],maxTier=2)=>records.filter(r=>r.tier<=maxTier&&r.bonds.includes(bond)&&!exclude.includes(r.canonicalFullName)&&available(r)).map(r=>r.canonicalFullName);
  if(options.inventoryBaseline&&route==='sargon'){
    repeatNames=['莱恩哈特','华法琳','魔王','缇缇','异客'];
    buyKeys=[...repeatNames,'至简','莎草','妮芙'];
    const low=level<3;
    const fourCore=['莱恩哈特','华法琳','魔王'];
    const onThree=level===3&&!fourCore.some(has)&&o.public.round<8;
    set('precision-swift',low||onThree?['至简','莎草','莱恩哈特','华法琳','魔王']:['莱恩哈特','华法琳','魔王','异客'],low||onThree?3:6,true);
    maxLevel=5;
  }else if(options.inventoryBaseline&&route==='yan'){
    const carry=yanPrimary(c.chess);
    repeatNames=['琳琅诗怀雅','小满','夕','溯光星源',carry];
    buyKeys=[...repeatNames,'望','录武官'];
    set('duyaoye-growth',level>=5?['夕','溯光星源',carry]:['琳琅诗怀雅','小满','夕'],level>=5?6:5,true);
    maxLevel=5;
  }else if(route==='sargon'){
    const starters=['莎草','至简'],units=starters.reduce((sum,n)=>sum+pieces(n).reduce((v,p)=>v+(c.chess[p.id].isGolden?2:1),0),0);
    const required=k<=.3?3:2,late=o.public.round>=7;
    readiness={starterUnits:units,requiredStarterUnits:required,ordinary:1,elite:2,bossStarterOwned:has('至简'),meaning:'readiness only; no gold combat multiplier'};
    repeatNames=['莎草','至简','缇缇','莱恩哈特'];
    buyKeys=buyKeys.filter(n=>!['华法琳','魔王','妮芙','引星棘刺','塞雷娅'].includes(n));
    if(has('缇缇'))buyKeys.push('魔王');
    if(has('魔王')||has('莱恩哈特'))buyKeys.push('华法琳');
    if(k>.3)buyKeys.push('妮芙','引星棘刺','塞雷娅');
    const steadNames=names('steadShip').size,frontGold=all.filter(p=>c.chess[p.id].isGolden&&(pieceBonds(p,c).includes(spec.home)||pieceBonds(p,c).includes('steadShip'))).length;
    const coverReady=homeCapacity>=3&&units>=2&&(options.sargonBranches204?(names('deputShip').size>=2||steadNames>=3||units>=3):steadNames>=3);
    const usefulPairs=new Set(all.filter(p=>!c.chess[p.id].isGolden&&(pieceBonds(p,c).includes(spec.home)||pieceBonds(p,c).includes('steadShip'))&&all.filter(q=>q.id===p.id).length>=2).map(p=>p.id)).size;
    const duty197=responsibility196(o,options);const leaveCover=o.public.round>duty197.end||coverReady&&o.public.round>=duty197.start-1&&(frontGold>=1||usefulPairs>=2);
    readiness.midCover={coverReady,steadNames,frontGold,usefulPairs,leaveCover};
    if(k<=.3&&level<=3&&!leaveCover){set('mid-cover-three',starters,3,false);maxLevel=3;}
    else if(units<required&&!late)set('starters',starters,3,true);
    else if(k===1&&!options.legacyK1Roster&&(options.sargonBuild??'precision-swift')==='precision-swift'&&
      level<=4&&o.public.round<=10&&!has('莱恩哈特')&&available(named('莱恩哈特'))){
      set('precision-swift-producer',['莱恩哈特'],4,true);maxLevel=4;
      if(!buyKeys.includes('莱恩哈特'))buyKeys.push('莱恩哈特');
    }
    else if(!has('缇缇'))set('titi',['缇缇'],5,false,true);
    else if(!has('佩佩'))set('compass-starter',['佩佩'],6,false,true);
    else if(!has('异客'))set('six-home-terminal',['异客'],6,false,true);
    else set('refine',['佩佩','异客','真言','缇缇'],6);
    readiness.starterDeadlineReleased=late&&units<required;
  }else if(route==='victoria'){
    repeatNames=['薄绿','号角'];
    if(!has('薄绿'))set('mint',['薄绿'],3,true);
    else if(!has('号角')||!has('烛煌'))set('tier5',lacking(['号角','烛煌']),5,false,true);
    else set('refine',['薄绿','号角','烛煌','维娜·维多利亚','焰影苇草'],6,false,true);
  }else if(route==='yan'){
    const round=o.public.round,swires=pieces('琳琅诗怀雅').length;
    // Five-tier rolling preserves cheap transactions; six-tier producers are
    // obtained through five-tier merges, not an automatic expensive upgrade.
    maxLevel=5;
    repeatNames=['小满','夕','琳琅诗怀雅','溯光星源'];
    // Xiaoman is useful, never a forced lower-shop stop. First Swire is an
    // economy milestone with an expiry: the dragon requires a tier-five card.
    if(level<3)set('economy-three',['琳琅诗怀雅'],3,true);
    else if(options.yanThreeAccumulation==='two-swire'&&level===3&&round<7&&swires<2)set('economy-repeat',['琳琅诗怀雅'],3,true);
    else if(!has('夕')&&!has('望')&&homeCapacity<6)set('first-five',['夕','望','录武官','烛煌'],5,false,true);
    else if(homeCapacity<6){
      const missing=records.filter(r=>r.bonds.includes(spec.home)&&!home.has(r.canonicalFullName)&&available(r));
      set('six-home',missing.map(r=>r.canonicalFullName),Math.max(5,Math.min(...missing.map(r=>r.tier),5)),false,true);
    }else if(!has('夕'))set('xi-growth',['夕','望'],5,false,true);
    else set('late-growth',['溯光星源','缪尔赛思','余','赤刃明霄陈'],6,false,true);
    blockedNames=['空弦','白面鸮','断崖'];
    if(round>=11)buyKeys=buyKeys.filter(n=>!['伊内丝','寒檀'].includes(n));
    readiness={homeNames:home.size,homeCapacity,harmony:ownedCounts[spec.home]?.harmony||0,swireInstances:swires,firstFive:all.some(p=>pieceBonds(p,c).includes(spec.home)&&c.chess[p.id].tier>=5),homeBuying:options.yanHomeBuying||'broad',swireIncomeFromBench:homeCapacity>=3||names('investShip').size>=3};
  }else if(route==='siracusa'){
    const disciplined=options.inventoryBaseline&&process.env.STRONGHOLD_OPS553==='1';
    if(disciplined)side=side.filter(b=>b!=='swiftShip');
    const lap=named('拉普兰德'),copies=pieces('拉普兰德').reduce((v,p)=>v+(c.chess[p.id].isGolden?(c.config.economy.mergeCountOverrides?.[lap.baseId]||c.config.economy.mergeCount||3):1),0);
    const low=k<.5,target=low?1:8,left=remaining(o,lap.baseId);
    const ordinaryK1=k===1&&!options.legacyK1Roster;
    const relevantHome=r=>ordinaryK1?!o.public.bannedChess?.includes(r.baseId):available(r);
    const lowNames=records.filter(r=>r.bonds.includes(spec.home)&&r.tier<=2&&relevantHome(r)).map(r=>r.canonicalFullName);
    const lowMissing=lacking(lowNames),threeMissing=lacking(ordinaryK1?['忍冬']:['忍冬','伺夜']).filter(n=>available(named(n)));
    const earlyMissing=records.filter(r=>r.tier<=3&&r.bonds.includes(spec.home)&&relevantHome(r)&&!has(r.canonicalFullName)).map(r=>r.canonicalFullName);
    const fourWindow=8;
    readiness={lapplandOrdinaryCopies:copies,target,minimumDepartureCopies:ordinaryK1?null:low?1:5,eliteCountsAs:3,
      publicRemaining:left,lowMissing,threeMissing,...(ordinaryK1?{earlyMissing,fourWindow}:{}),
      meaning:ordinaryK1?'copies may accelerate access; no compulsory copy count':'ordinary-equivalent stock units'};
    repeatNames=['拉普兰德','忍冬','阿罗玛','铃兰'];
    if(ordinaryK1&&pieces('忍冬').some(p=>c.chess[p.id].isGolden)&&!(process.env.STRONGHOLD_OPS556==='1'&&pieces('铃兰').some(p=>c.chess[p.id].isGolden))){
      repeatNames=repeatNames.filter(n=>n!=='忍冬');blockedNames.push('忍冬');
    }
    if(ordinaryK1&&has('琳琅诗怀雅'))blockedNames.push('琳琅诗怀雅');
    if(ordinaryK1&&pieces('铃兰').some(p=>c.chess[p.id].isGolden)){
      repeatNames=repeatNames.filter(n=>n!=='铃兰');blockedNames.push('铃兰');
    }
    const swiftNames=names('swiftShip');
    const swiftEngineReady=has('铃兰')&&has('忍冬')&&swiftNames.size>=2;
    readiness.swiftEngine={suzuran:has('铃兰'),honeysuckle:has('忍冬'),identities:swiftNames.size,ready:swiftEngineReady};
    const earlyFour=ordinaryK1&&earlyMissing.length===0&&copies>=5&&has('锡人')&&has('琳琅诗怀雅');
    const investorWindow=ordinaryK1&&level<=3&&[6,7].includes(o.public.round)&&copies>=5&&
      lowMissing.length===0&&!has('琳琅诗怀雅')&&available(named('琳琅诗怀雅'));
    const thirdVisible=level===3&&chiaveBridgeSlot(o,c)>=0;
    const fiveInvestor=all.some(p=>c.chess[p.id].tier===5&&c.chess[p.id].bonds.includes('investShip'));
    const waitFive=disciplined&&process.env.STRONGHOLD_CHIAVE_T11==='1';
    const leaveFour=waitFive?o.public.round>=11:fiveInvestor&&chiaveBridgeSlot(o,c)<0;
    if(options.inventoryBaseline&&level>=4&&(level>4&&(disciplined||fiveInvestor)||level===4&&leaveFour)){
      const needs=['铃兰','安洁莉娜'].filter(n=>available(named(n))&&(n==='铃兰'?
        pieces(n).length<2&&!pieces(n).some(p=>c.chess[p.id].isGolden):!has(n)));
      set('chiave-five-family',needs,5,false,true);maxLevel=5;
    }else if(options.inventoryBaseline&&(level>=4||o.public.round>=fourWindow||o.public.round>=7&&earlyMissing.length>0&&!investorWindow||thirdVisible)){
      set('chiave-five-merge',['铃兰','忍冬','琳琅诗怀雅'],5,true);maxLevel=4;
    }else if(options.inventoryBaseline&&level<=2&&!investorWindow){
      set('chiave-two-merge',[...lowMissing,'锡人','拉普兰德'],2,true);maxLevel=2;
    }else if(ordinaryK1&&level<4&&(o.public.round>=fourWindow||thirdVisible)){
      const fours=records.filter(r=>r.tier===4&&r.bonds.includes(spec.home)&&available(r));
      set('chiave-four-access',fours.map(r=>r.canonicalFullName),4,true);maxLevel=4;
    }else if(ordinaryK1&&(level===3||o.public.round===7||earlyFour||investorWindow)){
      const needs=['琳琅诗怀雅','忍冬','伺夜'].filter(n=>n==='忍冬'?!blockedNames.includes(n):!has(n));
      set(investorWindow?'chiave-three-investor':'chiave-three-bridge',needs,3,true);maxLevel=3;
    }else if(ordinaryK1&&level<=2){
      set('chiave-two-merge',[...new Set([...lowMissing,...(!has('锡人')?['锡人']:[]),'拉普兰德'])],2,true);maxLevel=2;
    }else if(ordinaryK1){
      const fives=records.filter(r=>r.tier===5&&available(r)&&(r.bonds.includes(spec.home)||r.bonds.includes('investShip')));
      set('chiave-five-merge',fives.map(r=>r.canonicalFullName),5,true);maxLevel=Math.max(level,4);
    }else if(!ordinaryK1&&level<=2&&(low?lowMissing.length:copies<5&&available(lap))){
      set('tier2-lappland',low?lowMissing:['拉普兰德'],2,true);maxLevel=2;
    }else if(level<=3&&threeMissing.length){set('three-home',threeMissing,3,true);maxLevel=3;}
    else if(homeCapacity<6){
      const ns=records.filter(r=>r.bonds.includes(spec.home)&&!home.has(r.canonicalFullName)&&r.tier>=4&&available(r));
      set('six-home',ns.filter(r=>r.tier<=5).map(r=>r.canonicalFullName),5,false,true);maxLevel=4;
    }else if(low)set('late-home',['荒芜拉普兰德'],6,false,true);
    else if(!has('铃兰'))set('suzuran-swift',['铃兰'],5,false,true);
    else if(!low&&!swiftEngineReady){
      // The trigger alone is not a completed production engine. A missing
      // Honey/second Swift identity remains a meaningful tier-five search.
      set('swift-completion',[
        ...(!has('忍冬')?['忍冬']:[]),
        ...(swiftNames.size<2?['莱恩哈特','引星棘刺','妮芙']:[])
      ],5,false,level<5);
      maxLevel=Math.max(5,level);
    }
    else set('late-growth',['荒芜拉普兰德','缪尔赛思'],6,false,true);
    maxLevel=Math.min(maxLevel,5);
    if(level<=2)buyKeys.push('普罗旺斯','德克萨斯');
    readiness.keepLowEconomy=level<=2;
    readiness.homeCapacity=homeCapacity;
  }else if(route==='kazimierz'){
    // Keep V82H's repeatable Fartooth producer in both branches before the
    // terminal arrives. Purchase still needs a useful role/production value.
    repeatNames=k<.5&&options.kazMode!=='indom'?['瑕光','远牙']:['砾','瑕光','远牙'];
    if(k<.5&&options.kazMode!=='indom')buyKeys=buyKeys.filter(n=>n!=='砾');
    // Missing cores reserve a purchasing slot, never supply present combat
    // strength. One outside identity plus Gravel/Blemishine opens its side.
    // Previously one outsider + missing core still requested another outsider.
    const missingIndomMate=[...names('indomShip')].filter(n=>n!=='砾').length<1;
    const missingRaidMate=[...names('raidShip')].filter(n=>n!=='瑕光').length<1;
    const firstGravel=named('砾');
    const starterPartners=lowBond('indomShip',['砾']).filter(n=>!o.own.diyBanned?.includes(named(n)?.baseId));
    const needsOpeningGravel=level<=2&&!o.public.disabledBonds?.includes('indomShip')&&
      (has('砾')||available(firstGravel)&&!o.own.diyBanned?.includes(firstGravel.baseId))&&
      (!has('砾')||missingIndomMate)&&(starterPartners.length>0||!missingIndomMate);
    if((k>=.5||options.kazMode==='indom')&&(!has('砾')||missingIndomMate)){set('gravel-indom',[...(!has('砾')?['砾']:[]),...(missingIndomMate?lowBond('indomShip',['砾']):[])],2,true);maxLevel=2;}
    else if(!has('瑕光')||missingRaidMate){set('blemishine-raid',[...(!has('瑕光')?['瑕光']:[]),...(missingRaidMate?lowBond('raidShip',['瑕光'],3):[])],3,true);maxLevel=3;}
    // Ordinary home identities remain wanted, but cannot veto a useful
    // freeze/upgrade/merge after the actual starter and side engine are ready.
    // Readiness below still records that Kaz itself is not yet active.
    else if(!has('玛恩纳'))set('terminal',['玛恩纳'],5,false,true);
    else {
      const tr=transferPlan(o,c,spec.home,k);
      set('five-refine',['玛恩纳','瑕光','砾','远牙',...(tr.orbs||tr.garments?['史尔特尔','隐德来希']:[])],5);
      maxLevel=Math.max(5,level);repeatNames.push('玛恩纳','远牙');
    }
    if(k>0&&k<.5&&options.kazMode!=='indom'){
      buyKeys.push('斯卡蒂','远牙','灰毫');
      // The overlapping supports are useful when offered, but do not make
      // Skadi, Grey Throat or a third Support an indefinite mandatory search.
      // The actual field is still evaluated and may request a repair.
      if(needsOpeningGravel){set('gravel-indom',[...(!has('砾')?['砾']:[]),...(missingIndomMate?starterPartners:[])],2,true);maxLevel=2;}
      else if(!has('瑕光')){set(level<=2?'low-cover-two':'cover-raid-three',['瑕光'],3,true);maxLevel=Math.max(level,3);}
      else if(!has('玛恩纳')){set('terminal',['玛恩纳'],5,false,true);maxLevel=6;}
      else {
        const tr=transferPlan(o,c,spec.home,k);
        set('five-refine',['玛恩纳','瑕光','砾','远牙',...(tr.orbs||tr.garments?['史尔特尔','隐德来希']:[])],5);
        maxLevel=Math.max(5,level);repeatNames.push('玛恩纳');
      }
    }
    buyKeys.push('缪尔赛思');
    readiness={branch:k<.5&&options.kazMode!=='indom'?'raid-cover':'indom-raid',gravelRequired:needsOpeningGravel||k>=.5||options.kazMode==='indom',gravel:has('砾'),indom:names('indomShip').size>=2,blemishine:has('瑕光'),raid:names('raidShip').size>=2,homeNames:home.size,homeEngineReady:home.size>=3};
  }else if(route==='aegir'&&options.branch==='jessica'){
    const generators=['空弦','断崖','白面鸮'];
    const producing=generators.some(has)&&names('skillfulShip').size>=2;
    side=['skillfulShip'];repeatNames=[...generators,'歌蕾蒂娅','克莱门莎'];
    buyKeys=[...repeatNames,'深巡','幽灵鲨','归溟幽灵鲨','蒂比','斯卡蒂','浊心斯卡蒂','溯光星源','琳琅诗怀雅'];
    const low=generators.slice(0,2).filter(n=>available(named(n))||has(n));
    // Two ordinary names activate Skillful, but their gold copies are still
    // three-shop development targets. Receiving a four-tier reward does not end this stage.
    const gold=n=>pieces(n).some(p=>c.chess[p.id].isGolden);
    const growth=low.filter(n=>available(named(n))&&!gold(n));
    const readyAtNine=producing&&low.some(gold)&&low.every(n=>gold(n)||pieces(n).length>=2);
    const seekTerminal=o.public.round>=10||o.public.round===9&&readyAtNine;
    if(!seekTerminal&&level<=3&&growth.length)set('jessica-skillful',growth,3,true);
    else if(!seekTerminal&&level<=4)set('jessica-four',['歌蕾蒂娅','白面鸮'],4,true);
    else set('jessica-terminal',['克莱门莎'],5,true);
    maxLevel=Math.max(level,tier);
    readiness={producing,skillfulNames:names('skillfulShip').size,goldArchetto:gold('空弦'),goldAyerscarpe:gold('断崖'),readyAtNine};
  }else if(route==='aegir'){
    side=['raidShip',...(k<.5||has('歌蕾蒂娅')?['deputShip']:[])];
    blockedNames=['空弦','断崖'];repeatNames=['幽灵鲨','深巡','克莱门莎','歌蕾蒂娅'];
    if(has('歌蕾蒂娅'))buyKeys.push('白面鸮');
    // Skadi is a preferred overlapping member, not an indefinite low-shop
    // prison. After Shark + three-home capacity, a visible merge or the
    // middle-game deadline lets operations retain/upgrade the merge route.
    // The purchase hook still requests the first Skadi at priority 145.
    const visibleMerge=o.own.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&!c.chess[s.id]?.isGolden&&
      all.filter(x=>x.id===s.id).length+o.own.shop.slots.filter(t=>t&&!t.sold&&t.id===s.id).length>=
      (c.config.economy.mergeCountOverrides?.[s.id]||c.config.economy.mergeCount||3));
    const skadiGateReleased=!has('斯卡蒂')&&has('幽灵鲨')&&level>=3&&homeCapacity>=3&&(visibleMerge||o.public.round>=7);
    const terminal=named('克莱门莎');
    const terminalSlotted=!!terminal&&o.own.diy?.[terminal.baseId]?.charId===terminal.charId&&
      !o.own.diyBanned?.includes(terminal.baseId)&&!o.public.bannedChess?.includes(terminal.baseId);
    const terminalGold=pieces('克莱门莎').some(p=>c.chess[p.id].isGolden);
    if(!has('幽灵鲨')&&level<=2){set('shark-two',['幽灵鲨'],2,true);maxLevel=2;}
    else if(!has('斯卡蒂')&&!skadiGateReleased){set('skadi-three',['斯卡蒂'],3,true);maxLevel=Math.max(level,3);}
    else if(options.pithProducerFour&&level<=4&&!has('歌蕾蒂娅')&&available(named('歌蕾蒂娅'))){
      set('producer-four',['歌蕾蒂娅'],4,true);maxLevel=4;
    }
    else if(level<=3){set('five-home-bridge',['乌尔比安','归溟幽灵鲨'],5,false,true);maxLevel=5;}
    else {
      const six=lacking(['浊心斯卡蒂','缪尔赛思']);
      // The five-tier DIY slot joins the shop at five. The six-tier target keeps
      // the normal four-to-five access path; it never asks for this DIY in a tier-five merge at four.
      if(level>=5&&terminalSlotted&&!terminalGold)set('self-select-terminal',['克莱门莎',...six],6);
      else set('aura-six',six.length?six:['浊心斯卡蒂','缪尔赛思'],6,false,true);
      maxLevel=Math.max(level,5);
    }
    readiness={homeNames:home.size,homeCapacity,shark:has('幽灵鲨'),skadi:has('斯卡蒂'),clementine:has('克莱门莎'),terminalSlotted,terminalGold,gladiiaOptional:true,speedRoute:'raidShip',noActiveSix:true,skadiGateReleased,skadiReleaseEvidence:{visibleMerge,round:o.public.round,homeCapacity},
      nativeSelfSelectAccess:'DIY stock opens at shop five; ordinary six-tier merge targets remain available'};
  }else if(route==='kjerag'){
    repeatNames=['灵知','凛御银灰'];
    if(!has('空弦')||!has('初雪')||!has('耶拉'))set('cold-starter',lacking(['空弦','初雪','耶拉']),3,true);
    else if(!has('灵知'))set('cold-control',['灵知'],4,false,true);
    else if(!has('凛御银灰'))set('sustained-control',['凛御银灰','铃兰'],5,false,true);
    else set('refine',['灵知','凛御银灰','隐德来希','铃兰'],5);
  }else if(route==='laterano'){
    repeatNames=['莫斯提马','圣约送葬人','空弦'];
    if(!has('隐现')&&!has('圣约送葬人'))set('ammo',['隐现'],1,true);
    else if(!has('空弦'))set('speed',['空弦'],3,true);
    else if(!has('莫斯提马'))set('ammo-stacking',['莫斯提马'],4,true,true);
    else if(!has('圣约送葬人'))set('ammo-core',['圣约送葬人'],5,false,true);
    else set('late-damage',['蕾缪安','新约能天使','缇缇'],6,false,true);
    buyKeys.push('隐现','送葬人');
  }else if(route==='mixed'){
    repeatNames=['空弦','白面鸮','缇缇','妮芙'];
    const field=all.filter(p=>o.own.board.some(x=>x.uid===p.uid)),low=field.filter(p=>c.chess[p.id].tier<=2);
    const eliteFraction=low.length?low.filter(p=>c.chess[p.id].isGolden).length/low.length:0;
    const core=all.filter(p=>['缇缇','妮芙','塞雷娅','引星棘刺'].includes(c.chess[p.id].canonicalFullName)).sort((a,b)=>a.uid-b.uid)[0];
    const coreName=core&&c.chess[core.id].canonicalFullName,precision=coreName==='缇缇';
    if(k<=.3&&level<=2&&!(field.length>=5&&eliteFraction>=.6)&&o.public.round<6){
      const output=names('preciShip').size>=names('arcaneShip').size?'preciShip':'arcaneShip';
      set('cover-opening',records.filter(r=>r.tier<=2&&r.bonds.some(b=>['steadShip','deputShip',output].includes(b))).map(r=>r.canonicalFullName),2);
      maxLevel=2;
    }else if(core){
      side=['skillfulShip',precision?'preciShip':'swiftShip'];
      set(precision?'precision-core':'swift-core',precision?['缇缇','魔王','蕾缪安','空弦']:['妮芙','塞雷娅','引星棘刺','莱恩哈特','华法琳'],5,false,level<5);
      buyKeys.push(...targetNames,'白面鸮');
    }else if(level<3)set('three-access',['空弦','断崖'],3,true);
    else set('first-high-core',['缇缇','妮芙','塞雷娅','引星棘刺'],5,false,level<5);
    readiness={starterOwned:['空弦','断崖'].some(has),eliteFraction,firstCore:coreName||null,coreUid:core?.uid||null,starterMandatory:false};
  }else throw Error('Unknown fixed route: '+route);
  if(route==='kazimierz'&&pieces('瑕光').filter(p=>c.chess[p.id].isGolden).length>=2){
    targetNames=targetNames.filter(n=>n!=='瑕光');repeatNames=repeatNames.filter(n=>n!=='瑕光');buyKeys=buyKeys.filter(n=>n!=='瑕光');
    blockedNames=[...new Set([...blockedNames,'瑕光'])];
  }
  const unavailable=targetNames.filter(n=>!available(named(n)));
  let targets=targetNames.map(named).filter(available);
  // Availability is public; use explicitly preferred alternatives rather than
  // rewarding blind refreshes for a card whose remaining count is zero.
  if(!targets.length&&targetNames.length){
    targets=buyKeys.map(named).filter(r=>available(r)&&r.tier<=maxLevel);
    if(targets.length){tier=Math.min(...targets.map(r=>r.tier));stage+=':public-pool-alternative';bridge=tier>level&&!missing;}
  }
  // Removing a depleted low-tier alternative can leave only a higher-tier
  // counter in this stage (e.g. Ines instead of Blemishine). Its access tier
  // must move with the remaining target, not retain an unreachable old tier.
  if(targets.length)tier=Math.max(tier,Math.min(...targets.map(r=>r.tier)));
  if(stage.startsWith('chiave-two-merge'))tier=2;
  if(stage.startsWith('chiave-three-'))tier=3;
  if(stage.startsWith('chiave-four-access'))tier=4;
  if(stage.startsWith('chiave-five-merge'))tier=5;
  if(options.inventoryBaseline&&stage.startsWith('duyaoye-growth'))tier=level>=5?6:5;
  if(options.inventoryBaseline&&stage==='precision-swift')tier=level<3||level===3&&!['莱恩哈特','华法琳','魔王'].some(has)&&o.public.round<8?3:6;
  const specials=o.own.bandId==='band_pepe'?(memory.specialRefreshes||0):o.own.bandId==='band_duyaoy'?Math.max(0,2-(memory.refreshes||0)):0;
  const dualTitiBridge=level===4&&k===1&&!options.legacyK1Roster&&(options.sargonBuild??'precision-swift')==='precision-swift'&&stage==='titi';
  const savePepeRefresh=o.own.bandId==='band_pepe'&&[2,4].includes(level)&&stage!=='precision-swift-producer'&&!dualTitiBridge;
  const specialRefresh=specials?(savePepeRefresh?'save':'use'):'none';
  const spendSpecialBeforeUpgrade=o.own.bandId==='band_pepe'&&specials>0&&[3,5].includes(level);
  const directSpecialAccess=route==='yan'&&o.own.bandId==='band_duyaoy'&&[3,5].includes(tier)&&
    (level<3||options.yanFiveAccess==='direct'||level>=4&&options.yanFiveAccess!=='merge');
  // A soft access milestone need not prohibit leaving the previous shop,
  // but after reaching its pool it is still an actual missing core. Do not
  // silently turn first-five/Titi into optional refinement and merge-six.
  const arrivedCore=['sargon','yan'].includes(route)&&
    ['titi','compass-starter','six-home-terminal','first-five','xi-growth','six-home'].includes(stage)&&
    targets.some(r=>r.tier<=level&&!has(r.canonicalFullName));
  return {stage,targetNames,targets,targetTier:Math.min(6,Math.max(level,tier)),primaryMissing:missing,bridgeMode:bridge,directSpecialAccess,
    phase:!targets.length?'done':missing||arrivedCore?'seek-key':bridge?'build-bridge':'refine',maxLevel,repeatNames,blockedNames,buyKeys,side,
    homeId:spec.home,transfer:route==='kazimierz'?transferPlan(o,c,spec.home,k):route==='aegir'?aegirTransferPlan(o,c):null,homeGoal:wantedHome,
    phoneSideIds:route==='kazimierz'&&readiness.branch==='raid-cover'&&(memory.construction?.released||o.public.round>9)?['raidShip']:side,
    readiness,unavailable,specialRefresh,spendSpecialBeforeUpgrade,
    refreshPriority:o.own.bandId==='band_chiave'?'chiave-family-access':'key-search',
    chiave: o.own.bandId==='band_chiave'?{manualRefreshes:memory.totalRefreshes||0,nextTriggerIn:6-(memory.totalRefreshes||0)%6,roundTriggers:memory.chiaveRoundTriggers||0,cap:2}:null};
}
