import {prioritizeYanMerge} from './advancement-v23.mjs';
import {reconcileExpiringCash} from './expiring-cash-v26.mjs';
import {refinePurchaseCosts} from './acquisition-cost-v26.mjs';
import {reservedHammer,capacityDecision} from './capacity-v71.mjs';
import {refineAcquisitionCandidates} from './key-access-v26.mjs';
import {fixedPreference,cardPurpose,applyFixedActionPreference} from './fixed-preferences-v118.mjs';
import {adjustRouteCandidates,routeOfferIntent} from './route-intent-v46.mjs';
import {talentControl,kazContract} from './mechanisms-v21.mjs';
import {pieceBonds} from './membership.mjs';
import {contextualRole,semanticCandidateAdjustment,semanticContext,routeKeyValue,promotionRelevant,skillControlApplicable,homeThresholdSeeds} from './semantics-v118.mjs';
// Shared visible-only action generator. Route values remain hypotheses until native validation.
import {assets,countMembers,combatBondDisabled} from './identity.mjs';
import {role} from '../operations-cover/needs.mjs';
import {coverDecision as openingDecision,coverLineup as openingLineup,PROFILES} from '../operations-cover/baselines/cover-v34.mjs';
import {projectVisibleGain} from '../operations-cover/gain-projection.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {chessFinance,itemFinance,normalGroups,pairInventory} from '../operations-cover/economy-rules.mjs';
import {competitionFor,teamPreferences} from '../operations-cover/team-preferences.mjs';
import {economicRoute} from '../operations-cover/economic-route.mjs';
import {counterFieldScore,counterOption,reserveCounterValue} from './counter-plan-v65.mjs';
import {visibleMergePlans} from './visible-combos-v21.mjs';
import {rankTempoCandidates} from './tempo-v26.mjs';
import {promotionOptions} from './promotion-options-v21.mjs';
import {rankPromotionOptions} from './promotion-ranking-v21.mjs';
import {continuousTempo,preferenceScore} from './tempo-preferences-v21.mjs';
import {routeObjectives} from './route-objectives.mjs';
import {accessBanking} from './access-banking.mjs';
import {liquidityPlans} from './liquidity-plans-v26.mjs';
import {prepareRosterContext} from './roster-context.mjs';
import {upgradeSaleSequences} from './upgrade-sequences.mjs';
import {middlePlacementDemand} from './demand-v21.mjs';
import {isBattleLayerSource} from './role-value.mjs';
export const VERSION='alliance-rules-v32-enemy-and-role';
export {BRANCHES} from './routes-v118.mjs';
import {BRANCHES,routeName,routeSpec} from './routes-v118.mjs';
import {allianceScore} from './scoring-v123.mjs';
import {kitValue} from './kit-value-v51.mjs';
import {alliancePlan} from './plan-v26.mjs';
import {memberCounts} from './membership.mjs';
import {specialEquipmentCandidates,copyCandidates,shopItemValue} from './equipment-v71.mjs';
import {consumableCandidates,consumableShopValue} from './consumables-v21.mjs';
const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0),clamp=(v,hi)=>Math.max(0,Math.min(hi,v));
const name=(p,c)=>c.chess[p.id]?.canonicalFullName||p.id;
export function routeOf(o,options={}){return routeName(o,options);}
export function routeCounts(o,c,ids){return memberCounts(o,c,ids);}
function features(p,c,o,options={}){
 const r=c.chess[p.id],q=role(p,c,o);if(!r)return q;
 const st=r.stats||{},sk=r.skill||{},bb=sk.bb||{},quality=r.isGolden?1.22:1;
 let ground=q.ground,air=q.air,regen=q.regen,direct=q.direct,control=q.controls.filter(x=>x.targetApplicable!==false).length*.25;
 if(options.recoveryTiming&&regen>0&&(bb.hp_recovery_per_sec_ratio||0)>0&&(bb.projectile_delay_time||0)>0){
  const active=bb.projectile_delay_time,recharge=Math.max(1,sk.spCost||1),startup=q.startupSeconds??30,duty=Math.min(1,active/recharge)/(1+startup/45),potential=regen;
  regen*=duty;q.recoveryAvailability={kind:'skill-zone',potential,duty,startupSeconds:startup,activeSeconds:active,rechargeCost:recharge,continuous:false,coverage:'not-certified-by-roster-value'};
 }
 if(['phys','arts','true'].includes(r.dmgType)){
  const dps=(st.atk||0)/Math.max(.4,st.bat||1.6),multi=Math.min(3,Math.max(1,bb['attack@max_target']||r.trait?.bb?.['attack@max_target']||1));
  ground=Math.max(ground,clamp(dps/500,1.5)*Math.sqrt(multi)*quality);if(r.canHitFly&&!(options.compositionSafety&&q.skillGroundOnly))air=Math.max(air,ground*.9);
 }
 if(r.subProfessionId==='incantationmedic')direct=Math.max(direct,ground*.55);
 if(r.subProfessionId==='bard'){regen=Math.max(regen,.8*quality);direct=0;ground=0;air=0;}
 const targets=o.own.nextEnemies||[],sleepable=!targets.length||targets.some(e=>{const st=c.enemies[e.enemyKey]?.stats||{};return !st.immunities?.sleep&&!st.otherImmunities?.includes('sleep');});
 if(((bb.sleep>0||bb['attack@sleep']>0)&&sleepable&&skillControlApplicable(r,q,o,c,'sleep'))||((bb.stun>0||bb['attack@stun']>0)&&skillControlApplicable(r,q,o,c,'stun')))control=Math.max(control,.5*quality);
 // Titi's damage-healing and sleep/wake damage are per deployed instance.
 // This does not add a second covenant identity or promise perfect alternation.
 // Route-specific prior: sleep can deny Aegir allies' damage. Do not promote
 // her as a universally stronger external healer using the Sargon estimate.
 if(sk.skillId==='skchr_titi_3'&&routeOf(o,options)==='sargon'){
  const up=25/Math.max(25,(sk.spCost||45)+25);
  ground*=1+up*(Math.max(1,bb['attack@max_target']||1)*(1+(bb.atk||0))-1);
  if(r.canHitFly)air=Math.max(air,ground*.9);
  direct=Math.max(direct,ground*.5);
 }
 if(r.chessId==='chess_char_1_15_a'){ground=Math.max(ground,.8);air=Math.max(air,.8);control=.65;}
 const tc=talentControl(r,o,c);control+=tc.value;
 const kit=kitValue(p,{...r,canHitFly:r.skill?.skillId==='skchr_svash2_2'||(!q.skillGroundOnly&&r.canHitFly)||q.controls.some(x=>x.air&&x.targetApplicable!==false)},o,c);ground=Math.max(ground,kit.ground);if(r.canHitFly&&!q.skillGroundOnly)air=Math.max(air,kit.air);else if(r.skill?.skillId==='skchr_svash2_2')air=Math.max(air,Math.min(5,kit.onDps/450*kit.uptime*(st.aspd||100)/100));control=Math.max(control,kit.control);
 if(sk.skillId==='skchr_demkni_2'){direct=Math.max(direct,(st.atk||0)*(bb.heal_scale||0)/Math.max(1,sk.spCost||9)*2.5/180);q.tank=Math.max(q.tank,.9*quality);}
 if(sk.skillId==='skchr_thorn2_2'){regen=Math.max(regen,(st.atk||0)*(bb.hp_recovery_per_sec_ratio_chr||0)*(bb.projectile_delay_time||0)/Math.max(1,sk.spCost||27)*2/180);air=0;}
 if(kit.noAttackOffSkill){ground=kit.ground;air=kit.air;q.tank*=kit.uptime;q.openingTank=0;}else if(['librator','liberator'].includes(r.subProfessionId))q.tank*=.15;
 if(kit.retaliation){ground=kit.ground;air=kit.air;}
 return contextualRole({...q,talentControl:tc,ground,air,regen,direct,control,kitEstimate:kit,block:st.blockCnt||0,atk:st.atk||0,record:r},p,c,o,options);
}
function scoreSet(o,c,ids,prepared,options={}){return allianceScore(o,c,ids,prepared,options);}
export function createRosterEvaluator(o,c,options={}){
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),prepared=new Map(all.map(p=>[p.uid,features(p,c,o,options)]));
 if(['layers-v1','route-v2'].includes(options.tempoMechanics))prepared.rosterContext=prepareRosterContext(o,c,all);
 if(prepared.rosterContext)options={...options,_inventoryGroups:prepared.rosterContext.groups};
 const memo=new Map();return{all,score(ids){if(new Set(ids).size!==ids.length||ids.some(uid=>!prepared.has(uid)))throw Error('Roster contains unowned or duplicated piece');const key=[...ids].sort((a,b)=>a-b).join(',');if(!memo.has(key))memo.set(key,scoreSet(o,c,ids,prepared,options));return memo.get(key);}};
}
export function routeLineup(o,c,options={},reuseScore=null){
 if(options.tempoK===0){const a=openingLineup(o,c,PROFILES.balanced);return{...a,currentScore:a.score,futureScore:0,components:{...a.components,route:routeOf(o,options),K0CommonCover:true}};}
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),cap=Math.min(o.own.deployCap||8,all.length),prepared=new Map(all.map(p=>[p.uid,features(p,c,o,options)]));
 if(['layers-v1','route-v2'].includes(options.tempoMechanics))prepared.rosterContext=prepareRosterContext(o,c,all);
 if(prepared.rosterContext)options={...options,_inventoryGroups:prepared.rosterContext.groups};
 const memo=new Map(),evalIds=ids=>{const k=[...ids].sort((a,b)=>a-b).join(',');if(!memo.has(k))memo.set(k,reuseScore?{...reuseScore(ids),selectedUids:[...ids]}:scoreSet(o,c,ids,prepared,options));return memo.get(k);};
 const pruneConflict=initial=>{
  let best=initial;
  // User contract: never deploy two Wangs. Extra copies remain available to
  // operations for a later merge; this is a field constraint, not a sale order.
  const wangs=best.selectedUids.filter(uid=>name(all.find(p=>p.uid===uid),c)==='望');
  if(wangs.length>1){
   best=wangs.map(keep=>evalIds(best.selectedUids.filter(uid=>!wangs.includes(uid)||uid===keep))).sort((a,b)=>b.score-a.score)[0];
   while(best.selectedUids.length<cap){
    const candidates=all.filter(p=>!best.selectedUids.includes(p.uid)&&name(p,c)!=='望').map(p=>evalIds([...best.selectedUids,p.uid])).sort((a,b)=>b.score-a.score);
    if(!candidates.length||candidates[0].score<=best.score)break;best=candidates[0];
   }
  }
  // Filling a spare slot is not free when a deployed merchant consumes the
  // shared DP needed by the rest. Compare benching only; keep income/identity
  // effects in the same evaluator, with no hard maximum merchant count.
  for(let pass=0;pass<cap;pass++){
   const budget=best.components?.preference?.mechanics?.battleDP;
   if(!(budget?.deficit>0))break;
   let next=best;
   for(const use of budget.consumers.filter(x=>x.kind==='merchant')){
    const q=evalIds(best.selectedUids.filter(uid=>uid!==use.uid));if(q.score>next.score+.001)next=q;
   }
   if(next===best)break;best=next;
  }
  if(routeOf(o,options)!=='kazimierz'||!(options.tempoK>0)||options.tempoK<.5&&options.kazMode!=='indom')return best;
  // A real sacrifice-growth conflict can make seven field units better than
  // eight. Do not force a third guard on merely because a free slot exists.
  for(let pass=0;pass<2;pass++){
   if(!best.counts.indomShip?.active||!best.counts.steadShip?.active)break;
   let next=best;for(const uid of best.selectedUids){const p=all.find(x=>x.uid===uid);if(!pieceBonds(p,c).includes('steadShip'))continue;const q=evalIds(best.selectedUids.filter(x=>x!==uid));if(q.score>next.score+.001)next=q;}
   if(next===best)break;best=next;
  }return best;
 };
 if(all.length<=cap)return pruneConflict(evalIds(all.map(p=>p.uid)));
 const route=routeOf(o,options),home=routeSpec(o,options).home,orders=[[],...(home?[[home,home,home,...routeSpec(o,options).side]]:[]),routeSpec(o,options).side];let best=null;
 if(route==='kazimierz'&&options.tempoK>0&&options.tempoK<.5)orders.push(['raidShip','raidShip','kazimierzShip','kazimierzShip','steadShip','deputShip','deputShip','deputShip'],['kazimierzShip','kazimierzShip','kazimierzShip','steadShip','steadShip','deputShip','deputShip','deputShip']);
 if(home)for(const n of [3,6])if(n<=cap)orders.push(Array(n).fill(home));
 if(fixedPreference(o,c,options).transition>0)orders.push(['steadShip','steadShip','deputShip','deputShip','steadShip','deputShip']);
 for(const order of orders){let ids=[];while(ids.length<cap){const bond=order[ids.length],names=new Set(ids.map(uid=>name(all.find(p=>p.uid===uid),c))),rest=all.filter(p=>!ids.includes(p.uid)),matching=rest.filter(p=>(pieceBonds(p,c).includes(bond)||c.bonds[bond]?.isCore&&pieceBonds(p,c).includes('maniShip'))&&!names.has(name(p,c))),pool=matching.length?matching:rest;
   const ranked=pool.map(p=>evalIds([...ids,p.uid])).sort((a,b)=>b.score-a.score);ids=ranked[0].selectedUids;
  }const a=evalIds(ids);if(!best||a.score>best.score)best=a;
 }
 // The currently deployed legal roster is a retained candidate. Adding a
 // bench option must not discard it merely because greedy ordering changed.
 if(options.tempoK!==undefined){let ids=all.filter(p=>p.zone==='board').map(p=>p.uid).slice(0,cap);while(ids.length<cap){ids=all.filter(p=>!ids.includes(p.uid)).map(p=>evalIds([...ids,p.uid])).sort((a,b)=>b.score-a.score)[0].selectedUids;}const incumbent=evalIds(ids);if(incumbent.score>best.score)best=incumbent;}
 const homeSeeds=homeThresholdSeeds(all,c,home,cap,evalIds);for(const seed of homeSeeds){const q=evalIds(seed.ids);if(q.score>best.score)best=q;}
 for(let sweep=0;sweep<2;sweep++){let changed=false;for(let i=0;i<best.selectedUids.length;i++)for(const p of all){if(best.selectedUids.includes(p.uid))continue;const q=evalIds(best.selectedUids.map((u,j)=>i===j?p.uid:u));if(q.score>best.score+.001){best=q;changed=true;}}if(!changed)break;}
 const nearTieWindow=.25+1.5*(options.tempoK||0),unmet=s=>s.unmetNeeds.filter(x=>['opening-holder','recovery','anti-air'].includes(x.id)).length,top=best;let nearTie=null;
 if((options.tempoK||0)>0&&(o.public.round>=5||(options.tempoK||0)>=.7)){const choices=homeSeeds.map(seed=>({seed,s:evalIds(seed.ids)})).filter(x=>x.seed.threshold>=6&&x.s.score>=top.score-nearTieWindow&&unmet(x.s)<=unmet(top)&&x.s.futureScore>top.futureScore+.05&&(x.s.components.preference.channels.value>=top.components.preference.channels.value)&&((x.s.components.preference.mechanics?.yan?.ally||0)>0||(x.s.components.preference.mechanics?.kjerag?.windAvailability||0)>0)).sort((a,b)=>b.s.futureScore-a.s.futureScore||b.s.score-a.s.score);if(choices[0]){best=choices[0].s;nearTie={kind:choices[0].seed.kind,rawScoreLoss:top.score-best.score,window:nearTieWindow,reason:'Within coarse-value uncertainty, retain no additional critical role deficit and prefer stronger realized development channels; not a guaranteed safety result'};}}
 if(route==='kazimierz'&&options.tempoK>0&&options.tempoK<.5&&o.public.round>=7&&(best.counts.kazimierzShip?.count||0)<6){
  const incumbent=best,choices=homeSeeds.filter(x=>x.threshold>=6).map(x=>evalIds(x.ids)).filter(s=>s.counts.raidShip?.active&&s.components.preference.mechanics.kazSix?.value>0&&s.score>=incumbent.score-.7&&s.currentScore>=incumbent.currentScore*.98&&unmet(s)<=unmet(incumbent)).sort((a,b)=>b.currentScore-a.currentScore);
  if(choices[0]){best=choices[0];nearTie={kind:'six-kaz-cover',rawScoreLoss:incumbent.score-best.score,window:.7,reason:'Comparable current combat proxy, no extra critical role deficit: prefer six-Kaz native true-damage mechanisms. Validate survival in battle.'};}
 }
 best=pruneConflict(best);
 return{...best,components:{...best.components,rosterCandidateSearch:{homeThresholds:homeSeeds,nearTie,scope:'Equipment and Harmony aware candidates, two swap sweeps and sacrifice conflict removal'}}};
}
export function routePlan(o,c,state={}){return alliancePlan(o,c,state);}
function remove(o,p){return{...o,own:{...o.own,board:o.own.board.filter(x=>x.uid!==p.uid),hand:o.own.hand.map(x=>x?.uid===p.uid?null:x),temp:o.own.temp.map(x=>x?.uid===p.uid?null:x)}};}
export function saleOptions(o,c,best,options={},evaluate=q=>routeLineup(q,c,options)){
 const pairs=pairInventory(o,c,best),protectedSet=new Set(pairs.flatMap(p=>p.uids));
 return assets(o).filter(p=>p.kind==='chess'&&p.id!=='chess_char_1_15_a'&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible).filter(p=>{
  if(!p.items.some(it=>reservedHammer(it,c))||assets(o).some(x=>c.chess[x.id]?.canonicalFullName==='烛煌'))return true;
  // Do not return the stored gear into the last purchase slot before the key.
  return o.own.hand.filter(x=>!x).length+(p.zone==='hand'?1:0)-p.items.length>=1;
 }).map(p=>{
  const after=remove(o,p),next=evaluate(after),reserveLoss=options.counterPlanning?Math.max(0,-counterOption(o,after,c,options).gain):0;
  const purpose=cardPurpose(o,c,c.chess[p.id],options),home=purpose.preferred,releaseScale=home||reserveLoss>0?1:options.tempoK===1?.15:options.tempoK===.6?.5:1;
  const pair=protectedSet.has(p.uid)?continuousTempo(options)?(home?2:2*(1-options.tempoK)**2):8:0;
  const premium=reserveLoss+pair+(p.items.length?2:0);
  return{p,cost:Math.max(0,best.score-next.score)+premium,...(continuousTempo(options)?{saleCurrent:Math.max(0,best.currentScore-next.currentScore)*releaseScale,saleFuture:Math.max(0,best.futureScore-next.futureScore),salePremium:premium}:{})};
 }).sort((a,b)=>a.cost-b.cost);
}
export function idleForeignRelease(o,c,best,options={}){
 const foreign=routeOf(o,options)==='sargon'?'egirShip':'sargonShip',prefs=teamPreferences(o,c);
 if(!prefs.some(p=>p.core[foreign]>=1)||best.unmetNeeds.length)return null;
 const selected=new Set(best.selectedUids),pairs=new Set(pairInventory(o,c,best).flatMap(x=>x.uids));
 return assets(o).find(p=>p.kind==='chess'&&!selected.has(p.uid)&&!pairs.has(p.uid)&&!p.items?.length&&!c.chess[p.id]?.isGolden&&c.chess[p.id]?.bonds.includes(foreign)&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible)||null;
}
export function routeDecision(o,c,ctx={}){
 if(o.public.phase==='SP_DRAFT'||o.own.personalChoice)return openingDecision(o,c,{...ctx,profile:PROFILES.balanced,branch:'auto',financeMs:150});
 if(ctx.tuning?.tempoK===0&&o.public.phase==='PREP'){const d=openingDecision(o,c,{...ctx,profile:PROFILES.balanced,branch:'auto',financeMs:150});const xs=specialEquipmentCandidates(o,c,{best:d.assessment,options:ctx.tuning}).filter(x=>/博士投影/.test(c.items[assets(o).find(p=>p.uid===x.action.itemUid)?.id]?.name));xs.push(...consumableCandidates(o,c,{best:d.assessment,options:{...ctx.tuning,route:"mixed"}}));for(const [slot,offer]of o.own.shop.slots.entries()){if(!offer||offer.sold||offer.kind!=='chess')continue;const action={t:'g.buy',slot};if(!checkAction(o,action,c).plausible)continue;const after=projectVisibleGain(o,{uid:-2000-slot,id:offer.id,kind:'chess',items:[]},c).observation,counter=counterOption(o,after,c,ctx.tuning);if(counter.gain>0)xs.push({action,value:counter.gain*2-offer.price*.25,reason:'K0共用公开对策准备：多hit／元素医疗／对空／反隐',counter});}const candidates=[...(d.candidates||[]),...xs].sort((a,b)=>b.value-a.value);return candidates[0]?.value>(d.candidates?.[0]?.value||0)?{...d,...candidates[0],candidates}:d;}
 const options=ctx.tuning||{},memo=options.liquidityPlanning?new Map():null,lineup=q=>{if(!memo)return routeLineup(q,c,options);const key=JSON.stringify(q);if(!memo.has(key))memo.set(key,routeLineup(q,c,options));return memo.get(key);},best=lineup(o),plan=routePlan(o,c,ctx),all=assets(o),candidates=[],emit=(action,value,reason,extra={})=>{if(!ctx.blocked?.has(JSON.stringify(action))&&checkAction(o,action,c).plausible)candidates.push({action,value,reason,...extra});};
 if(plan.keyAccess&&o.public.phase==='PREP'){
  // Counterfactual owned rosters price a known card's function, never generate
  // its future offer or grant it to the native match. Limit to two key options.
  const rows=plan.keyAccess.targetIds.slice(0,2).map((id,i)=>{
   const q=projectVisibleGain(o,{uid:-980000-i,id,kind:'chess',items:[]},c).observation,after=lineup(q);
   return{id,current:Math.max(0,after.currentScore-best.currentScore),future:Math.max(0,after.futureScore-best.futureScore)};
  });
  const value=rows.length?rows.reduce((n,r)=>n+3*r.current+3*r.future,0)/rows.length:0;
  plan.keyAccess.rosterOptionValue=Math.max(8,Math.min(45,value));
  plan.keyAccess.rosterCounterfactual={rows,value:plan.keyAccess.rosterOptionValue,cap:45,scope:'Roster proxy only; hypothetical owned card, no native grant or future offer read'};
  if(plan.accessDiscipline&&plan.keyAccess.waitingForTier){
   const a=plan.keyAccess,delay=Math.max(1,a.targetLevel-plan.level);
   plan.accessDiscipline.tokenOpportunityCost=Math.max(a.tokenOpportunityCost,(a.target.directed-a.current.directed)*a.rosterOptionValue/(1+.25*delay));
   plan.accessDiscipline.valuation='Foregone target probability times complete-roster option value; not a flat K cutoff';
  }
 }
 if(o.public.phase==='BAND_DRAFT'){
  if((options.tempoK??0)<.35&&Object.keys(o.public.draft?.picks||{}).length<Math.min(3,o.public.players.length-1))emit({t:'g.bandSkip'},1000,'低K兜底尽量后选，观察已公开队友选择');
  const ids=[BRANCHES[ctx.branch],...routeSpec(o,options).bands,...routeSpec(o,{route:'mixed'}).bands].filter((v,i,a)=>v&&a.indexOf(v)===i&&!(v==='band_lmlee'&&(options.tempoK??0)<.35));for(const [i,bandId]of ids.entries())emit({t:'g.band',bandId},100-i,'选择当前合法路线策略；只读公开已选策略');
 }else if(o.public.phase==='SP_DRAFT'){
  for(const card of o.public.sp?.cards||[])if(!card.soldOut){const bounty=card.family==='bounty'||card.enemyKey;emit({t:'g.choice',idx:card.idx},bounty?0:5,'选择已揭示补给；复杂悬赏能力暂未认证，不主动追逐高风险悬赏');}
 }else if(o.public.phase==='PREP'&&!o.own.ready){
  if(o.own.personalChoice)for(const [idx]of o.own.personalChoice.cards.entries())emit({t:'g.choice',idx,choiceId:o.own.personalChoice.id},40,'完成已揭示个人奖励；复杂选择暂按展示顺序降级');
  const groups=normalGroups(o,c),offers=[];
  const release=ctx.tuning?.releaseIdleForeign?idleForeignRelease(o,c,best):null;
  if(release)emit({t:'g.sell',uid:release.uid},2,'释放队友已开启主盟约的闲置单张：'+name(release,c)+'；替代已到位，保留出场成员、对子、精锐与已穿装备');
  for(const reward of [true,false])for(const [slot,s]of (reward?o.own.shop.rewardOffer?.slots||[]:o.own.shop.slots).entries()){
   if(!s||s.sold)continue;const action=reward?{t:'g.reward',idx:slot}:{t:'g.buy',slot};
   if(s.kind==='chess'&&c.chess[s.id]){
    if(o.stockEstimate?.kind==='exact-public'&&o.stockEstimate.remainingById[c.chess[s.id].baseId]===0)continue;
    const next=projectVisibleGain(o,{uid:-1000-slot,id:s.id,kind:'chess',items:[]},c),after=lineup({...next.observation,own:{...next.observation.own,funds:Math.max(0,o.own.funds-(reward?0:s.price))},planningGainDelta:1}),r=c.chess[s.id],margin=after.score-best.score,n=(groups.get(r.baseId)||[]).length,useful=best.roles.some(x=>x.baseId===r.baseId&&promotionRelevant(r,x,o,c,options)),core=!!plan.home&&r.bonds.includes(plan.home);
    const key=plan.missing.includes(r.canonicalFullName),copies=n&&useful&&!next.projection.autoMergePossible&&cardPurpose(o,c,r,options).preferred?Math.min(1,n*.5):0,qualityOption=!r.isGolden&&core&&all.length>=7?.4:0,contest=competitionFor({id:s.id},o,c)*(ctx.tuning?.competitionWeight??.35);
    const starterProgress=ctx.tuning?.starterProgress&&plan.route==='aegir'&&!best.counts.egirShip?.active&&core&&(after.counts.egirShip?.count||0)>(best.counts.egirShip?.count||0)?3:0;
    const counter=options.counterPlanning?counterOption(o,next.observation,c,options):null,counterGain=Math.max(0,counter?.gain||0);
    const longTerm=routeSpec(o,options).keys.some(x=>x.name===r.canonicalFullName&&routeKeyValue(x,semanticContext(o,c,options))>=2)||counterGain>0||copies>0||core&&!all.some(p=>c.chess[p.id]?.canonicalFullName===r.canonicalFullName)&&new Set(all.filter(p=>c.chess[p.id]?.bonds.includes(plan.home)).map(p=>c.chess[p.id].canonicalFullName)).size<(c.bonds[plan.home]?.thresholds?.at(-1)||0);
    const acquisitionLoss=reward||longTerm?0:Math.max(0,s.price-(chessFinance(s.id,c)?.sale||0))*(options.tempoK||0)*3;
    const value=margin*3+copies+qualityOption+starterProgress+counterGain*3+(key?1.5:0)+(reward?3:0)-s.price*.25-contest-acquisitionLoss;
    const offer={action,value,reason:counterGain>0?'按已公开特训／当波缺口提前保留并兑现通用对策：'+r.name:starterProgress?'先取得能推进阿戈尔启动的不同名本家，避免刷掉已展示的有效进展':key?'补关键机制牌：'+r.name:next.projection.autoMergePossible?'兑现已有对子并领取原生晋升奖励':'补当前有效角色或本家／外援结构',id:s.id,name:r.name,price:s.price,margin,...(continuousTempo(options)?{currentMargin:!next.projection.autoMergePossible&&o.own.hand.some(x=>!x)?Math.max(0,after.currentScore-best.currentScore):after.currentScore-best.currentScore,futureMargin:!next.projection.autoMergePossible&&o.own.hand.some(x=>!x)?Math.max(0,after.futureScore-best.futureScore):after.futureScore-best.futureScore,rawRequiredFieldCurrentMargin:after.currentScore-best.currentScore,acquisitionCanRemainOnBench:!next.projection.autoMergePossible&&o.own.hand.some(x=>!x)}:{}),copies,qualityOption,contest,starterProgress,counter,acquisitionLoss,longTerm,routeIntent:routeOfferIntent(o,c,r,options),promotion:next.projection.autoMergePossible,key,core,usefulPair:!!copies};offers.push(offer);
    if(continuousTempo(options)||value>.35||reward||options.tempoK!==undefined&&(key||copies||qualityOption))emit(action,value+(plan.development&&reward?60:plan.development&&plan.route==='sargon'&&key?85:0),offer.reason,{offer});
   }else if(s.kind==='item'){
    const f=itemFinance(s.id,c);if(f){const value=reward?8:f.kind==='permanent-income'?Math.min(4,14-o.public.round)*f.count-s.price:f.kind==='next-income'?f.count-s.price+.6:0;if(value>0)emit(action,value,'可执行资金储备／收入装备；不计作当前战力');}else{const value=Math.max(shopItemValue(o,c,s.id,{best,options}),consumableShopValue(o,c,s.id,{best,options}));if(value>s.price*.7)emit(action,value-s.price*.4,'已有明确出场对象的交互装备；与找牌和储蓄比较');}
   }
  }
  const mergePlans=plan.development?visibleMergePlans(o,c,{evaluate:lineup,best,route:plan.route,competition:id=>competitionFor({id},o,c)*(options.competitionWeight??.35),actionsLeft:ctx.actionsLeft,includeForeign:options.promotionPlanning===true,flexibleMerges:options.flexibleMerges===true}):[];
  for(const combo of mergePlans.filter(x=>x.action))emit(combo.action,55+combo.value,combo.reason,{plan:combo.plan,combo:{id:combo.id,cost:combo.cost,need:combo.need,rewardTier:combo.rewardTier,margin:combo.margin,...(continuousTempo(options)?{currentMargin:combo.currentMargin,futureMargin:combo.futureMargin}:{})}});
  for(const x of [...consumableCandidates(o,c,{best,options}),...specialEquipmentCandidates(o,c,{best,options,evaluate:lineup}),...copyCandidates(o,c,{best,options,evaluate:lineup})])emit(x.action,x.value,x.reason,x);
  const recipient=all.find(p=>p.kind==='chess');
  for(const it of all.filter(p=>p.kind==='item')){
    const f=itemFinance(it.id,c);if(f){
     if(recipient&&f.kind!=='cash')emit({t:'g.equip',itemUid:it.uid,targetUid:recipient.uid},25,'启用已经持有的收入玩偶');
     else if(recipient){
      const canFund=plan.level<o.own.shop.maxLevel&&o.own.funds<o.own.shop.upgradePrice&&o.own.funds+f.min>=o.own.shop.upgradePrice;
      const legacyFund=plan.development&&plan.route==='sargon'&&plan.level===5&&plan.missing.includes('缇缇')&&!mergePlans.some(x=>x.action);
      if(canFund&&(options.tempoK!==undefined||legacyFund))emit({t:'g.equip',itemUid:it.uid,targetUid:recipient.uid},40,'比较只兑现一件金币后升本的机会；不预支随机金币上界，不强制随后升本',{fundingUpgrade:true,fundingAmount:f.min});
      else if(offers.some(x=>x.value>1&&x.price>o.own.funds&&x.price<=o.own.funds+f.min))emit({t:'g.equip',itemUid:it.uid,targetUid:recipient.uid},20,'仅兑现一件金币以购买当前已展示提升');
     }continue;
    }
   const item=c.items[it.id],p=item?.params||{};if(item?.itemType!=='EQUIP'||p.damage>0||p.max_hp<0||item.requiresBondId||item.canGiveBond||item.giveBondId||/博士投影|灼燃维式重锤/.test(item.name))continue;
   const potency=(p.atk||0)+(p.def||0)+(p.max_hp||0)/10+(p.attack_speed||0)*4+(p.sp_recovery_per_sec||0)*100;
   if(potency<=0)continue;
   const targets=best.roles.filter(r=>(all.find(p=>p.uid===r.uid)?.items.length||0)<2).sort((a,b)=>((p.atk?b.ground:0)+(p.def?b.tank:0)+(p.max_hp?b.tank:0)+(p.sp_recovery_per_sec?b.direct+b.ground:0))-((p.atk?a.ground:0)+(p.def?a.tank:0)+(p.max_hp?a.tank:0)+(p.sp_recovery_per_sec?a.direct+a.ground:0)));
   if(targets[0])emit({t:'g.equip',itemUid:it.uid,targetUid:targets[0].uid},15,'已有无负面静态装备交给可兑现的出场角色');
  }
  // A sale is justified by a displayed replacement, never idle bench cleanup.
  let sales=null;for(const offer of offers.filter(x=>x.value>1&&!checkAction(o,x.action,c).plausible).sort((a,b)=>b.value-a.value).slice(0,2)){
   if(offer.price<=o.own.funds&&!o.own.hand.some(x=>!x)){
    sales??=saleOptions(o,c,best,options,lineup);
    const capacity=capacityDecision(o,c,{best,sales,options});
    if(capacity&&capacity.action.t!=='g.sell')emit(capacity.action,offer.value,capacity.reason+'；为已展示的'+offer.name+'留购买位',{replacementOffer:offer,replacementJoint:true,capacityFor:{id:offer.id,slot:offer.action.slot},salePremium:0});
   }
   sales??=saleOptions(o,c,best,options,lineup);for(const sale of sales.slice(0,5)){
    const {p,cost,...terms}=sale;if(o.own.funds+(chessFinance(p.id,c)?.sale||0)<offer.price)continue;
    // Liquidating the same identity/quality merely to buy it back cannot
    // inherit the old pair bonus. Native economic cycles are handled above.
    if(continuousTempo(options)&&p.id===offer.id)continue;
    if(continuousTempo(options)||cost*3+1<offer.value){
     let replacementOffer=offer;
     if(continuousTempo(options)){
      // Evaluate the combined roster: separate sale and purchase margins miss
      // thresholds when the purchased unit restores the sold unit's covenant.
      const q=projectVisibleGain(remove(o,p),{uid:-99000,id:offer.id,kind:'chess',items:[]},c).observation,after=lineup(q);
      replacementOffer={...offer,currentMargin:after.currentScore-best.currentScore,futureMargin:after.futureScore-best.futureScore};
     }
     emit({t:'g.sell',uid:p.uid},offer.value-cost*3-.5,'为已展示的'+offer.name+'连续卖买腾资金／位置；每步按原生新观察重评',{replacement:offer.id,replacementOffer,saleCost:cost,...terms,...(continuousTempo(options)?{replacementJoint:true}:{})});
     if(!continuousTempo(options))break;
    }
   }
  }
  const opening=best.roles.length>=3||o.public.round>=4,level=o.own.shop.level;
  const anchors=plan.route==='sargon'?[0,3,4,6,8,11]:[0,2,4,6,9,11];
  const breakthrough=plan.development&&plan.route==='sargon'&&level===5&&plan.missing.includes('缇缇');
  // K changes opportunity ranking, not which round legally permits upgrading.
  // Keep the old formula's schedule intact when tempo control is not enabled.
  const routeGate=plan.route==='kazimierz'?kazContract(o,c):null;
  const levelDue=(!routeGate||level<routeGate.maxSearchLevel)&&level<o.own.shop.maxLevel&&(options.tempoK!==undefined||(o.public.round>=anchors[level]||breakthrough)&&opening);
  const aegirUnstarted=plan.route==='aegir'&&level>=2&&!best.counts.egirShip?.active;
  if(levelDue){const milestone=breakthrough?30:aegirUnstarted&&(ctx.refreshes||0)<2?.1:plan.reserveSpecial?15:level<plan.targetLevel?12:1.1;emit({t:'g.levelUp'},milestone,options.tempoK!==undefined?'比较提前升本、当前补强、找牌与保留资金的代价；K不规定固定升本回合':breakthrough?'五本缺缇缇：可见碰牌优先，随后升六本取得新定向刷新与六本过渡输出':'当前阵容已形成过渡身体：升本接近'+(plan.route==='sargon'?plan.missing.join('／')||'后期输出':'本家多核与外援')+'；不要求低本全精锐');}
  // A bounded, optional one-sale route. Rank the complete funding opportunity,
  // including lost field/pair/counter value; execute only the first native action
  // and re-observe. No forced sale queue and no future shop content is assumed.
  if(options.tempoK!==undefined&&levelDue&&o.own.funds<o.own.shop.upgradePrice){
   const eligible=assets(o).filter(p=>p.kind==='chess'&&o.own.funds+(chessFinance(p.id,c)?.sale||0)>=o.own.shop.upgradePrice);
   if(eligible.length){
    sales??=saleOptions(o,c,best,options,lineup);
    for(const {p,cost,...terms}of sales.filter(x=>eligible.some(p=>p.uid===x.p.uid)).slice(0,4)){
     const after=lineup(remove(o,p)),amount=chessFinance(p.id,c).sale;
     emit({t:'g.sell',uid:p.uid},0,'比较卖出'+name(p,c)+'筹资升本；计入当场战力、对子与对策损失，成交后重新决策',
      {fundingUpgrade:true,fundingAmount:amount,saleCost:cost,...terms,fundingNeeds:after.unmetNeeds,upgradeIntent:{level:level+1,price:o.own.shop.upgradePrice,scope:'one-sale-then-reobserve',unknownNextShop:true}});
    }
   }
  }
  if(options.multiSaleUpgrade&&levelDue&&o.own.funds<o.own.shop.upgradePrice){sales??=saleOptions(o,c,best,options,lineup);for(const x of upgradeSaleSequences(o,c,{best,plan,options,evaluate:lineup,sales,actionsLeft:ctx.actionsLeft}))emit(x.action,0,x.reason,x);}
  const urgent=best.unmetNeeds.some(x=>['opening-holder','recovery','anti-air'].includes(x.id));
  const unaffordable=offers.map(x=>({...x,retentionIntent:routeOfferIntent(o,c,c.chess[x.id],options)})).filter(x=>(x.value>1||x.retentionIntent.value>0)&&x.price>o.own.funds&&(x.key||x.core||x.usefulPair||x.counter?.gain>0||x.retentionIntent.value>0||urgent&&x.margin>=2)).sort((a,b)=>b.retentionIntent.value-a.retentionIntent.value||b.value-a.value),heldCombos=mergePlans.filter(x=>x.hold),hold=unaffordable.length>0||heldCombos.length>0;
  const seekingMinimalist=plan.route==='sargon'&&level>=3&&!all.some(p=>name(p,c)==='至简'),seekingTiti=plan.route==='sargon'&&level>=5&&!all.some(p=>name(p,c)==='缇缇');
  const reserve=seekingTiti?4:seekingMinimalist?1:2,specialReady=plan.development?plan.specialReady:plan.route==='sargon'&&(ctx.specialRefreshes||0)>0&&!plan.reserveSpecial&&(seekingMinimalist||seekingTiti);
  const counterReady=offers.some(x=>x.counter?.gain>0&&checkAction(o,x.action,c).plausible);
  const immediate=offers.some(x=>(x.key||x.counter?.gain>0)&&checkAction(o,x.action,c).plausible),visibleMerge=mergePlans.some(x=>x.action);
  // A native directed refresh can reveal an unaffordable key worth freezing.
  // Applying the ordinary "reserve full key price" rule here instead spends
  // the last coins on a sidegrade and delays the saved targeted opportunity.
  // A revealed unaffordable key can be frozen or funded after observation.
  // Requiring the full purchase reserve before looking caused speculative sales.
  const refreshReserve=0;
  if((options.tempoK!==undefined||!hold&&!counterReady&&!plan.reserveSpecial&&!visibleMerge)&&(ctx.refreshes||0)<Math.min(12,o.public.round+2)&&o.own.funds-(o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice)>=refreshReserve)emit({t:'g.refresh'},specialReady?(plan.development&&!immediate?80:25):aegirUnstarted||seekingMinimalist||seekingTiti?8:.2,specialReady?(plan.route==='yan'?'使用本轮到期的炎定向刷新；比较可见本家与升本后的找牌机会':plan.reserveSpecial?'比较提前消费萨尔贡特殊刷新的当前补强与保留代价':'到达关键牌等级：使用留存的萨尔贡定向刷新，再比较可见核心、对策与碰牌'):'用本轮剩余现金找可抽核心、有效重复叠层与已有对子；揭示后再决定购买或冻结');
  if(hold&&!o.own.shop.frozen)emit({t:'g.freeze'},plan.development&&heldCombos.length?9:.1,'保留当前买不起的有效提升／连续碰牌：'+[...unaffordable,...heldCombos].map(x=>x.name).join('、'));
  if(!hold&&o.own.shop.frozen)emit({t:'g.freeze'},.05,'解除不再需要保留的商店，恢复自动刷新');
  const retention=hold?Math.min(10,Math.max(4,...unaffordable.map(x=>3+Math.max(x.key?3:0,Math.min(8,x.retentionIntent?.value||0))+(x.counter?.gain>0?3:0)+(x.usefulPair?1:0)),...heldCombos.map(x=>4+x.rewardTier*.5))):0;
  rankTempoCandidates(candidates,o,{best,plan,options,refreshes:ctx.refreshes||0,retention});
  if(options.promotionPlanning&&plan.objectives&&!o.own.shop.rewardOffer){
   const variants=promotionOptions(o,c,{best,merges:mergePlans,evaluate:lineup,objectives:plan.objectives,
    competition:id=>competitionFor({id},o,c)*(options.competitionWeight??.35),actionsLeft:ctx.actionsLeft,familyDiscipline:options.familyDiscipline,flexibleMerges:options.flexibleMerges});
   candidates.push(...rankPromotionOptions(variants,candidates,o,{objectives:plan.objectives,best}).filter(x=>!x.action||!ctx.blocked?.has(JSON.stringify(x.action))));
  }
  if(options.liquidityPlanning)candidates.push(...liquidityPlans(o,c,{ctx,best,plan,evaluate:lineup,retention,visibleAlternatives:(q,funded)=>offers.filter(x=>x.action.t==='g.buy'&&checkAction(q,x.action,c).plausible).map(offer=>{
   const next=projectVisibleGain(q,{uid:-88000-offer.action.slot,id:offer.id,kind:'chess',items:[]},c),afterBuy=lineup(next.observation),same=assets(q).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===c.chess[offer.id].baseId),n=same.filter(p=>!c.chess[p.id].isGolden).length,useful=funded.roles.some(r=>r.baseId===c.chess[offer.id].baseId&&promotionRelevant(c.chess[offer.id],r,q,c,options)),counter=options.counterPlanning?counterOption(q,next.observation,c,options):null;
   return{action:offer.action,value:0,offer:{...offer,currentMargin:afterBuy.currentScore-funded.currentScore,futureMargin:afterBuy.futureScore-funded.futureScore,copies:n&&useful&&!next.projection.autoMergePossible?1:0,promotion:next.projection.autoMergePossible,counter}};
  })}).filter(x=>!ctx.blocked?.has(JSON.stringify(x.action))));
  semanticCandidateAdjustment(candidates,o,c,{best,plan,options});
  if(plan.route==='kazimierz'){const phase=kazContract(o,c),heldNames=new Set(all.filter(p=>p.kind==='chess').map(p=>name(p,c)));for(const candidate of candidates){const offer=candidate.offer||candidate.replacementOffer;if(!offer)continue;const r=c.chess[offer.id],required=phase.missing.includes(r.canonicalFullName)||!heldNames.has(r.canonicalFullName)&&phase.missing.some(id=>r.bonds.includes(id));if(required){const value=16*(.5+.5*(options.tempoK||0));candidate.value+=value;candidate.routeCompletion={value,missing:phase.missing,reason:'卡西米尔发动条件的可见补齐；独立于普通单卡战力分'};}}}
  prioritizeYanMerge(null,candidates,o,best,plan,options);
  applyFixedActionPreference(candidates,o,c,{best,options});
  adjustRouteCandidates(candidates,o,c,{best,plan,options});
  refineAcquisitionCandidates(candidates,o,c,{best,plan,options});
  refinePurchaseCosts(candidates,o,c,{best,plan,options});
  candidates.sort((a,b)=>b.value-a.value);
  if(options.tempoMechanics==='route-v2'){candidates.push(...accessBanking(o,c,{best,plan,ctx,top:candidates[0]}));candidates.sort((a,b)=>b.value-a.value);}
  reconcileExpiringCash(candidates,o,plan);
  const detour=economicRoute(o,c,candidates[0],ctx);
  if(detour){
   const retained=candidates.find(x=>x.offer&&x.action?.t==='g.buy'&&x.action.slot===detour.action.slot);
   // An immediate buy/sell loop must pay the opportunity cost of retaining
   // that visible card. Otherwise the economy helper silently liquidates a
   // missing family key before the tempo policy gets to reconsider ownership.
   if(!continuousTempo(options)||(retained?.value||0)<=detour.value-(candidates[0]?.value||0))candidates.unshift(detour);
  }
 }
 candidates.sort((a,b)=>b.value-a.value);return{action:candidates[0]?.action||null,reason:candidates[0]?.reason||(plan.reserveSpecial?'保留佩佩特殊刷新到关键牌所在等级':'本轮没有已识别的有效动作'),plan:candidates[0]?.plan,deferredMerge:candidates[0]?.deferredMerge,offer:candidates[0]?.offer,tempo:candidates[0]?.tempo,candidates:options.tempoK===undefined?candidates.slice(0,6):candidates,assessment:best,routePlan:plan};
}
