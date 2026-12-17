// Role/channel estimates from visible cards and locked skills. No Battle,
// Match, future wave, RNG or self-select memory is imported here.
const num=(x,d=0)=>Number.isFinite(x)?x:d;
const active=(counts,id)=>!!counts[id]?.active&&!counts[id]?.disabled;
const names=(ps,c)=>new Set(ps.map(p=>c.chess[p.id].canonicalFullName));
const records=(ps,c)=>ps.map(p=>c.chess[p.id]);
export const isBattleLayerSource=(g,bond)=>g?.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND'
 &&String(g.bbStr?.bond_id||g.bbStr?.bond||'').split(',').includes(bond);

export function castOpportunity(o,c,r,ps=[]){
 const sk=r.skill;if(!sk||!Number.isFinite(sk.spCost))return{expected:0,openingSeconds:null,availability:0};
 const allied=records(ps,c),sp=(r.stats.spRecovery||1)+(allied.some(x=>x.canonicalFullName==='白面鸮')&&sk.spType==='INCREASE_WITH_TIME'?.3:0);
 const targets=o.own.nextEnemies||[],known=targets.length>0,ground=targets.some(e=>!e.fly);
 const hostile=targets.some(e=>num(c.enemies[e.enemyKey]?.stats?.atk)>0);
 let availability=r.dmgType==='heal'?(known?(ground||hostile?.65:.12):.45):known&&!(ground||r.canHitFly)?0:.75;
 // Healing-triggered AUTO skills need a damaged recipient; rate alone is not
 // sufficient. A full-health roster against passive drones cannot fuel them.
 const healingGate=r.dmgType==='heal'&&sk.skillType==='AUTO';
 const attackSec=Math.max(.2,num(r.stats.bat,1.6)*100/Math.max(1,num(r.stats.aspd,100)));
 let rate=Math.max(.1,sp);
 if(/ATTACK/.test(sk.spType))rate=1/attackSec;
 else if(/HIT|DAMAGE/.test(sk.spType))rate=ground?.35:0;
 if(!rate)return{expected:0,openingSeconds:null,availability:0,healingGate};
 const first=sk.spType==='ON_DEPLOY'?0:Math.max(0,sk.spCost-num(sk.initSp))/rate;
 const permanent=/持续时间无限/.test(sk.desc||'')||sk.durationType==='INFINITE';
 const longSkill=num(sk.duration)>=15||sk.durationType==='AMMO';
 const cycle=permanent||sk.spType==='ON_DEPLOY'?Infinity:Math.max(attackSec,sk.spCost/rate+Math.max(0,num(sk.duration)));
 let expected=0;
 for(const [horizon,weight]of [[30,.25],[60,.5],[90,.25]]){
  const n=first>=horizon?0:Math.min(longSkill?2:12,1+Math.floor((horizon-first-.001)/cycle));
  expected+=n*availability*weight;
 }
 return{expected,openingSeconds:first,availability,healingGate,longSkill,
  scope:'30/60/90s bounded contact proxy; long skills at most two casts per window; no exact timing/survival guarantee'};
}

export function developmentChannels(o,c,ps,counts,home){
 const recs=records(ps,c),rows=[];let battleLayers=0,positionSources=0,gifts=0,copiers=0;
 const homeActive=active(counts,home),homeMembers=recs.filter(r=>r.bonds.includes(home)||r.bonds.includes('maniShip')).length;
 const fastHome=recs.filter(r=>r.bonds.includes(home)).map(r=>castOpportunity(o,c,r,ps).expected);
 const waveCount=(o.own.nextEnemies||[]).reduce((s,e)=>s+(e.count||1),0);
 for(let i=0;i<ps.length;i++){
  const r=recs[i],cast=castOpportunity(o,c,r,ps),sources=[];let layers=0;
  for(const id of r.garrisonIds||[]){
   const g=c.garrisons[id];if(!g)continue;
   if(homeActive&&isBattleLayerSource(g,home)){
    const b=g.bb||{};let events=0;
    if(/useskill$/.test(g.effectKey))events=cast.expected;
    else if(/selfkillenemy/.test(g.effectKey))events=Math.min(4,waveCount*.2/Math.max(1,num(b.check_cnt,1)));
    else if(/selfdead/.test(g.effectKey))events=r.subProfessionId==='dollkeeper'?1.5:.5;
    else if(/sleepstun_inrange/.test(g.effectKey))events=Math.min(12,waveCount||6)*Math.min(1,cast.expected);
    const amount=Math.min(num(b.max_add_count_per_battle,Infinity),num(b.bond_add_count)*events);
    layers+=amount;sources.push({id,kind:'battle-layer',events,amount,condition:g.desc});
   }
   if(homeActive&&g.effectKey==='SERVER_ADD_BOND_POSITION'&&homeMembers>0){
    positionSources++;sources.push({id,kind:'position-layer',requires:'legal adjacent home target at the correct PREP event; not yet certified'});
   }
   if(g.effectKey==='SERVER_POOL_CHAR'&&g.bbStr?.pool==='pool_chess_glady'&&ps.length>=3){
    gifts+=num(g.bb.count,1);sources.push({id,kind:'card-supply',requires:'Gladiia row gate at PREP start'});
   }
   if(g.effectKey==='SERVER_FRONT_SAME_EFFECT_PREP_START'&&recs.some(x=>x.garrisonIds.some(j=>c.garrisons[j]?.eventType==='SERVER_PREP_START'&&c.garrisons[j]?.effectKey!=='SERVER_FRONT_SAME_EFFECT_PREP_START')))copiers++;
   if(homeActive&&g.battleRuneKey==='give_garrison_to_front'&&g.bbStr?.give_garrison_id){
    const grant=c.garrisons[g.bbStr.give_garrison_id];
    if(grant&&grant.bbStr?.bond_type==='bond_self'){
     const amount=Math.min(num(grant.bb?.max_add_count_per_battle,Infinity),Math.max(0,...fastHome)*num(grant.bb?.bond_add_count))* .65;
     layers+=amount;sources.push({id,kind:'granted-battle-layer',amount,requires:'face a live fast-casting home recipient; grant has a per-battle cap'});
    }
   }
  }
  battleLayers+=layers;
  if(sources.length||r.bonds.includes(home))rows.push({uid:ps[i].uid,name:r.canonicalFullName,cast,layers,sources});
 }
 // A layer-scaled stat talent is deliberately absent from battleLayers.
 const amp=recs.filter(r=>r.garrisonIds.some(id=>c.garrisons[id]?.effectKey==='act1autochess_gar_event_addition_cnt'));
 const ampValue=battleLayers>0&&amp.length?Math.min(2,battleLayers/12):0;
 return{battleLayers,positionSources,gifts,copiers,rows,battleAmplifierUtility:ampValue,
  value:Math.min(6,battleLayers/6)+Math.min(2,positionSources)*2
   +Math.min(3,gifts)*(home==='egirShip'?2:.2)+Math.min(1,copiers)*Math.min(2,gifts+positionSources)*1.2+ampValue,
  scope:'conditional distinct channels; positional links and gift rows must still be realized by placement'};
}

