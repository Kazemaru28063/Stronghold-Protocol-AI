// Fixed route intent only. This module never emits a native action or predicts a shop.
// Copy-readiness units are purpose-specific, not combat power / bond headcount.
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from '../operations-alliance/membership.mjs';
import {routeSpec} from '../operations-alliance/routes-v127s.mjs';
import {remaining} from './opportunities.mjs';
import {transferPlan} from '../operations-shared-v77e/late-construction.mjs';

export function routeProfile(o,c,options,memory={}) {
  const route=options.route,level=o.own.shop.level,k=options.tempoK,spec=routeSpec(o,options);
  const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
  const records=Object.values(c.chess).filter(r=>!r.isGolden&&(r.visible!==false||r.isDiy)&&!r.isHidden);
  const named=n=>records.find(r=>r.canonicalFullName===n),pieces=n=>all.filter(p=>c.chess[p.id].canonicalFullName===n),has=n=>pieces(n).length>0;
  const available=r=>r&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)&&remaining(o,r.baseId)!==0;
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
  const lowBond=(bond,exclude=[])=>records.filter(r=>r.tier<=2&&r.bonds.includes(bond)&&!exclude.includes(r.canonicalFullName)&&available(r)).map(r=>r.canonicalFullName);
  if(route==='sargon'){
    const starters=['莎草','至简'],units=starters.reduce((sum,n)=>sum+pieces(n).reduce((v,p)=>v+(c.chess[p.id].isGolden?2:1),0),0);
    const required=k<=.3?3:2,late=o.public.round>=7;
    readiness={starterUnits:units,requiredStarterUnits:required,ordinary:1,elite:2,bossStarterOwned:has('至简'),meaning:'readiness only; no gold combat multiplier'};
    repeatNames=['莎草','至简','缇缇','莱恩哈特','菲莱','百炼嘉维尔','塞雷娅'];
    // Catalogue usefulness is not unconditional acquisition permission. Ptilopsis
    // remains a real recovery/Assistance candidate through roster evaluation,
    // but only becomes an explicit late support key with the Pepe engine.
    buyKeys=buyKeys.filter(n=>!['华法琳','魔王','妮芙','引星棘刺','塞雷娅','白面鸮'].includes(n));
    if(has('缇缇'))buyKeys.push('魔王');
    if(has('魔王')||has('莱恩哈特'))buyKeys.push('华法琳');
    if(k>.3)buyKeys.push('妮芙','引星棘刺','塞雷娅');
    if(k<=.3&&level>=4){buyKeys.push('塞雷娅','卡涅利安','流明','纯烬艾雅法拉');if(has('佩佩'))buyKeys.push('白面鸮');}
    const steadNames=names('steadShip').size,frontGold=all.filter(p=>c.chess[p.id].isGolden&&(pieceBonds(p,c).includes(spec.home)||pieceBonds(p,c).includes('steadShip'))).length;
    // Home engine + actual recent safety is sufficient; Steadfast is one
    // means of reaching readiness, not a mandatory three-identity objective.
    const coverReady=homeCapacity>=3&&units>=2&&(steadNames>=2||(options.previousOwnLeaks??Infinity)<=3);
    const usefulPairs=new Set(all.filter(p=>!c.chess[p.id].isGolden&&(pieceBonds(p,c).includes(spec.home)||pieceBonds(p,c).includes('steadShip'))&&all.filter(q=>q.id===p.id).length>=2).map(p=>p.id)).size;
    const leaveCover=o.public.round>=10||coverReady&&(o.public.round>=9||o.public.round>=7&&(frontGold>=1||usefulPairs>=2));
    readiness.midCover={coverReady,steadNames,frontGold,usefulPairs,leaveCover};
    if(k<=.3&&level<=3&&!leaveCover){set('mid-cover-three',starters,3,false);maxLevel=3;}
    else if(units<required&&!late)set('starters',starters,3,true);
    else if(!has('缇缇')&&level<5)set('titi',['缇缇'],5,false,true);
    else if(k<=.3&&level>=5&&!has('缇缇')){
      set('late-home-flex',['佩佩','异客','真言'],6,false,true);
      buyKeys.push('缇缇','菲莱','塞雷娅','卡涅利安',...(has('佩佩')?['白面鸮']:[]));
      readiness.titiOptional=true;
    }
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
    const lap=named('拉普兰德'),copies=pieces('拉普兰德').reduce((v,p)=>v+(c.chess[p.id].isGolden?(c.config.economy.mergeCountOverrides?.[lap.baseId]||c.config.economy.mergeCount||3):1),0);
    const target=k<=.3?3:k<1?6:8,deadline=options.lapDeadline??(k<=.3?6:k<1?8:9),left=remaining(o,lap.baseId);
    readiness={lapplandOrdinaryCopies:copies,target,eliteCountsAs:3,publicRemaining:left,deadline,deadlineReleased:o.public.round>=deadline,meaning:'soft production stock, not identity count'};
    repeatNames=['拉普兰德','忍冬','阿罗玛','铃兰'];
    const swiftNames=names('swiftShip');
    const swiftEngineReady=has('铃兰')&&has('忍冬')&&swiftNames.size>=2;
    readiness.swiftEngine={suzuran:has('铃兰'),honeysuckle:has('忍冬'),identities:swiftNames.size,ready:swiftEngineReady};
    const enough=copies>=target||left===0||o.public.round>=deadline;
    if(!enough&&available(lap)){set('tier2-lappland',['拉普兰德'],2,true);maxLevel=2;}
    else if(homeCapacity<6){
      const ns=records.filter(r=>r.bonds.includes(spec.home)&&!home.has(r.canonicalFullName)&&r.tier>=3&&available(r));
      const t=Math.min(...ns.map(r=>r.tier),4);set('six-home',ns.filter(r=>r.tier<=Math.max(4,t)).map(r=>r.canonicalFullName),Math.max(3,t),false,true);
    }else if(!has('铃兰'))set('suzuran-swift',['铃兰','引星棘刺','妮芙','安洁莉娜'],5,false,true);
    else if(options.sirSwiftBeforeSix!==false&&!swiftEngineReady&&o.public.round<12){
      // The trigger alone is not a completed production engine. A missing
      // Honey/second Swift identity remains a meaningful tier-five search.
      set('swift-completion',[
        ...(!has('忍冬')?['忍冬']:[]),
        ...(swiftNames.size<2?['莱恩哈特','引星棘刺','妮芙']:[])
      ],5,false,level<5);
      maxLevel=Math.max(5,level);
    }
    else set('late-growth',['荒芜拉普兰德','缪尔赛思'],6,false,true);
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
    if((k>=.5||options.kazMode==='indom')&&(!has('砾')||missingIndomMate)){set('gravel-indom',[...(!has('砾')?['砾']:[]),...(missingIndomMate?lowBond('indomShip',['砾']):[])],2,true);maxLevel=2;}
    else if(!has('瑕光')||missingRaidMate){set('blemishine-raid',[...(!has('瑕光')?['瑕光']:[]),...(missingRaidMate?lowBond('raidShip',['瑕光']):[])],3,true);maxLevel=3;}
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
      if(!has('瑕光')){set(level<=2?'low-cover-two':'cover-raid-three',['瑕光'],3,true);maxLevel=Math.max(level,3);}
      else if(!has('玛恩纳')){set('terminal',['玛恩纳'],5,false,true);maxLevel=6;}
      else {
        const tr=transferPlan(o,c,spec.home,k);
        set('five-refine',['玛恩纳','瑕光','砾','远牙',...(tr.orbs||tr.garments?['史尔特尔','隐德来希']:[])],5);
        maxLevel=Math.max(5,level);repeatNames.push('玛恩纳');
      }
    }
    buyKeys.push('缪尔赛思');
    readiness={branch:k<.5&&options.kazMode!=='indom'?'raid-cover':'indom-raid',gravelRequired:k>=.5||options.kazMode==='indom',gravel:has('砾'),indom:names('indomShip').size>=2,blemishine:has('瑕光'),raid:names('raidShip').size>=2,homeNames:home.size,homeEngineReady:home.size>=3};
  }else if(route==='aegir'){
    const raidOwned=all.filter(p=>pieceBonds(p,c).includes('raidShip')).length,skillOwned=all.filter(p=>pieceBonds(p,c).includes('skillfulShip')).length;
    const raid=raidOwned>skillOwned||raidOwned===skillOwned&&(has('斯卡蒂')||has('瑕光')||has('伊内丝'));
    side=[raid?'raidShip':'skillfulShip'];
    const support=raid?['瑕光','伊内丝']:['空弦','断崖','白面鸮'];
    blockedNames=raid?['空弦','断崖','白面鸮']:['瑕光']; // 伊内丝 remains an explicit anti-stealth counter.
    repeatNames=['幽灵鲨','深巡','歌蕾蒂娅'];
    if(home.size<3||!has('幽灵鲨')&&!has('深巡'))set('three-home',records.filter(r=>r.bonds.includes(spec.home)&&r.tier<=3&&(!home.has(r.canonicalFullName)||['幽灵鲨','深巡'].includes(r.canonicalFullName))).map(r=>r.canonicalFullName),3,true);
    else if(names(side[0]).size<2)set('speed-support',lacking(support),3,true);
    else if(!has('歌蕾蒂娅'))set('card-engine',['歌蕾蒂娅'],4,false,true);
    else if(!has('归溟幽灵鲨'))set('terminal-support',['归溟幽灵鲨'],5,false,true);
    else if(!has('浊心斯卡蒂'))set('attack-aura',['浊心斯卡蒂'],6,false,true);
    else set('refine',['幽灵鲨','歌蕾蒂娅','归溟幽灵鲨','浊心斯卡蒂',...support],6);
    readiness={homeNames:home.size,terminal:has('幽灵鲨')||has('深巡'),speedRoute:side[0]};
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
  const specials=o.own.bandId==='band_pepe'?(memory.specialRefreshes||0):o.own.bandId==='band_duyaoy'?Math.max(0,2-(memory.refreshes||0)):0;
  const specialRefresh=specials?(o.own.bandId==='band_pepe'&&[2,4].includes(level)?'save':'use'):'none';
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
    homeId:spec.home,transfer:route==='kazimierz'?transferPlan(o,c,spec.home,k):null,homeGoal:wantedHome,
    phoneSideIds:route==='kazimierz'&&readiness.branch==='raid-cover'&&(memory.construction?.released||o.public.round>9)?['raidShip']:side,
    readiness,unavailable,specialRefresh,spendSpecialBeforeUpgrade,
    refreshPriority:o.own.bandId==='band_chiave'?'chiave-family-access':'key-search',
    chiave: o.own.bandId==='band_chiave'?{manualRefreshes:memory.totalRefreshes||0,nextTriggerIn:6-(memory.totalRefreshes||0)%6,roundTriggers:memory.chiaveRoundTriggers||0,cap:2}:null};
}
