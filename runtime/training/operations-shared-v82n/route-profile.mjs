// Fixed route intent only. This module never emits a native action or predicts a shop.
// Copy-readiness units are purpose-specific, not combat power / bond headcount.
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {routeSpec} from '../operations-alliance/routes-v82i.mjs';
import {remaining} from './opportunities.mjs';
import {transferPlan} from '../operations-shared-v77e/late-construction.mjs';

export function routeProfile(o,c,options,memory={}) {
  const route=options.route,level=o.own.shop.level,k=options.tempoK,spec=routeSpec(o,options);
  const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
  const records=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy);
  const named=n=>records.find(r=>r.canonicalFullName===n),pieces=n=>all.filter(p=>c.chess[p.id].canonicalFullName===n),has=n=>pieces(n).length>0;
  const available=r=>r&&!o.public.bannedChess?.includes(r.baseId)&&remaining(o,r.baseId)!==0;
  const names=b=>new Set(all.filter(p=>pieceBonds(p,c).includes(b)).map(p=>c.chess[p.id].canonicalFullName));
  const home=names(spec.home),wantedHome=route==='aegir'?3:6;
  let stage='refine',targetNames=[],tier=level,missing=false,bridge=false,maxLevel=6;
  let repeatNames=[],blockedNames=[],side=[...spec.side],readiness={},buyKeys=spec.keys.filter(x=>x.value>=5).map(x=>x.name);
  const set=(s,ns,t,required=false,b=false)=>{stage=s;targetNames=ns;tier=t;missing=required;bridge=b&&t>level;};
  const lacking=ns=>ns.filter(n=>!has(n));
  const lowBond=(bond,exclude=[],maxTier=2)=>records.filter(r=>r.tier<=maxTier&&r.bonds.includes(bond)&&!exclude.includes(r.canonicalFullName)&&available(r)).map(r=>r.canonicalFullName);
  if(route==='sargon'){
    const starters=['莎草','至简'],units=starters.reduce((sum,n)=>sum+pieces(n).reduce((v,p)=>v+(c.chess[p.id].isGolden?2:1),0),0),required=k<=.3?3:2;
    readiness={starterUnits:units,requiredStarterUnits:required,ordinary:1,elite:2,meaning:'stage readiness only, NOT actual combat power',bossStarterOwned:has('至简')};
    repeatNames=['莎草','至简','缇缇'];
    buyKeys.push('莱恩哈特','蕾缪安');
    if(units<required)set('starters',starters,3,true);
    else if(!has('缇缇'))set('control',['缇缇'],5,false,true);
    else if(home.size<6||!has('异客')&&!has('佩佩'))set('six-home-terminal',['异客','佩佩'],6,false,true);
    else set('refine',['缇缇','异客','蕾缪安','迷迭香'],6);
    // Starters are alternatives; a drained pool is not a reason to grind forever.
    if(units>=2&&targetNames.every(n=>!available(named(n))))set('control',['缇缇'],5,false,true);
  }else if(route==='victoria'){
    repeatNames=['薄绿','号角'];
    if(!has('薄绿'))set('mint',['薄绿'],3,true);
    else if(!has('号角')||!has('烛煌'))set('tier5',lacking(['号角','烛煌']),5,false,true);
    else set('refine',['薄绿','号角','烛煌','维娜·维多利亚','焰影苇草'],6,false,true);
  }else if(route==='yan'){
    repeatNames=['小满','夕','琳琅诗怀雅','溯光星源'];
    if(!has('琳琅诗怀雅')||!has('小满'))set('tier3',lacking(['琳琅诗怀雅','小满']),3,true);
    else if(home.size<6)set('six-home',records.filter(r=>r.bonds.includes(spec.home)&&!home.has(r.canonicalFullName)&&r.tier>=5).map(r=>r.canonicalFullName),5,false,true);
    else if(!has('烛煌'))set('damage',['烛煌'],5,false,true);
    else set('late-growth',['溯光星源','夕','余','缪尔赛思'],6,false,true);
    if(home.size<6)blockedNames=['空弦','白面鸮'];
  }else if(route==='siracusa'){
    const lap=named('拉普兰德'),copies=pieces('拉普兰德').reduce((v,p)=>v+(c.chess[p.id].isGolden?(c.config.economy.mergeCountOverrides?.[lap.baseId]||c.config.economy.mergeCount||3):1),0);
    readiness={lapplandOrdinaryCopies:copies,target:8,eliteCountsAs:3,meaning:'two elite + two ordinary; NOT eight covenant identities'};
    repeatNames=['拉普兰德','忍冬','阿罗玛','铃兰','安洁莉娜'];
    const left=remaining(o,lap.baseId);readiness.publicRemaining=left;readiness.goalAvailable=left===null||copies+left>=8;
    if(copies<8&&available(lap)&&readiness.goalAvailable){set('tier2-lappland',['拉普兰德'],2,true);maxLevel=2;}
    else if(home.size<6){
      const ns=records.filter(r=>r.bonds.includes(spec.home)&&!home.has(r.canonicalFullName)&&r.tier>=3&&available(r));
      const t=Math.min(...ns.map(r=>r.tier),5);set('six-home',ns.filter(r=>r.tier<=t+1).map(r=>r.canonicalFullName),Math.max(3,t),false,true);
    }else if(!has('阿罗玛'))set('sustained-stacking',['阿罗玛','铃兰','安洁莉娜'],4,false,true);
    else set('late-stacking',['铃兰','安洁莉娜','忍冬','阿罗玛','引星棘刺'],5,false,true);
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
  const directSpecialAccess=route==='yan'&&o.own.bandId==='band_duyaoy'&&[3,5,6].includes(tier);
  return {stage,targetNames,targets,targetTier:Math.min(6,Math.max(level,tier)),primaryMissing:missing,bridgeMode:bridge,directSpecialAccess,
    phase:!targets.length?'done':missing?'seek-key':bridge?'build-bridge':'refine',maxLevel,repeatNames,blockedNames,buyKeys,side,
    homeId:spec.home,transfer:route==='kazimierz'?transferPlan(o,c,spec.home,k):null,homeGoal:wantedHome,
    phoneSideIds:route==='kazimierz'&&readiness.branch==='raid-cover'&&(memory.construction?.released||o.public.round>9)?['raidShip']:side,
    readiness,unavailable,specialRefresh,spendSpecialBeforeUpgrade,
    refreshPriority:o.own.bandId==='band_chiave'?'chiave-family-access':'key-search',
    chiave: o.own.bandId==='band_chiave'?{manualRefreshes:memory.totalRefreshes||0,nextTriggerIn:6-(memory.totalRefreshes||0)%6,roundTriggers:memory.chiaveRoundTriggers||0,cap:2}:null};
}