export function aegirSpeedPlan(o,c,ps,counts){
 const ns=names(ps,c),skillful=active(counts,'skillfulShip'),raid=active(counts,'raidShip');
 const sl=num(counts.skillfulShip?.layers),rl=num(counts.raidShip?.layers);
 const aura=skillful?(10+sl)*.65:0; // adjacency unverified: never full global credit
 const raidNow=raid&&rl>=50?50:0;
 const stackers=[...ns].filter(n=>['斯卡蒂','瑕光','伊内丝'].includes(n));
 const futureLayers=Math.max(0,50-rl),rounds=Math.min(4,Math.max(0,14-o.public.round));
 const perBattle=(ns.has('斯卡蒂')?2:0)+(ns.has('瑕光')?8:0)+(ns.has('伊内丝')?5:0);
 const progress=raid?Math.min(1,(rl+perBattle*rounds)/50):0;
 const raidFuture=raid&&rl<50?progress*progress*3:0;
 const auraNow=skillful?Math.min(5,aura/20):0,raidUtility=raidNow/20;
 const selected=raidUtility>auraNow?'raid':'skillful';
 return{selected:skillful||raid?selected:null,skillful,raid,auraCoverageConfidence:.65,
  // If both packages are actually fielded, their real buffs still combine.
  // Discount only the optional package prior, never erase combat mechanics.
  effectiveAttackSpeed:aura+raidNow,
  currentUtility:Math.max(auraNow,raidUtility)+Math.min(auraNow,raidUtility)*.15,
  futureUtility:raidFuture,raidLayers:rl,raidMissingToGlobalSpeed:futureLayers,raidStackers:stackers,
  after50AdditionalGlobalSpeedReward:0,
  layoutNeeds:skillful?['place Skillful aura beside actual terminals; 4-neighbor, 8-neighbor after40']:[],
  scope:'two competing slot-consuming speed packages; secondary package discounted, not forbidden; raid personal kit remains separate'};
}

export function reserveUsefulness(r,{route,fieldNames,ownedNames,homeCount}){
 const home=route==='aegir'?'egirShip':'sargonShip',homeMember=r.bonds.includes(home),selected=fieldNames.has(r.canonicalFullName);
 const n=r.canonicalFullName,threshold=route==='aegir'?5:6;
 let value=0,reason='no unfilled target role';
 if(route==='aegir'){
  const key={幽灵鲨:1.6,深巡:1.4,歌蕾蒂娅:2,浊心斯卡蒂:2.2,归溟幽灵鲨:1.6,斯卡蒂:1.2,乌尔比安:1.1,水月:.8,海霓:.55};
  value=key[n]||0;
  if(homeMember&&r.stats.atk>=700)value=Math.max(value,Math.min(1.5,r.stats.atk/900));
 }else{
  const key={至简:2.4,缇缇:2.5,佩佩:1.5,异客:1.8,莎草:1.3,菲莱:1,百炼嘉维尔:1.4,卡涅利安:1};value=key[n]||0;
  if(n==='莎草'&&ownedNames.has('至简'))value*=.65;
 }
 if(!selected)value*=.5; // owned reserve is an option, not deployed combat
 if(homeMember&&homeCount<threshold)value+=homeCount<3?.6:.25;
 if(homeMember){reason=value>0?'role/threshold/promotion option':'headcount already filled; no flat faction bonus';}
 return{value,reason,selected,homeMember};
}
