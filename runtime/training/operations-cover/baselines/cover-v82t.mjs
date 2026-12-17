import {k0KazProgress,k0CoverFloor,k0SixPermission} from './k0-target-v82t.mjs';
// Conditional (1) candidate. Inputs are the formal visible observation only.
// Scores are interpretable role proxies, not predicted leakage or certified DPS.
import {developmentValue,attachUpgradeOptions} from './development-v34.mjs';
import {assets,countMembers} from '../identity.mjs';
import {role} from '../needs.mjs';
import {competitionFor,teamPreferences} from '../team-preferences.mjs';
import {projectVisibleGain} from '../gain-projection.mjs';
import {checkAction} from '../native-actions.mjs';
import {offsetTile} from '../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/dir.js';
import {BRANCHES,bandPreferences,additionalBranchValue} from '../branch-preferences.mjs';
import {financeDecision} from './economy-plan-v34.mjs';
import {itemFinance} from '../economy-rules.mjs';
import {compositionPlan,compositionScore,compositionReadiness,reserveOptions} from './composition-plan-v34.mjs';
import {economicRoute} from '../economic-route.mjs';
import {offensiveBondBenefit} from '../bond-benefit.mjs';
export {BRANCHES};
export const VERSION='cover-native-v82t-old-backbone';
export const PROFILES={
 balanced:{bond:1,quality:1,competition:.7,refresh:7,copyRound:4,levelRound:3},
 defensive:{bond:1.25,quality:1,competition:.7,refresh:8,copyRound:4,levelRound:3},
 quality:{bond:.85,quality:1.5,competition:.7,refresh:8,copyRound:5,levelRound:3},
 bondAware:{bond:.85,quality:1.5,competition:.7,refresh:8,copyRound:5,levelRound:3,mechanicalBonds:true},
 cautious:{bond:1,quality:1,competition:.7,refresh:7,copyRound:4,openingSafety:true,levelRound:3},
 fastLevel:{bond:1,quality:1,competition:.7,refresh:7,copyRound:4,levelRound:2},
 openingRepair:{bond:1,quality:1,competition:.7,refresh:7,copyRound:4,levelRound:3,openingRepair:true},
};
const sums=(rs,k)=>rs.reduce((n,r)=>n+(r[k]||0),0);
function kit(p,c,o){
 const r=role(p,c,o),rec=c.chess[p.id],st=rec.stats,sk=rec.skill;
 // The old fallback undervalued early chain casters and three-block bodies.
 const cc=rec.trait?.bb?.['attack@sluggish']>0;
 if(cc&&!r.controls.length)r.controls=[{kind:'slow',air:!!rec.canHitFly,targetApplicable:true,source:'locked-native-trait',range:'unverified'}];
 if(!r.controls.length&&(sk?.bb?.['attack@sluggish']||0)>0)r.controls=[{kind:'slow',air:!!rec.canHitFly,skill:true,startupSeconds:r.startupSeconds,targetApplicable:null,source:'locked-skill-blackboard',range:'unverified'}];
 if(r.source==='public-template-lower-confidence'){
  if((st.blockCnt||0)>=3)r.tank=Math.max(r.tank,Math.min(1.05,(st.def||0)/500*(st.maxHp||0)/2400));
  if(['phys','arts','true'].includes(rec.dmgType)){
   const dps=(st.atk||0)/Math.max(.3,st.bat||1.5),aoe=rec.trait?.bb?.['attack@max_target']||1;
   r.ground=Math.max(r.ground,Math.min(1,dps/500)*(aoe>1?1.25:1));
   if(rec.canHitFly)r.air=Math.max(r.air,r.ground*.85);
  }
 }
 // A thrown recovery zone is skill-dependent, not an always-on healer. The
 // public locked skill supplies its duration/cost/startup; range/contact still
 // belong to placement. Multiple copies retain additive potential, not a
 // promise of seamless coverage.
 if(r.regen>0&&(sk?.bb?.hp_recovery_per_sec_ratio||0)>0&&(sk?.bb?.projectile_delay_time||0)>0){
  const active=sk.bb.projectile_delay_time,recharge=Math.max(1,sk.spCost||1),startup=r.startupSeconds??30,duty=Math.min(1,active/recharge)/(1+startup/45),potential=r.regen;
  r.regen*=duty;r.recoveryAvailability={kind:'skill-zone',potential,duty,startupSeconds:startup,activeSeconds:active,rechargeCost:recharge,coverage:'unverified-until-placement',continuous:false};
 }
 r.block=st.blockCnt||0;r.atk=st.atk||0;r.skill=sk?.name;r.healConditional=!!r.attackHealing;
 return r;
}
function effectiveControl(r,c,o){
 const rec=c.chess[assets(o).find(p=>p.uid===r.uid)?.id];if(!rec)return[];
 const sk=rec.skill,bb=sk?.bb||{};
 return r.controls.map(x=>{
  let duty=1,startup=x.startupSeconds??r.startupSeconds??0;
  if(x.skill){
   const duration=Math.max(0,sk?.duration||0,Number(bb.stun)||0,Number(bb.sleep)||0,Number(bb.not_combat)||0),cost=Math.max(1,sk?.spCost||1);
   duty=sk?.spType==='ON_DEPLOY'?.3:sk?.spType==='INCREASE_WITH_TIME'?Math.min(1,duration/(duration+cost)):.25;
   duty*=1/(1+startup/45);
  }
  if(x.weightDependent)duty*=.3;
  const targets=o.own.nextEnemies.filter(e=>!e.fly||x.air),count=targets.reduce((s,e)=>s+e.count,0),keys=x.kind==='slow'?['sluggish','slow']:x.kind==='bind'?['bound','bind']:x.kind==='fear'?['feared','fear']:[x.kind];
  const vulnerable=targets.reduce((s,e)=>{const st=c.enemies[e.enemyKey]?.stats,immune=keys.some(k=>st?.immunities?.[k]||st?.otherImmunities?.includes(k));return s+(immune?0:e.count);},0),targetFraction=count?vulnerable/count:x.targetApplicable===false?0:.5;
  const value=((x.probabilistic||x.conditional)?.15:.3)*duty*targetFraction;
  return{uid:r.uid,kind:x.kind,value,duty,startupSeconds:startup,targetFraction,status:'availability-proxy-range-and-contact-unverified'};
 });
}
export function coverAssessment(o,c,uids,profile=PROFILES.balanced,prepared=null){
 const selected=new Set(uids),all=assets(o),ps=all.filter(p=>p.kind==='chess'&&selected.has(p.uid)),rs=ps.map(p=>prepared?.roles.get(p.uid)||kit(p,c,o));
 const counts=countMembers(o,c,uids),get=id=>counts.bonds[id]?.disabled?0:counts.bonds[id]?.count||0;
 const fly=o.own.nextEnemies.some(e=>e.fly),ground=o.own.nextEnemies.length===0||o.own.nextEnemies.some(e=>!e.fly),unmet=[];
 const tank=sums(rs,'tank'),damage=sums(rs,'ground'),air=sums(rs,'air'),direct=sums(rs,'direct'),regen=sums(rs,'regen');
 const controlAvailability=rs.flatMap(r=>prepared?.controls.get(r.uid)||effectiveControl(r,c,o)),control=controlAvailability.reduce((n,x)=>n+x.value,0);
 const need=(id,have,want)=>{if(have<want)unmet.push({id,available:have,required:want,confidence:'heuristic-only'});return Math.max(0,want-have);};
 const publicCount=o.own.nextEnemies.reduce((s,e)=>s+e.count,0);
 // Demand is a property of the public pressure, not an artificial penalty for
 // obtaining the third unit. This keeps adding a useful body from creating a
 // new unrelated deficit merely because the roster length crossed three.
 const sustainNeeded=o.public.round>=3||publicCount>=6;
 const deficits=need('frontline',tank,ground?1:0)+need('effective-kill',damage,.7)+need('sustain',direct+regen+Math.min(.4,sums(rs,'self')),sustainNeeded?.7:0)+need('anti-air',air,fly?.9:0);
 // Ordinary treatment never supplies recovery to unhealable recipients.
 const expendableGrowthBodies=rs.filter(r=>r.unhealable&&tank-r.tank>=1&&damage-r.ground>=.7&&direct+regen>=.7&&(!fly||air-r.air>=.9)).map(r=>r.uid);
 let recoveryGap=0;for(const r of rs)if(r.unhealable&&regen<.35&&r.self<.5&&!expendableGrowthBodies.includes(r.uid)){recoveryGap+=.6;unmet.push({id:'compatible-recovery:'+r.uid});}
 const n=Math.max(1,(o.own.deployCap||8)),breadth=Math.min(n,ps.length);
 const composition={...compositionPlan(o,c,profile),mechanicalBonds:!!profile.mechanicalBonds},bondBenefit=profile.mechanicalBonds?offensiveBondBenefit(o,c,ps,rs,counts.bonds,composition):{value:0,status:'not-enabled'},bond=compositionScore(counts.bonds,composition)+bondBenefit.value;
 for(const [id,target] of Object.entries(composition.targets)){
  const required=Math.min(2,target);
  if(o.public.round>=3&&get(id)<required)unmet.push({id:'bond:'+id,available:get(id),required,confidence:'composition-goal-not-combat-guarantee'});
 }
 const elite=rs.filter(r=>r.elite),eliteUtility=elite.reduce((s,r)=>s+r.tank+r.ground+r.direct+r.regen,0);
 const names=new Map();for(const p of ps){const name=c.chess[p.id].canonicalFullName;names.set(name,(names.get(name)||0)+1);}
 const touchThreshold=c.bands.band_amedic.buffs.find(b=>b.key==='auto_chess_change_map'&&b.bbStr?.common_condition?.endsWith('_ge'))?.bb.cnt||2;
 const touchPresent=o.public.players.some(p=>p.alive!==false&&p.bandId==='band_amedic'),usefulElites=elite.filter(r=>r.tank+r.ground+r.direct+r.regen>=.6).length;
 const touchPotential=touchPresent?(usefulElites>=touchThreshold?2:usefulElites*.3):0;
 const additional=additionalBranchValue(o,c,ps,rs,counts);
 const band=(o.own.bandId==='band_ioleta'?eliteUtility*Math.min(.8,elite.length*.1):o.own.bandId==='band_dusk'?rs.filter(r=>names.get(r.name)>1).reduce((s,r)=>s+r.ground+r.direct+r.regen,0)*.3:0)+touchPotential+additional.value;
 // Useful extra bodies retain marginal value; two medics / every high-quality
 // upgrade must not all collapse to the old tiny saturated role sum.
 const useful=rs.reduce((s,r)=>s+r.ground*1.6+r.tank*1.7+r.direct*1.5+r.regen*1.2,0);
 const folded=rs.filter(r=>r.name==='折桠'),supportWindow=rs.some(r=>r.name==='锡人'&&r.elite&&r.regen>0)&&rs.some(r=>r.name==='调香师'&&r.regen>0),lateOrRanged=o.public.round>=6||o.own.nextEnemies.some(e=>(c.enemies[e.enemyKey]?.stats?.rangeRadius||0)>1.5);
 const unhealableBurden=folded.reduce((s,r)=>s+(expendableGrowthBodies.includes(r.uid)?.25:1),0)*(lateOrRanged?2.8:.5)*(supportWindow?.55:1);
 const development=developmentValue(o,c,ps,rs,counts.bonds,composition);
 const k0Progress=k0KazProgress(o,c,ps,rs,counts.bonds);
 const score=k0Progress.value+development.value-unhealableBurden-22*(deficits+recoveryGap)+breadth*.9+useful+Math.min(3,tank)*2+Math.min(2,direct+regen)*2+Math.min(1.2,control)*3+(fly?Math.min(2,air)*4:0)+profile.bond*bond+profile.quality*(eliteUtility*.6+band);
 return{selectedUids:uids,score,composition,bondBenefit,roles:rs,counts:counts.bonds,unmetNeeds:unmet,controlAvailability,branchMechanism:additional,components:{k0Progress,development,expendableGrowthBodies,deficits,recoveryGap,unhealableBurden,breadth,useful,bond,band,eliteUtility,touchPotential},status:'conditional-proxy-not-leak-prediction',zeroLeakSatisfied:'unknown',touchCoverage:'Fixed map medic exists if team Touch is alive; actual range not certified by this roster proxy.'};
}
export function coverLineup(o,c,profile=PROFILES.balanced){
 profile={...profile,composition:compositionPlan(o,c,profile)};
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),cap=(o.own.deployCap||8);
 if(all.length<=cap){const a=coverAssessment(o,c,all.map(p=>p.uid),profile);a.reserveOptions=reserveOptions(o,c,a);a.reserveUids=a.reserveOptions.map(x=>x.uid);return attachUpgradeOptions(o,c,a,(q,ids)=>coverAssessment(q,c,ids,profile));}
 // Compare unconstrained and backbone-first starts; a single replacement
 // cannot always cross the three-member threshold. Cache role/control work.
 const prepared={roles:new Map(),controls:new Map()},memo=new Map();
 for(const p of all){const r=kit(p,c,o);prepared.roles.set(p.uid,r);prepared.controls.set(p.uid,effectiveControl(r,c,o));}
 const evalSet=ids=>{const key=[...ids].sort((a,b)=>a-b).join(',');if(!memo.has(key))memo.set(key,coverAssessment(o,c,ids,profile,prepared));return memo.get(key);};
 const starts=[[],['steadShip','steadShip','steadShip','deputShip','deputShip'],['steadShip','steadShip','deputShip','deputShip','deputShip']];
 if(o.own.shop.level>=3&&o.own.bandId==='band_emperor')starts.push(['steadShip','deputShip','steadShip','deputShip','steadShip','raidShip','kazimierzShip','kazimierzShip']);
 if(profile.composition.offense)starts.push(['deputShip','steadShip',profile.composition.offense,'steadShip','deputShip','steadShip',profile.composition.offense]);
 let best=null;
 for(const order of starts){let chosen=[],rest=[...all];
  while(chosen.length<cap&&rest.length){const bond=order[chosen.length],names=new Set(chosen.map(uid=>c.chess[all.find(p=>p.uid===uid).id].canonicalFullName));
   const matches=bond?rest.filter(p=>c.chess[p.id].bonds?.includes(bond)&&!names.has(c.chess[p.id].canonicalFullName)):[];
   const ranked=(matches.length?matches:rest).map(p=>({p,a:evalSet([...chosen,p.uid])})).sort((a,b)=>b.a.score-a.a.score);
   chosen.push(ranked[0].p.uid);rest=rest.filter(p=>p.uid!==ranked[0].p.uid);
  }
  const a=evalSet(chosen);if(!best||a.score>best.score)best=a;
 }
 const ownedCount=id=>new Set(all.filter(p=>c.chess[p.id].bonds?.includes(id)).map(p=>c.chess[p.id].canonicalFullName)).size;
 const floor=k0CoverFloor(o,c,profile.composition,ownedCount);
 const meetsFloor=a=>cap<6||k0SixPermission(o,a)||Object.entries(floor).every(([id,n])=>(a.counts[id]?.count||0)>=n);
 const feasible=[...memo.values()].filter(meetsFloor).sort((a,b)=>b.score-a.score);
 if(feasible.length)best=feasible[0];
 let chosen=best.selectedUids;
 for(let sweep=0;sweep<2;sweep++){let changed=false;for(let i=0;i<chosen.length;i++){for(const p of all){if(chosen.includes(p.uid))continue;const a=evalSet(chosen.map((uid,j)=>j===i?p.uid:uid));if(meetsFloor(a)&&a.score>best.score+.001){chosen=a.selectedUids;best=a;changed=true;}}}if(!changed)break;}
 best.reserveOptions=reserveOptions(o,c,best);best.reserveUids=best.reserveOptions.map(x=>x.uid);best.backboneFloor=floor;return attachUpgradeOptions(o,c,best,(q,ids)=>coverAssessment(q,c,ids,profile));
}
function hypothetical(o,p,c){return projectVisibleGain(o,p,c).observation;}
// Retention is checked separately from spending. Freezing is not protection
// against a manual refresh: the native refresh still replaces frozen offers.
// Use only displayed offers, current quotes and the publicly known pool.
export function coverShopRetention(o,c,{profile=PROFILES.balanced,best=null,evaluate=q=>coverLineup(q,c,profile),repairSearch=false}={}){
 const none={hold:false,action:null,targets:[]};
 if(o.public.phase!=='PREP'||!o.own.alive||o.own.ready)return none;
 best??=coverLineup(o,c,profile);
 const all=assets(o),targets=[];
 for(const [slot,s] of o.own.shop.slots.entries()){
  const r=c.chess[s?.id];
  if(!s||s.sold||s.kind!=='chess'||!r||!Number.isFinite(s.price))continue;
  if(o.public.bannedChess?.includes(r.baseId)||o.own.diyBanned?.includes(r.baseId)||o.stockEstimate?.kind==='exact-public'&&o.stockEstimate.remainingById[r.baseId]===0)continue;
  const after=evaluate(hypothetical(o,{uid:-1000-slot,id:s.id,kind:'chess',items:[]},c)),margin=after.score-best.score;
  const copies=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r.baseId&&!c.chess[p.id]?.isGolden).length;
  const mergeN=c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3;
  const usefulPair=!r.isGolden&&copies>=mergeN-1&&(best.roles.some(x=>x.baseId===r.baseId)||best.upgradeOptions?.some(x=>x.id===r.baseId)),deferredMerge=usefulPair&&(margin<=0||!o.own.hand.some(x=>!x));
  const safePromotion=after.components.deficits<=best.components.deficits+.01&&after.roles.length>=Math.min(5,best.roles.length),promotionOption=usefulPair?(safePromotion?2.5:.8):0;
  const usefulMergeTarget=usefulPair&&margin*5+promotionOption+1.5>0;
  const repairReserve=Math.min(...Object.values(c.config.economy.chessPrice).map(x=>x.normal).filter(Number.isFinite))+(o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice);
  // Capacity is handled by the ordinary purchase/finance decision. A full
  // bench alone must not freeze the same offer through repeated income rounds
  // when there is already enough cash to search and replace a weaker body.
  const deferWithoutSearchBudget=deferredMerge&&usefulMergeTarget&&!repairSearch&&best.roles.length>=(o.own.deployCap||8)&&o.own.funds<repairReserve;
  if((s.price>o.own.funds&&(margin>.5||usefulMergeTarget))||deferWithoutSearchBudget)targets.push({slot,id:s.id,name:r.name,price:s.price,margin,usefulPair,deferredMerge});
 }
 if(!targets.length)return o.own.shop.frozen?{hold:false,action:{t:'g.freeze'},targets:[],reason:'当前没有需保留的商品：取消冻结，恢复下轮自动刷新'}:none;
 return{hold:true,action:!o.own.shop.frozen&&checkAction(o,{t:'g.freeze'},c).plausible?{t:'g.freeze'}:null,targets,
  reason:'保留买不起的有效改善，或暂缓会削弱当前阵容的碰牌；停止刷新，下轮重读价格和库存'};
}
function itemUtility(it,r,c){
 const x=c.items[it.id],p=x?.params||{};if(!x||x.itemType!=='EQUIP')return null;
 if(x.kind==='consume_on_equip'){
  if(/盟约之币|精打细算|见钱眼开|紧急调度/.test(x.name))return 2;
  if(/身份牌/.test(x.name))return 1;
  return null;
 }
 if(x.kind!=='passive'||p.damage>0||(p.max_hp||0)<0||x.requiresBondId)return null;
 return Math.max(0,(p.atk||0)*(r.ground+r.air+r.direct+r.regen)*3+(p.def||0)*r.tank*4+(p.max_hp||p.maxHp||0)*(r.tank+.2)*2+(p.sp_recovery_per_sec||0)*(r.startupSeconds!==null?5:0));
}
export function coverDecision(o,c,ctx={}){
 const baseProfile={...(ctx.profile||PROFILES.balanced),repairSearch:ctx.repairSearch},profile={...baseProfile,composition:compositionPlan(o,c,baseProfile)},all=assets(o),candidates=[],prefs=teamPreferences(o,c),cache=new Map();
 const evaluate=q=>{const key=JSON.stringify(['board','hand','temp'].map(z=>q.own[z].map(p=>p&&[p.uid,p.id,p.items])));if(!cache.has(key))cache.set(key,coverLineup(q,c,profile));return cache.get(key);},best=evaluate(o);let finance=null,idleReason='没有正收益的受支持动作';
 const emit=(action,value,reason,detail={})=>{if(detail.plan&&detail.plan.steps.length>(ctx.actionsLeft??64))return;if(value>0&&checkAction(o,action,c).plausible&&!ctx.blocked?.has(JSON.stringify(action)))candidates.push({action,value,reason,...detail});};
 if(o.public.phase==='BAND_DRAFT'){
  const picks=Object.values(o.public.draft?.picks||{});if(picks.length<Math.min(3,o.public.players.length-1))emit({t:'g.bandSkip'},1000,'前期兜底尽量后选，观察队友已公开选择');
  const preferred=bandPreferences(ctx.branch||'auto');
  preferred.forEach((bandId,i)=>emit({t:'g.band',bandId},100-i,'当前获准研究的兜底分支；被选走时依法降级'));
 }else if(o.public.phase==='SP_DRAFT'||o.own.personalChoice){
  const personal=o.own.personalChoice,cards=personal?.cards||o.public.sp?.cards||[];
  // Only already-revealed enemy records are read. No future wave/axis/teacher.
  cards.forEach((card,i)=>{
   const enemy=c.enemies[card.enemyKey],st=enemy?.stats||{},isBounty=card.kind==='bounty',fly=!!(enemy?.isFlyEnemy||st.motion==='FLY');
   const air=best.roles.reduce((s,r)=>s+r.air,0),control=best.roles.some(r=>r.controls.some(x=>x.targetApplicable!==false));
   const pressure=isBounty?(card.count||1)*(Math.sqrt((st.maxHp||st.hp||1000)/1000)*(1+(st.atk||0)/500)+(card.tier||1)*.7+(fly&&air<1?8:0)+(st.def||0)/1000+(control?0:.5)):0;
   emit({t:'g.choice',idx:card.idx??i,...(personal?{choiceId:personal.id}:{})},isBounty?Math.max(.01,100-pressure):1,isBounty?'按已揭示悬赏的耐久、攻击、目标类型及当前缺口保守选取':'尚未训练的已揭示机变：固定合法顺序降级',{degradation:!isBounty,cardId:card.id,enemyKey:card.enemyKey,estimatedPressure:pressure,confidence:'static-conservative-proxy'});
  });
 }else if(o.public.phase==='PREP'&&!o.own.ready){
  const retention=coverShopRetention(o,c,{profile,best,evaluate,repairSearch:ctx.repairSearch});
  if(retention.hold)idleReason='保留当前商店至下轮；已检查可选理财，免费刷新可继续继承';
  const projected=(s,i)=>{const id=c.chess[s.id]?s.id:null;if(!id)return null;const next=hypothetical(o,{uid:-1000-i,id,kind:'chess',items:[]},c);return evaluate(next);};
  function offer(s,i,reward=false){if(!s||s.sold)return;const a=reward?{t:'g.reward',idx:i}:{t:'g.buy',slot:i};
   if(s.kind==='chess'&&c.chess[s.id]){
    const after=projected(s,i),margin=after.score-best.score,rec=c.chess[s.id],copies=all.filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===rec.baseId&&!c.chess[p.id]?.isGolden).length;
    const useful=best.roles.some(r=>r.baseId===rec.baseId)||best.upgradeOptions?.some(x=>x.id===rec.baseId),mergeN=c.config.economy.mergeCountOverrides?.[rec.baseId]||c.config.economy.mergeCount||3;
    const pair=copies&&useful?(copies>=mergeN-1?1.5:1):0,contest=competitionFor({id:s.id},o,c,prefs)*profile.competition;
    const merges=!rec.isGolden&&copies>=mergeN-1,promotionOption=merges?(after.components.deficits<=best.components.deficits+.01&&after.roles.length>=Math.min(5,best.roles.length)?2.5:.8):0;
    const reserveUpgrade=after.upgradeOptions?.find(x=>x.uids.includes(-1000-i)),reserveGrant=!after.selectedUids.includes(-1000-i)&&after.components.development.sources.some(x=>x.uid===-1000-i&&x.zone==='reserve');
    const guardOption=after.reserveOptions?.some(x=>x.uid===-1000-i&&x.kind==='guard-third');
    const option=!reward&&(guardOption||after.reserveOptions?.some(x=>x.uid===-1000-i)&&compositionReadiness(best).complete&&best.roles.filter(r=>r.elite).length>=4&&contest<=0);
    if(option&&margin<=.03&&!pair)emit(a,(guardOption?.6:.35)-.08*s.price,guardOption?'补齐手中第三名坚守，保留三坚守变阵底线':'主阵容已成形：低优先级保留第三助力／所选输出的变阵候选，不计当前战力',{reserveOption:true});
    if(margin>.03||pair||reward)emit(a,margin*5+pair+promotionOption+(reward?2:0)-contest-.12*s.price,merges?'比较碰后战力及商店等级+1的晋升奖励选择权；奖励内容尚未揭示':reserveUpgrade?'保留'+reserveUpgrade.copies+'张'+reserveUpgrade.name+'；精锐后可替换'+reserveUpgrade.replaces+'，当前不上场':reserveGrant?'整备区特质可生效：比较叠层储备与资金，不计前线战力':margin>.03?'补当前角色或有效盟约／质量缺口':'有用对子候选；同名不重复计盟约',{margin,contest,pair,promotionOption,rewardTier:merges?Math.min(c.config.economy.rewardOffer?.maxTier||6,o.own.shop.level+(c.config.economy.rewardOffer?.tierOffset||1)):null,upgradeOptions:after.upgradeOptions,development:after.components.development,namesAfter:after.roles.map(r=>r.name),needsAfter:after.unmetNeeds});
   }else if(s.kind==='item'){
    const f=itemFinance(s.id,c);
    if(f&&reward){const v=f.kind==='cash'?f.min:f.kind==='next-income'?f.count:f.count*Math.min(4,Math.max(0,(o.public.bossRound||14)-o.public.round));emit(a,1+v*.8,'领取已揭示的资金奖励；金币可暂存，收入玩偶按原生事件启用',{financeReward:f});}
    if(!f){const v=Math.max(0,...best.roles.map(r=>itemUtility(s,r,c)||0));if(v>0)emit(a,v-.2*s.price+(reward?2:0),'已审计装备／消耗品改善现有角色',{equipmentUtility:v});}
   }
  }
  o.own.shop.rewardOffer?.slots.forEach((s,i)=>offer(s,i,true));o.own.shop.slots.forEach((s,i)=>offer(s,i));
  for(const it of all.filter(p=>p.kind==='item')){
   const money=itemFinance(it.id,c);
   if(money){
    // Cash stays liquid until a displayed purchase needs it. Income dolls can
    // be consumed now without exposing their proceeds to this round's reset.
    if(money.kind!=='cash'){const target=all.find(p=>p.kind==='chess');if(target)emit({t:'g.equip',itemUid:it.uid,targetUid:target.uid},3,'启用已拥有的下轮／持续收入玩偶，不把金币装备无条件变成即将清空的余钱');}
    continue;
   }
   for(const r of best.roles){const target=all.find(p=>p.uid===r.uid);if(target.items.length>=2)continue;const v=itemUtility(it,r,c);if(v>0)emit({t:'g.equip',itemUid:it.uid,targetUid:r.uid},10+v,'把已有装备交给可兑现的角色；原生自动合成后重读');}
   if(o.own.bandId==='band_dusk'&&it.id==='chess_item_6_02_m')for(const p of all.filter(p=>p.kind==='chess'&&p.zone==='board'))for(const dir of ['RIGHT','DOWN','LEFT','UP']){
    const cells=(c.items[it.id].rangeGrid||[[0,0]]).map(([dr,dc])=>offsetTile(p.row,p.col,dr,dc,dir));
    if(all.filter(q=>q.kind==='chess'&&q.zone==='board'&&cells.some(([r,col])=>q.row===r&&q.col===col)).length!==1)continue;
    const next=hypothetical(o,{...p,uid:-99999,items:[]},c),margin=evaluate(next).score-best.score,rec=c.chess[p.id],tin=rec.canonicalFullName==='锡人'&&rec.isGolden;
    const emergencyOpening=profile.openingSafety&&o.public.round===2&&best.roles.length<=2&&o.own.nextEnemies.reduce((n,e)=>n+e.count,0)>=5;
    const ready=tin||emergencyOpening||best.unmetNeeds.length>0&&o.public.round>=3||o.public.round>=profile.copyRound;
    if(ready&&margin>.05)emit({t:'g.art',itemUid:it.uid,row:p.row,col:p.col,dir},margin*5+(tin?8:0)+p.items.length,'复制当前有用角色；精锐锡人优先，危险时允许其它角色救场',{copyTarget:p.uid,copyName:rec.name,margin});
   }
  }
  // Release idle/weak reserves, especially contested ones. Pair reserves retain
  // value. No proceeds are invented; only after native sale can funds be used.
  // Sales are emitted by completed replacement / finance plans below. Merely
  // being unselected or contested no longer authorises dismantling a pair.
  // No unconditional destruction merely because the bench is full. A real
  // purchase/reward plan or unavoidable overflow must justify releasing space.
  // A missing low-tier medic must not lock the player at level 1 forever.
  // Three usable bodies permit the normal anchor; from PREP3 one unsuccessful
  // repair refresh also permits level 2 to search the broader recovery pool.
  const openingReady=!profile.openingSafety||best.roles.length>=3||o.public.round>=3&&(ctx.refreshes||0)>=1||o.public.round>=4;
  if(o.own.shop.level===1&&o.public.round>=(profile.levelRound||3)&&best.roles.length>=2&&openingReady){
   // PREP3 is after round-2 combat. Buy immediate high-value repairs first,
   // then use the remaining quoted money on the level-2 eligibility anchor.
   emit({t:'g.levelUp'},best.unmetNeeds.length? .4:2,profile.openingSafety?'先补第三个有效身体；PREP3修补搜索无果时允许升二本找回复替代，避免卡死低本':profile.levelRound===2?'提前升本消融：PREP2在第二战之前，不冒充第二回合末':'第二战结束后的PREP3起比较升二本；仍允许先买当前救场牌');
  }
  const readiness=compositionReadiness(best);
  if(o.own.shop.level===2&&o.own.shop.upgradePrice===0)emit({t:'g.levelUp'},100,'升三本已免费：保留三坚守二助力骨架，逐步比较瑕光与233x，不要求付费追大盟约');
  if(o.own.shop.level>=2&&o.own.shop.level<6&&!(o.own.shop.level===2&&o.own.shop.upgradePrice>0)&&readiness.allElite&&!ctx.repairSearch&&o.public.round>=7)emit({t:'g.levelUp'},1.5,'上场阵容完整且已全精锐：比较升本拓宽后期输出，储备牌不算战力',{readiness});
  const cap=Math.min(profile.refresh,Math.max(1,o.public.round*2)),refreshPrice=o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice;
  // Stop targeting a single ideal card. Reserve the actual baseline quote for
  // a useful eligible unit, and cap paid searching per prep.
  const reserve=Math.min(...Object.values(c.config.economy.chessPrice).flatMap(x=>Number.isFinite(x?.normal)?[x.normal]:[]));
  // Do not spend the whole opening purse on two fragile ranged units merely
  // because each greedy purchase has positive marginal value. One repair
  // refresh is considered only when a legal current-level holder can still be
  // drawn from the public pool. It is a bounded hypothesis, not a draw guarantee.
  if(!retention.hold&&profile.openingRepair&&o.public.round===1&&!all.some(p=>p.kind==='chess')&&(ctx.refreshes||0)===0&&o.own.nextEnemies.some(e=>!e.fly)&&o.own.funds-refreshPrice>=reserve){
   const holds=id=>{const r=kit({uid:-1,id,items:[]},c,o);return r.tank>=.3||r.block>=2;};
   const offered=o.own.shop.slots.some((s,i)=>s?.kind==='chess'&&!s.sold&&checkAction(o,{t:'g.buy',slot:i},c).plausible&&holds(s.id));
   const possible=Object.values(c.chess).some(r=>!r.isGolden&&r.visible!==false&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)&&(o.stockEstimate.kind!=='exact-public'||(o.stockEstimate.remainingById[r.baseId]??0)>0)&&holds(r.chessId));
   if(!offered&&possible)emit({t:'g.refresh'},1000,'开局商店全是脆位：至多一次修补刷新，保留基础买牌预算；不保证抽到承伤',{openingRepair:true,stockStatus:o.stockEstimate.kind});
  }
  if(!retention.hold&&(ctx.refreshes||0)<cap&&o.own.funds-refreshPrice>=reserve)emit({t:'g.refresh'},.05,'有界搜索多个坦奶控输出／有用质量目标，保留买牌资金');
  if(retention.action)emit(retention.action,.1,retention.reason,{retentionTargets:retention.targets});
  finance=financeDecision(o,c,{evaluate,best,retention,ctx,prefs,purchases:candidates.filter(p=>p.action.t==='g.buy'&&p.margin>.03),canSearch:!retention.hold&&(ctx.refreshes||0)<cap&&o.own.funds-refreshPrice>=reserve});
  for(const candidate of finance.candidates){const {action,value,reason,...detail}=candidate;emit(action,value,reason,detail);}
  // In cover operations, an executable savings plan takes precedence over
  // purchasing nonfinancial equipment. Using owned gear or claiming a free
  // revealed reward is unaffected. This is a policy preference, not a DPS claim.
  const savings=candidates.filter(p=>p.finance&&(/^bank-/.test(p.plan?.kind)||p.plan?.kind==='prebuy-bank'));
  const searchPending=candidates.some(p=>p.action.t==='g.refresh');
  if(savings.length||searchPending)for(let i=candidates.length-1;i>=0;i--){const p=candidates[i],s=p.action.t==='g.buy'?o.own.shop.slots[p.action.slot]:null;if(s?.kind==='item'&&s.price>0&&!itemFinance(s.id,c)){(finance.deferredEquipment??=[]).push({id:s.id,slot:p.action.slot,reason:savings.length?'存在可执行存钱方案，兜底默认先存钱':'先完成有预算的找牌，再检查存钱，最后才买装备'});candidates.splice(i,1);}}
 }
 candidates.sort((a,b)=>b.value-a.value);const detour=economicRoute(o,c,candidates[0],ctx);if(detour)candidates.unshift(detour);return{version:VERSION,action:candidates[0]?.action||null,reason:candidates[0]?.reason||idleReason,plan:candidates[0]?.plan||null,finance:finance?{...finance,candidates:undefined}:null,candidates:candidates.slice(0,8),assessment:best,branch:ctx.branch,profile,informationMode:'online-visible',uncertainties:['角色分数不保证零漏、控制时序或医疗覆盖','完整波次与布阵teacher结果未进入运营排序','多步财务估计不替代原生结算；每一步按新观察重新校验']};
}
