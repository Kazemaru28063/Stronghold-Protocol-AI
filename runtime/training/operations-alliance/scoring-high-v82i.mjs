import {promotionInventoryValue} from './promotion-inventory.mjs';
import {rosterFit,defenseAdjustedRoles} from './roster-fit-v82i.mjs';
import {kazSixCombat,steadCoverValue,initialDeployCounts} from './cover-transition-v51.mjs';
import {kazGrowth,kazLayerWeight,kazProductionContext,positionalGrowth as kazPositionalGrowth} from './kaz-production-v82i.mjs';
import {RECIPIENT_BONDS,recipientBondBenefit} from './bond-benefits-v81x.mjs';
import {fixedPreference,strategicCounts,layerAbandonment} from './fixed-preferences-v82i.mjs';
import {fieldRouteContract} from './route-intent-v82i.mjs';
import {coldInstances,coldControlValue,kazFieldDeficits,gainEstimate} from './mechanisms-v21.mjs';
import {homeMechanics,teamKitValue} from './home-mechanics-v21.mjs';
import {semanticContext,routeKeyValue,transitionTeaching,promotionRelevant,positionalGrowth} from './semantics-v82i.mjs';
import {assets} from './identity.mjs';
import {memberCounts,pieceBonds} from './membership.mjs';
import {routeName,routeSpec,tempoWeights,raidCover} from './routes-v82i.mjs';
import {coverAssessment,PROFILES} from '../operations-cover/baselines/cover-v34.mjs';
import {counterFieldScore} from './counter-plan-v81x.mjs';
import {castOpportunity} from './role-value.mjs';
import {applicableRoles,siracusaHits,pithControl} from './lineup-mechanics-v32.mjs';
const sum=(xs,f)=>xs.reduce((s,x,i)=>s+(f(x,i)||0),0),sat=(v,n)=>Math.max(0,Math.min(n,v));
const named=(p,c)=>c.chess[p.id]?.canonicalFullName;
export function iceReadiness(ps,c){return coldInstances(ps,c);}
export function routeChannelValue(o,c,ps,counts,options={}){
 const route=routeName(o,options),spec=routeSpec(o,options),has=n=>ps.some(p=>named(p,c)===n),active=id=>counts[id]?.active,home=spec.home;
 const uniqueTiers=new Set(ps.filter(p=>pieceBonds(p,c).includes(home)).map(p=>c.chess[p.id].tier)).size;
 let value=0,knownPrepValue=0;const rows=[];
 for(const p of ps){const r=c.chess[p.id],bonds=pieceBonds(p,c),relevant=bonds.filter(id=>active(id)&&(id===home||spec.side.includes(id))),q=r.isGolden?1.5:1;let v=0,recipientHome=0;
  for(const gid of r.garrisonIds||[]){const g=c.garrisons[gid];if(g?.effectKey==='SERVER_FRONT_SAME_EFFECT_PREP_FIN'){
    const targets=ps.filter(x=>x.uid!==p.uid).flatMap(x=>(c.chess[x.id].garrisonIds||[]).map(id=>c.garrisons[id])).filter(x=>x?.eventType==='SERVER_PREP_FIN');
    const hand=assets(o).filter(x=>x.kind==='chess'&&!ps.some(p=>p.uid===x.uid)).length;
    const values=targets.map(x=>x.bbStr?.add_method==='hand_count'&&String(x.bbStr.bond||'').split(',').some(active)?hand*(x.bb?.multi||1)*.3:x.effectKey==='SERVER_ADD_BOND_POSITION'?Math.max(0,x.bb?.count||0)*.4:0);
    v+=Math.max(0,...values)*.7;
   }if(!g||(!relevant.length&&!(g.effectKey==='SERVER_ADD_BOND_POSITION'&&['front','behind'].includes(g.bbStr?.dir))&&!(g.effectKey==='SERVER_FRONT_SAME_EFFECT_PREP_START'&&route==='aegir'&&has('歌蕾蒂娅'))))continue;const event=g.eventType||'',effect=g.effectKey||'',bb=g.bb||{};
   if(effect==='SERVER_ADD_BOND_POSITION'&&['front','behind'].includes(g.bbStr?.dir)){const opportunity=route==='kazimierz'?kazPositionalGrowth(p,g,ps,counts,c,spec,o):positionalGrowth(p,g,ps,counts,c,spec);v+=opportunity.value;recipientHome+=opportunity.homeValue;}
   else if(effect==='SERVER_ADD_BOND_POSITION'&&relevant.length)v+=.7*q*relevant.length+(ps.length>=3?.5:0);
   else if(effect==='SERVER_FRONT_SAME_EFFECT_PREP_START'&&(has('空弦')||has('歌蕾蒂娅')||has('铃兰')))v+=1.4;
   else if(effect==='SERVER_ADD_BOND_CHESS_ALL'&&/PREP/.test(event))v+=.25*(bb.count||1)*relevant.length;
   else if(effect==='SERVER_ADD_BOND_METHOD'){
    const targetBonds=String(g.bbStr.bond||'').split(',').filter(id=>active(id)&&(id===home||spec.side.includes(id)));
    if(g.bbStr.add_method==='hand_count'){const hands=assets(o).filter(x=>x.kind==='chess'&&!ps.some(p=>p.uid===x.uid)).length;v+=hands*(bb.multi||1)*targetBonds.length*.3;}
    const method=g.bbStr?.add_method;
    if(method==='same_bond_diff_lv')v+=.3*(bb.multi||1)*uniqueTiers;
    else if(method==='round_gain_char'){const actualTargets=String(g.bbStr.bond||'').split(',').filter(id=>active(id)&&(id===home||spec.side.includes(id)));const gains=gainEstimate(o,options);knownPrepValue+=(bb.multi||1)*gains.observed*actualTargets.length*.3;v+=(bb.multi||1)*3*actualTargets.length*.3;}
   }else if(effect==='SERVER_ADD_BOND_ROUND_COIN_COST'&&relevant.length)v+=1.5*relevant.length;
   else if(event==='IN_BATTLE'&&/ADD_BOND|bond_add_type/.test(effect+' '+Object.keys(g.bbStr||{}).join(' '))){
    if(/useskill/.test(effect)){const casts=castOpportunity(o,c,r,ps).expected||0;v+=Math.min(bb.max_add_count_per_battle||20,casts*(bb.bond_add_count||1))*.18;}
    else if(/consume_ammo/.test(effect)){const ammo=ps.filter(x=>c.chess[x.id]?.skill?.durationType==='AMMO'); const rounds=ammo.reduce((n,x)=>{const ar=c.chess[x.id],casts=castOpportunity(o,c,ar,ps).expected;return n+casts*(ar.skill.bb?.['attack@trigger_time']||1);},0);v+=Math.min(7,rounds/Math.max(1,bb.consume_count||6))*.65*q;}
    else if(/enemy_abflag/.test(effect)&&active('kjeragShip'))v+=iceReadiness(ps,c).value*.35*q*(counts.kjeragShip.count>=6?.25:1);
    else if(/selfdead|onstart$/.test(effect)){const targets=g.bbStr.bond_type==='bond_self'?relevant:String(g.bbStr.bond_id||'').split(',').filter(id=>active(id)&&(id===home||spec.side.includes(id))),cycles=active('indomShip')?2:1,events=/selfdead/.test(effect)?(active('indomShip')?2:.3):cycles,targetWeight=route==='kazimierz'?targets.reduce((n,id)=>n+kazLayerWeight(id,counts),0):targets.length;v+=Math.min(bb.max_add_count_per_battle||Infinity,events*(bb.bond_add_count||1))*targetWeight*.3;}
    else v+=.4*q;
   }
  }
  if(route==='yan'&&!bonds.includes(home))v=recipientHome+(v-recipientHome)*(counts[home]?.count>=6?.6:.2);
  if(v){value+=v;rows.push({uid:p.uid,name:r.name,value:v});}
 }
 if(route==='sargon'&&active(home)){
  if(has('缇缇')&&active('preciShip'))value+=Math.min(2,ps.filter(p=>named(p,c)==='缇缇').length)*3;
  value+=(has('至简')?2:0)+(has('莎草')?1:0)+(has('缇缇')?2:0);
 }else if(route==='aegir'&&active(home)){
  value+=ps.filter(p=>pieceBonds(p,c).includes(home)).length*.5;
  if(has('歌蕾蒂娅')&&ps.length>=3)value+=2+(has('白面鸮')?2:0);
  if(has('空弦')&&has('白面鸮'))value+=1.5;
 }else if(route==='kazimierz'&&active(home)){
  const sacrificeAvailability=active('steadShip')&&!raidCover(options)?.35:1,growth=kazGrowth(o,c,ps,counts,options);value+=growth.value*sacrificeAvailability;rows.push({name:'卡西米尔叠层生产',...growth});
 }else if(route==='kjerag'){
  const ice=iceReadiness(ps,c);value+=ice.value*(has('初雪')||has('凛御银灰')?1:.3);
  if(has('铃兰')&&has('耶拉'))value+=3;
 }else if(route==='laterano'){
  if(has('圣约送葬人')&&active('visiShip'))value+=3;
  const ammo=ps.filter(p=>c.chess[p.id]?.skill?.durationType==='AMMO').length;if(active(home)&&has('莫斯提马')&&ammo)value+=Math.min(2,ammo)*1.5;if(has('空弦')&&ammo&&active('skillfulShip'))value+=1.5;
 }
 // Podenco's PREP grant also works from the reserve. Price the actual highest
 // active bond, not an imagined home activation or an extra field-only grant.
 const most=Object.keys(c.bonds).filter(active).sort((a,b)=>(counts[b].layers||0)-(counts[a].layers||0))[0];
 if(most&&o.public.round<14){
  const weight=route==='kazimierz'?kazLayerWeight(most,counts):(most===home||spec.side.includes(most)?1:0);
  for(const p of assets(o).filter(p=>p.kind==='chess'))for(const gid of c.chess[p.id]?.garrisonIds||[]){
   const g=c.garrisons[gid];if(g?.effectKey!=='SERVER_ADD_BOND_ACTIVATED_MOST_LAYER')continue;
   const grant=(g.bb?.count||0)*weight*.35;knownPrepValue+=grant;value+=grant;
   rows.push({uid:p.uid,name:named(p,c),bond:most,grant:g.bb.count,value:grant,scope:'highest active bond; reserve also triggers'});
  }
 }
 if(route==='kazimierz'&&active('deputShip')&&o.public.round<14){
  const b=c.bonds.deputShip.bb,grant=counts.deputShip.count>=(b.count||3)?b.more_layer:b.layer;
  const recipients=[home,...spec.side].filter((id,i,a)=>a.indexOf(id)===i&&active(id));
  const layerValue=grant*recipients.reduce((n,id)=>n+kazLayerWeight(id,counts),0)*.35;
  const redeployBenefit=active('raidShip')&&has('瑕光')?Math.min(2,ps.filter(p=>pieceBonds(p,c).includes('raidShip')).length)*Math.abs(b.respawn_time||0)*2:0;
  knownPrepValue+=layerValue;value+=redeployBenefit;
  rows.push({name:'助力实际全盟约加层与再部署',grant,recipients,knownPrepValue:layerValue,value:redeployBenefit});
 }
 return{value,knownPrepValue,rows,uniqueTiers,scope:'opportunities only; placement, targets and native caps still required'};
}
export function allianceScore(o,c,ids,prepared,options={}){
 const all=prepared?.rosterContext?.assets||assets(o),selected=new Set(ids),ps=all.filter(p=>p.kind==='chess'&&selected.has(p.uid)),counts=prepared.rosterContext?.countRoster(ids)||memberCounts(o,c,ids),rs=defenseAdjustedRoles(o,c,ps,applicableRoles(o,c,ps,ps.map(p=>prepared.get(p.uid)),counts),counts,options),route=routeName(o,options),spec=routeSpec(o,options),k=options.tempoK??0,w=tempoWeights(k),round=o.public.round;
 // K=1 is the explicitly supported-team, final-output teaching endpoint.
 // Reduce immediate filler preference without assigning an extra identity to
 // duplicates; native geometry still determines whether production materializes.
 if(route==='kazimierz'&&k>.5&&round<14)w.now*=1-.5*((k-.5)/.5);
 const initialDeploy=initialDeployCounts(c,ps,counts),combatCounts=initialDeploy.counts;
 const active=id=>!!counts[id]?.active,amount=id=>counts[id]?.count||0,has=n=>ps.some(p=>named(p,c)===n),home=spec.home;
 const airWave=(o.own.nextEnemies||[]).some(e=>e.fly),groundWave=!(o.own.nextEnemies||[]).length||(o.own.nextEnemies||[]).some(e=>!e.fly);
 const preference=prepared.fixedPreference??=fixedPreference(o,c,options),pricedCounts=strategicCounts(counts,preference);
 const teamKits=teamKitValue(o,c,{ps,rs,counts:pricedCounts,ice:iceReadiness(ps,c)});
 const openingTank=sum(rs,r=>r.openingTank??r.tank),tank=sum(rs,r=>r.tank),heal=sum(rs,r=>r.direct+r.regen)+teamKits.recoveryRole,ground=sum(rs,r=>r.ground),air=sum(rs,r=>r.air),control=sum(rs,r=>r.control),unmet=[];
 const ib=counts.indomShip?.active?c.bonds.indomShip.bb:{},reviveChance=Math.max(0,Math.min(1,(ib.base_prob||0)+(ib.prob_per_stack||0)*(counts.indomShip?.layers||0)));
 const meleeFraction=ps.filter(p=>c.chess[p.id].position==='MELEE').length/Math.max(1,ps.length);
 // Revival protects melee bodies but does not preserve skill startup or save
 // ranged allies. Reduce duplicate sustain utility, never declare healing zero.
 const waves=o.own.nextEnemies||[],enemyCount=sum(waves,e=>e.count||1);
 const rangedThreatShare=enemyCount?sum(waves,e=>['RANGED','ALL'].includes(c.enemies[e.enemyKey]?.applyWay)?e.count||1:0)/enemyCount:1;
 // Ranged allies safely firing behind the death lane do not create the same
 // healing floor as exposed melee. This is a threat prior, not geometry proof.
 const sustainFactor=1-.75*reviveChance*meleeFraction;
 const healRequired=reviveChance>0?.6*((1-reviveChance)*meleeFraction+Math.max(.15,rangedThreatShare)*(1-meleeFraction)):.6;
 // Additional reviving blockers have diminishing marginal value. Keep the
 // opening-holder constraint and revival downtime; do not reward every extra
 // low-output shield as if it independently solved a missing frontline.
 const tankTarget=2-1.3*reviveChance,tankScale=reviveChance>0?Math.min(1,tankTarget/Math.max(.01,tank)):1;
 let combat=sum(rs,(r,i)=>r.ground*1.6+r.air*(airWave?2:.1)+r.tank*1.7*tankScale*(c.chess[ps[i].id].position==='MELEE'?1-.5*reviveChance:1)+(r.direct+r.regen)*1.7*sustainFactor+r.control);
 combat+=teamKits.value;
 combat+=sat(tank,reviveChance>0?Math.max(.65,1.2-.5*reviveChance):2)*2+sat(heal,2)*2*sustainFactor+sat(control,1.5)*2;
 if(groundWave&&openingTank<.65&&!(home==='egirShip'&&active('egirShip'))){combat-=(.65-openingTank)*10;unmet.push({id:'opening-holder'});}
 if(round>=3&&heal<healRequired){combat-=(healRequired-heal)*10;unmet.push({id:'recovery'});}
 if(airWave&&air<1.2){combat-=(1.2-air)*14;unmet.push({id:'anti-air'});}
 const counters=options.counterPlanning?counterFieldScore(o,c,ps,options):null;combat+=counters?.value||0;
 const regen=sum(rs,r=>r.regen),ranged=(o.own.nextEnemies||[]).some(e=>['RANGED','ALL'].includes(c.enemies[e.enemyKey]?.applyWay));
 for(const r of rs)if(r.unhealable&&regen+(teamKits.regenByUid[r.uid]||0)<.35&&(r.self||0)<.5){const expendable=tank-r.tank>=1&&ground-r.ground>=.7;combat-=(round>=6||ranged?2.8:.5)*(expendable?.25:1);}
 if(route==='kazimierz'){const missing=kazFieldDeficits(o,c,ps,counts).filter(id=>k>=.5||options.kazMode==='indom'||!['field:砾','field:indomShip'].includes(id));combat-=missing.length*100;unmet.push(...missing.map(id=>({id})));}
 const routeContract=route==='kazimierz'?fieldRouteContract(o,c,ps,counts,options):null;
 if(routeContract?.terms.repeatDeathOpportunity){const production=kazProductionContext(o,c,ps,counts),old=routeContract.terms.repeatDeathOpportunity;routeContract.terms.repeatDeathOpportunity*=.25+.75*production.deathOpportunity;routeContract.value+=routeContract.terms.repeatDeathOpportunity-old;routeContract.production=production;}
 if(routeContract)combat+=routeContract.value;
 const buffTerms={},mechanicEstimates={routeContract,initialDeploy,sustain:{reviveChance,meleeFraction,sustainFactor,healRequired,rangedThreatShare,tankTarget,tankScale,scope:'marginal sustain proxy, not immortal or uninterrupted skill damage'}};
 const pith=pithControl(o,c,ps,rs,counts);combat+=pith.value;mechanicEstimates.pith=pith;
 const add=(id,v)=>{const weight=preference.bondWeight(id,amount(id));combat+=v*weight;buffTerms[id]=(buffTerms[id]||0)+v*weight;};
 if(active('steadShip')){const b=c.bonds.steadShip.bb;
  if(route==='kazimierz'&&raidCover(options)){
   const value=steadCoverValue(o,c,ps,rs,counts,preference.transition);combat+=value.value;buffTerms.steadShip=value.value;mechanicEstimates.steadCover=value;
  }else add('steadShip',sat(tank+ground*.15,4)*Math.log1p((b.base_max_hp||0)+(b.max_hp_per_stack||0)*counts.steadShip.layers)*2+(amount('steadShip')>=3?sat(tank,3)*2:0));
 }
 if(active('deputShip')){const b=c.bonds.deputShip.bb;add('deputShip',sat(tank+heal*.25,4)*Math.log1p((b.base_def||0)+(b.def_per_stack||0)*counts.deputShip.layers));}
 if(active('preciShip')){const b=c.bonds.preciShip.bb,receivers=rs.filter((r,i)=>pieceBonds(ps[i],c).includes('preciShip')||amount('preciShip')>=3&&c.chess[ps[i].id].position==='RANGED');add('preciShip',sum(receivers,r=>r.ground+r.air*(airWave?.8:.1))*Math.log1p((b.base_atk||0)+(b.atk_per_stack||0)*counts.preciShip.layers)*1.7);}
 if(active('arcaneShip')){const receivers=rs.filter((r,i)=>pieceBonds(ps[i],c).includes('arcaneShip'));add('arcaneShip',sat(sum(receivers,r=>r.ground),5)*Math.log1p(counts.arcaneShip.layers/60)*1.4);}
 mechanicEstimates.recipientBonds={};
 for(const id of RECIPIENT_BONDS)if(active(id)){const benefit=recipientBondBenefit(id,o,c,ps,rs,combatCounts);add(id,benefit.value);mechanicEstimates.recipientBonds[id]=benefit;}
 const coreRows=home?ps.filter(p=>pieceBonds(p,c).includes(home)):[],corePower=sum(coreRows,p=>(c.chess[p.id].stats?.atk||0)/500);
 if(home==='egirShip'&&active('egirShip')){
  const terminal=has('幽灵鲨')||has('深巡')||ps.some(p=>p.id==='chess_char_1_15_a');
  // A secondary Aegir opening must use its own members, never the preferred
  // route's corePower. Otherwise changing a Sargon/Yan card falsely changes
  // the estimated devour contribution without changing the Aegir consumers.
  const aegirPower=sum(ps.filter(p=>pieceBonds(p,c).includes('egirShip')),p=>(c.chess[p.id].stats?.atk||0)/500);
  add('egirShip',terminal?Math.min(9,aegirPower)*1.15+(has('浊心斯卡蒂')?3:0)+(amount('egirShip')>=5?2:0):1);
 }else if(o.own.bandId==='band_pith'&&ps.some(p=>p.id==='chess_char_1_15_a'))combat+=2;
 if(home&&active(home)){
  const layers=counts[home].layers;
  if(route==='yan'){const mechanics=homeMechanics(o,c,{route,ps,rs,counts:pricedCounts});add(home,mechanics.value);mechanicEstimates.yan=mechanics;}
  if(route==='siracusa'){const hits=siracusaHits(o,c,ps,rs,counts,options);add(home,corePower*Math.log1p((25+.8*layers)/100)*.4+hits.value);mechanicEstimates.siracusa=hits;}
  if(route==='sargon'){const starts=(has('至简')?2.5:0)+(has('莎草')&&heal>0?1:0)+(has('缇缇')?2:0);add(home,corePower*Math.log1p(layers/80)*Math.min(1,starts/3)+(amount(home)>=6?starts:0)+starts*.7);}
  if(route==='kjerag'){const ice=iceReadiness(ps,c),control=coldControlValue(o,c,ps,rs,counts,ice),mechanics=homeMechanics(o,c,{route,ps,rs,counts:pricedCounts,ice});add(home,mechanics.value+control.value);mechanicEstimates.kjerag={...mechanics,control};}
  if(route==='laterano'){const mechanics=homeMechanics(o,c,{route,ps,rs,counts:pricedCounts});add(home,mechanics.value);mechanicEstimates.laterano=mechanics;}
  if(route==='kazimierz'){
   add(home,corePower*Math.log1p(layers/80)*(has('砾')||raidCover(options)&&has('瑕光')?1:.4)+(has('玛恩纳')?Math.min(5,layers/40):0));
   // Six identities add native true-hit / blocking pulses. Low K values the
   // usable midgame fallback; high K retains repeat-deployment alternatives.
   if(amount(home)>=6){const benefit=kazSixCombat(o,c,ps,rs,combatCounts);add(home,benefit.value);mechanicEstimates.kazSix=benefit;}
  }
  if(route==='victoria'){const equipped=coreRows.filter(p=>p.items?.length);add(home,sum(equipped,p=>(c.chess[p.id].stats?.atk||0)/500)*Math.log1p(.25+.008*layers)+(amount(home)>=6?equipped.length*.6:0));}
 }
 const elite=ps.filter(p=>c.chess[p.id].isGolden),eliteUtility=sum(elite,p=>{const i=ps.findIndex(x=>x.uid===p.uid),r=rs[i];return r.ground+r.tank+r.direct+r.regen;});
 if(o.own.bandId==='band_ioleta')combat+=eliteUtility*Math.min(.8,elite.length*.1);
 if(o.own.bandId==='band_dusk'){const names=ps.map(p=>named(p,c));combat+=sum(rs,(r,i)=>names.filter(n=>n===names[i]).length>1?(r.ground+r.direct)*.3:0);}
 if(o.public.players.some(p=>p.alive!==false&&p.bandId==='band_amedic')&&elite.length>=2)combat+=3;
 if(o.own.bandId==='band_amiya')combat+=Math.min(4,Object.entries(counts).filter(([id,b])=>b.active&&preference.preferred.has(id)).length)*sat(ground+tank,6)*.15;
 // Only the teaching component rewards the preferred opening composition.
 // At medium K the complete cover heuristic no longer supplies identity bonuses.
 const semantic=prepared.semanticContext??=semanticContext(o,c,options),teachingWeight=k===0?1:0;
 const teaching=teachingWeight>0?coverAssessment(o,c,ids,PROFILES.balanced):null;
 const abandonment=layerAbandonment(o,c,counts,preference,ps,rs);
 const fit=rosterFit(o,c,ps,rs,counts,options);combat+=fit.value;mechanicEstimates.routeFit=fit;
 const currentScore=(teaching?teachingWeight*teaching.score+(1-teachingWeight)*combat:combat)-abandonment.cost;
 const channels=routeChannelValue(o,c,ps,counts,options);

 if(!prepared.holdings){prepared.holdings={groups:new Map(),byName:new Map()};for(const p of all.filter(p=>p.kind==='chess')){const r=c.chess[p.id];if(!prepared.holdings.groups.has(r.baseId))prepared.holdings.groups.set(r.baseId,[]);prepared.holdings.groups.get(r.baseId).push(p);if(!prepared.holdings.byName.has(r.canonicalFullName))prepared.holdings.byName.set(r.canonicalFullName,[]);prepared.holdings.byName.get(r.canonicalFullName).push(p);}}
 const groups=prepared.holdings.groups;
 let inventory=0;const reserveRoles=[];
 for(const key of spec.keys){const group=prepared.holdings.byName.get(key.name)||[];if(!group.length)continue;
  const on=group.some(p=>selected.has(p.uid)),copies=group.filter(p=>!c.chess[p.id].isGolden).length;
  // Having a route option matters, but it is not bench combat or guaranteed completion.
  const value=routeKeyValue(key,semantic)*(on?.2:.12)+(copies>=2?.6:0);inventory+=value;reserveRoles.push({name:key.name,value,on,copies});
 }
 if(prepared.holdings.byName.has('琳琅诗怀雅')){const eligible=prepared.holdings.byName.get('琳琅诗怀雅').filter(p=>selected.has(p.uid)||active('yanShip')||active('investShip'));const income=sum(eligible,p=>sum(c.chess[p.id].garrisonIds,id=>c.garrisons[id]?.effectKey==='SERVER_ONCE_GOLD_WITH_BOND_CONDITION'?c.garrisons[id].bb.count||0:0))*Math.min(1,(14-round)/3);inventory+=Math.max(0,income);reserveRoles.push({name:'琳琅诗怀雅',value:Math.max(0,income),kind:'next-prep-income',scope:'native conditional income, not immediate cash'});}
 if(route==='laterano'&&prepared.holdings.byName.has('莫斯提马')&&all.some(p=>c.chess[p.id]?.skill?.durationType==='AMMO')){inventory+=1.5;reserveRoles.push({name:'莫斯提马＋已持有弹药角色',value:1.5,kind:'reserve-compatible-ammo'});}
 if(home){const heldNames=new Set(all.filter(p=>p.kind==='chess'&&pieceBonds(p,c).includes(home)).map(p=>named(p,c))),threshold=c.bonds[home]?.thresholds?.[0]||3;
  for(const threshold of c.bonds[home]?.thresholds||[])inventory+=3*(Math.min(threshold,heldNames.size)/threshold)**3;if(route==='yan'&&heldNames.size>=3&&heldNames.size<6)inventory+=(heldNames.size-3)*1.5;
 }
 // A held pair's option value is not lost when it moves to the bench.
 // Do not use this inventory term to pay for an otherwise weaker field slot.
 inventory=promotionInventoryValue(inventory,groups,prepared,selected,c,p=>promotionRelevant(c.chess[p.id],prepared.get(p.uid),o,c,options),route==='kazimierz'&&k>=.5);
 // Fewer remaining growth windows reduce recurring stacking, but do not
 // erase a held terminal's option for the final battle immediately after r13.
 const horizon=round>=14?0:Math.max(route==='kazimierz'&&k>.5?(k-.5)/.5:0,Math.min(1.8,Math.max(0,14-round)/4)),inventoryHorizon=round>=14?0:Math.max(1,horizon),futureScore=channels.value*horizon+(channels.knownPrepValue||0)+inventory*inventoryHorizon;
 return{score:currentScore*w.now+futureScore*w.future,currentScore,futureScore,selectedUids:ids,roles:rs.map(({record,...r})=>r),counts,unmetNeeds:[...unmet,...(counters?.unmet||[])],counters,
  components:{tank,heal,ground,air,control,route,development:channels.value,preference:{fixed:{kind:preference.kind,allowed:[...preference.preferred],transition:preference.transition},abandonment,weights:w,buffTerms,mechanics:mechanicEstimates,teamKits,channels,inventory,horizon,inventoryHorizon,reserveRoles,teachingIdentityBonus:teachingWeight>0,teachingWeight,interpretation:'public proxy; not a native survival prediction'}},zeroLeakSatisfied:'unknown',uncertainties:['Geometry/skill timing unverified by roster proxy; native battle remains final.']};
}

