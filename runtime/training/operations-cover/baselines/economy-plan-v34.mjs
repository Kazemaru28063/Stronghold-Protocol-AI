import {assets} from '../identity.mjs';
import {compositionReadiness,preservesGuardOption,preservesPlannedActivations} from './composition-plan-v34.mjs';
import {projectVisibleGain} from '../gain-projection.mjs';
import {checkAction} from '../native-actions.mjs';
import {competitionFor,teamPreferences} from '../team-preferences.mjs';
import {chessFinance,itemFinance,baseQuoteUpper,pairInventory,financialStock,normalGroups} from '../economy-rules.mjs';
let nextUid=-100000;
function lastFree(xs){for(let i=xs.length-1;i>=0;i--)if(!xs[i])return i;return -1;}
function stow(o,p){for(const zone of ['hand','temp']){const i=lastFree(o.own[zone]);if(i>=0){o.own[zone][i]=p;return true;}}return false;}
function refill(o){for(let j=o.own.temp.length-1;j>=0;j--){if(!o.own.temp[j])continue;const i=lastFree(o.own.hand);if(i<0)break;o.own.hand[i]=o.own.temp[j];o.own.temp[j]=null;}return o;}
function shell(o){return{...o,own:{...o.own,shop:{...o.own.shop,slots:o.own.shop.slots.map(s=>s?{...s}:s),rewardOffer:o.own.shop.rewardOffer?{...o.own.shop.rewardOffer,slots:o.own.shop.rewardOffer.slots.map(s=>s?{...s}:s)}:null},board:[...o.own.board],hand:[...o.own.hand],temp:[...o.own.temp]},_finance:{next:0,permanent:0,options:0,...o._finance}};}
function sold(o,p,c){const q=shell(o),f=chessFinance(p.id,c);q.own.board=q.own.board.filter(x=>x.uid!==p.uid);for(const z of ['hand','temp'])q.own[z]=q.own[z].map(x=>x?.uid===p.uid||x?.kind==='token'&&x.ownerUid===p.uid?null:x);for(const it of p.items||[])if(!stow(q,{...it,kind:'item',items:[]}))return null;
 q.own.funds+=f.sale;q.own.shop.freeRefreshes+=f.freeOnSell;if(q.own.shop.freeRefreshes)q.own.shop.refreshPrice=0;q._finance.next+=f.nextOnSell;if(f.specialOnSell)q._finance.options+=.8;return refill(q);}
function bought(o,slot,c,{upper=false,reward=false}={}){let q=shell(o);const s=reward?q.own.shop.rewardOffer?.slots[slot]:q.own.shop.slots[slot];if(!s)return null;const price=upper&&!reward?baseQuoteUpper(s,c):s.price;if(q.own.funds<price||!q.own.hand.some(x=>!x))return null;q.own.funds-=price;s.sold=true;
 const uid=nextUid--;
 if(s.kind==='chess'){
  const gain=projectVisibleGain(q,{uid,id:s.id,kind:'chess',items:[]},c);q=gain.observation;q._finance={...o._finance,next:o._finance?.next||0,permanent:o._finance?.permanent||0,options:o._finance?.options||0};
  // projectVisibleGain uses a virtual extra slot. Restore fixed native capacity.
  const incoming=q.own.hand.pop();if(!stow(q,incoming))return null;
  for(const it of gain.projection.returnedEquipmentIntents)if(!stow(q,{uid:it.itemUid,id:it.id,kind:'item',items:[]}))return null;
  refill(q);
  const f=chessFinance(s.id,c);q.own.shop.freeRefreshes+=f.freeOnGain;if(q.own.shop.freeRefreshes)q.own.shop.refreshPrice=0;
  for(const id of f.gainItems)if(!stow(q,{uid:nextUid--,id,kind:'item',items:[]}))return null;
  if(gain.projection.autoMergePossible)q._finance.options+=1+Math.min(6,o.own.shop.level+1)*.15;
  if(f.randomOnGain)q._finance.options+=.4; // unseen gift never funds a planned purchase
  return{observation:q,uid,merged:gain.projection.autoMergePossible};
 }
 if(!stow(q,{uid,id:s.id,kind:'item',items:[]}))return null;return{observation:q,uid,merged:false};
}
function used(o,it,c){const q=shell(o),f=itemFinance(it.id,c);if(!f)return null;for(const z of ['hand','temp'])q.own[z]=q.own[z].map(p=>p?.uid===it.uid?null:p);
 if(f.kind==='cash')q.own.funds+=f.min;if(f.kind==='next-income')q._finance.next+=f.count;if(f.kind==='permanent-income')q._finance.permanent+=f.count;return refill(q);}
// Returned equipment can immediately refill a hand slot freed by a sale. A
// replacement must also pay this capacity cost. Only safely understood positive
// passive gear is allocated here; unsupported gear never creates imaginary room.
function prepareBuy(o,steps,c){let q=o;while(!q.own.hand.some(x=>!x)){
 const all=assets(q),loose=all.filter(p=>p.kind==='item'&&c.items[p.id]?.kind==='passive'),targets=all.filter(p=>p.kind==='chess'&&(p.items||[]).length<2);let choice=null;
 for(const it of loose){const r=c.items[it.id],p=r.params||{};if(r.requiresBondId||p.damage>0||(p.max_hp||0)<0)continue;const value=(p.atk||0)+(p.def||0)+(p.max_hp||p.maxHp||0)/10+(p.sp_recovery_per_sec||0)*100;if(value<=0)continue;for(const target of targets){const action={t:'g.equip',itemUid:it.uid,targetUid:target.uid};if(checkAction(q,action,c).plausible&&(!choice||value>choice.value))choice={it,target,action,value};}}
 if(!choice)return null;const next=shell(q);for(const z of ['hand','temp'])next.own[z]=next.own[z].map(p=>p?.uid===choice.it.uid?null:p);for(const z of ['board','hand','temp'])next.own[z]=next.own[z].map(p=>p?.uid===choice.target.uid?{...p,items:[...(p.items||[]),{uid:choice.it.uid,id:choice.it.id}]}:p);q=refill(next);steps.push({action:choice.action});
 }return q;}
export function financeDecision(o,c,{evaluate,best,retention,ctx={},canSearch=false,prefs=teamPreferences(o,c),purchases=[]}){
 const begun=performance.now(),plans=[],rejected={},beforePairs=pairInventory(o,c,best),beforeBank=financialStock(o,c,best),all=assets(o),groups=normalGroups(o,c);let evaluations=0;
 const limit=ctx.financeMs??250,workLimit=ctx.financeEvaluationLimit??12;
 const exhausted=()=>evaluations>=workLimit||performance.now()-begun>limit;
 const reject=why=>{rejected[why]=(rejected[why]||0)+1;};
 const capability=a=>{const v={physical:0,arts:0,air:0,frontline:0,recovery:0,control:a.controlAvailability.reduce((s,x)=>s+x.value,0)},ground=!o.own.nextEnemies.length||o.own.nextEnemies.some(e=>!e.fly),fly=o.own.nextEnemies.some(e=>e.fly);for(const r of a.roles){const type=c.chess[r.baseId]?.dmgType;if(ground&&type==='phys')v.physical+=r.ground;if(ground&&['arts','true'].includes(type))v.arts+=r.ground;if(fly)v.air+=r.air;if(ground)v.frontline+=r.tank;v.recovery+=r.direct+r.regen;}return v;},beforeCapability=capability(best);
 const score=(q,steps,reason,kind,extra={})=>{
  if(!q||exhausted())return;
  if(!preservesGuardOption(o,q,c)){reject('retained-third-guard');return;}
  if(!preservesPlannedActivations(o,q,c,best.composition)){reject('planned-bond-activation');return;}
  evaluations++;
  const after=evaluate(q),afterPairs=pairInventory(q,c,after),bank=financialStock(q,c,after),lost=beforePairs.filter(p=>!afterPairs.some(t=>t.id===p.id));
  if(lost.some(p=>p.uids.some(uid=>steps.some(s=>s.action.t==='g.sell'&&s.action.uid===uid))&&!p.obsolete))return;
  const originalUids=new Set(all.map(p=>p.uid)),realized=beforePairs.filter(p=>!afterPairs.some(x=>x.id===p.id)&&assets(q).some(x=>x.kind==='chess'&&c.chess[x.id]?.isGolden&&c.chess[x.id]?.baseId===p.id&&!originalUids.has(x.uid)));
  const delta=after.score-best.score,pairDelta=afterPairs.reduce((s,p)=>s+p.value,0)+realized.reduce((s,p)=>s+p.value,0)-beforePairs.reduce((s,p)=>s+p.value,0),horizon=Math.min(4,Math.max(0,(o.public.bossRound||14)-o.public.round));
  if(kind.includes('replace-buy')&&(after.fieldScore??after.score)<(best.fieldScore??best.score)-.01)return; // future pair value cannot excuse weakening the current cover proxy
  if(kind.includes('replace-buy')&&o.public.round<=4&&after.components.deficits+after.components.recoveryGap>=best.components.deficits+best.components.recoveryGap-.05){const v=capability(after),loss=Object.keys(v).filter(k=>beforeCapability[k]>.1&&v[k]<beforeCapability[k]*.8-.01);if(loss.length){reject('early-current-capability-loss:'+loss.join(','));return;}}
  const wealth=(bank.stored-beforeBank.stored)*.85+(bank.free-beforeBank.free)*.6+(bank.next-beforeBank.next)*.9+(bank.permanent-beforeBank.permanent)*horizon*.75+(bank.options-beforeBank.options)*1.1;
  const optionLoss=(best.reserveUids||[]).filter(uid=>steps.some(s=>s.action.t==='g.sell'&&s.action.uid===uid)).length*.6;
  const value=delta*5+pairDelta*2+wealth-optionLoss+(q.own.funds-o.own.funds)*.08-steps.length*.025;
  if(value>.04)plans.push({action:steps[0].action,value,reason,plan:{kind,steps,expected:{scoreMargin:delta,pairDelta,wealth,remainingFunds:q.own.funds,storedAfter:bank,brokenPairs:lost.filter(p=>!realized.includes(p)),realizedPairs:realized.map(p=>p.id)},...extra},finance:true});
 };
 const available=[...(o.own.shop.slots||[]).map((s,slot)=>({s,slot,reward:false})),...(o.own.shop.rewardOffer?.slots||[]).map((s,slot)=>({s,slot,reward:true}))].filter(({s})=>s&&!s.sold&&s.kind==='chess'&&c.chess[s.id]&&!(o.stockEstimate?.kind==='exact-public'&&o.stockEstimate.remainingById[c.chess[s.id].baseId]===0));
 const targetChecks=available.map(t=>({...t,after:evaluate(projectVisibleGain(o,{uid:nextUid--,id:t.s.id,kind:'chess',items:[]},c).observation)}));
 const targets=targetChecks.filter(t=>t.after.score>best.score+.03||beforePairs.some(p=>p.id===c.chess[t.s.id].baseId&&p.useful)).sort((a,b)=>(b.after.score-best.score)/Math.max(1,b.s.price)-(a.after.score-best.score)/Math.max(1,a.s.price));
 const cash=all.filter(p=>p.kind==='item'&&itemFinance(p.id,c)?.kind==='cash');
 const recipient=all.find(p=>p.kind==='chess');
 // Spend the otherwise stranded last coin on a known future benefit BEFORE
 // buying the wanted card. This is a completed native transaction, not a
 // speculative refresh or a reward for merely acquiring an economic unit.
 // Match the exact same target's direct-purchase score; only the additional
 // carry benefit changes its rank. A roster improvement must still be bought.
 if(!retention.hold&&!o.own.shop.rewardOffer){
  for(const buy of purchases.filter(p=>p.action.t==='g.buy'&&p.margin>.03)){
   const slot=buy.action.slot,s=o.own.shop.slots[slot];
   if(!s||s.kind!=='chess'||s.price<1||o.own.funds!==s.price+1||baseQuoteUpper(s,c)!==s.price)continue;
   const direct=bought(o,slot,c);if(!direct)continue;
   const after=evaluate(direct.observation);
   if(after.components.deficits+after.components.recoveryGap>best.components.deficits+best.components.recoveryGap+.01)continue;
   const leftover=direct.observation;
   // Preserve a visible second useful purchase / useful freeze / money use.
   // No hidden next shop is inspected or credited.
   const liquid=cash.reduce((n,it)=>n+itemFinance(it.id,c).min,0);
   const otherNeeded=targetChecks.some(t=>(t.slot!==slot||t.reward)&&t.after.score>best.score+.5&&t.s.price<=leftover.own.funds+liquid);
   if(otherNeeded){reject('prebuy-current-purchase-or-redemption');continue;}
   for(const [econSlot,e] of o.own.shop.slots.entries()){
    if(econSlot===slot||!e||e.sold||e.kind!=='chess'||e.price!==2||!checkAction(o,{t:'g.buy',slot:econSlot},c).plausible)continue;
    const rec=c.chess[e.id],f=chessFinance(e.id,c);
    if(!rec||rec.isGolden||f.sale!==1||!(f.nextOnSell||f.freeOnGain||f.freeOnSell)||(groups.get(rec.baseId)?.length||0)||baseQuoteUpper(e,c)!==2)continue;
    const afterTargetPairs=pairInventory(leftover,c,after);
    const needsOtherFreeze=available.some(t=>t.slot!==slot&&t.slot!==econSlot&&(evaluate(projectVisibleGain(leftover,{uid:nextUid--,id:t.s.id,kind:'chess',items:[]},c).observation).score>after.score+.5||afterTargetPairs.some(p=>p.id===c.chess[t.s.id].baseId&&p.useful)));
    if(needsOtherFreeze){reject('prebuy-other-key-offer');continue;}
    const contest=competitionFor({id:e.id},o,c,prefs),remaining=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById[rec.baseId]:null;
    if(contest>0&&!(remaining>1))continue;
    const got=bought(o,econSlot,c);if(!got||got.merged)continue;
    const q=sold(got.observation,assets(got.observation).find(p=>p.uid===got.uid),c);if(!q)continue;
    const end=bought(q,slot,c,{upper:true});if(!end||end.observation.own.funds!==0)continue;
    const future=f.nextOnSell+f.freeOnGain+f.freeOnSell;
    plans.push({action:{t:'g.buy',slot:econSlot},value:buy.value+future*.6-.05,reason:`先买卖${rec.name}保留${f.nextOnSell?'下轮收入':'跨轮免费刷新'}，再完整买入${c.chess[s.id].name}；不刷掉需求牌`,finance:true,plan:{kind:'prebuy-bank',steps:[{action:{t:'g.buy',slot:econSlot},offerId:e.id,bind:'prebuy-economic'},{action:{t:'g.sell'},uidRef:'prebuy-economic'},{action:{t:'g.buy',slot},offerId:s.id}],expected:{scoreMargin:after.score-best.score,remainingFunds:0,storedAfter:financialStock(end.observation,c,{...after,selectedUids:after.selectedUids.map(uid=>uid===direct.uid?end.uid:uid)}),versusDirectPurchase:{remainingFunds:1,extraNextIncome:f.nextOnSell,extraFreeRefreshes:f.freeOnGain+f.freeOnSell},guard:'No useful freeze, no affordable visible second repair or necessary redemption; native recheck each step.'}}});
   }
  }
 }
 const refreshCap=Math.min(ctx.profile?.refresh??7,Math.max(1,o.public.round*2)),reserve=Math.min(...Object.values(c.config.economy.chessPrice).map(x=>x.normal).filter(Number.isFinite)),refreshCost=o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice;
 // If the current roster has a known role deficit, unlock one search at a
 // time while retaining purchase money. This is an explicit uncertain-search
 // heuristic, never a claim that the next shop contains a repair.
 const needsSearch=best.unmetNeeds.length||ctx.repairSearch;
 if(!retention.hold&&needsSearch&&(ctx.refreshes||0)<refreshCap&&o.own.funds<refreshCost+reserve&&recipient){
  let q=o;const steps=[];
  for(const it of cash){q=used(q,it,c);steps.push({action:{t:'g.equip',itemUid:it.uid,targetUid:recipient.uid}});if(q.own.funds>=refreshCost+reserve){plans.push({action:steps[0].action,value:.2,reason:'存在角色缺口：只兑现足够一次刷新并保留买牌预算的金币装备',finance:true,plan:{kind:'redeem-search',steps:[...steps,{action:{t:'g.refresh'}}],expected:{unknownNextShop:true,reservedPurchaseFunds:reserve}}});break;}}
 }
 // Redeem only enough liquid savings for a displayed useful card. No upfront
 // bulk liquidation for an imagined future shop.
 for(const {s,slot,reward} of targets){
  if(exhausted())break;
  if(s.price<=o.own.funds&&o.own.hand.some(x=>!x))continue;
  let q=o,steps=[];for(const it of cash.sort((a,b)=>itemFinance(a.id,c).min-itemFinance(b.id,c).min)){
   if(!recipient)break;q=used(q,it,c);steps.push({action:{t:'g.equip',itemUid:it.uid,targetUid:recipient.uid}});
   if(q.own.funds>=(reward?s.price:baseQuoteUpper(s,c))&&q.own.hand.some(x=>!x)){const r=bought(q,slot,c,{upper:true,reward});if(r)score(r.observation,[...steps,{action:reward?{t:'g.reward',idx:slot}:{t:'g.buy',slot},offerId:s.id}],`兑现少量金币装备，取得已见的${c.chess[s.id].name}`,'redeem-buy');break;}
  }
 }
 // Compare a completed replacement, including selling a deployed weak body.
 // Singles first; obsolete pairs are offered only as a whole two-card exit.
 const pairUids=new Set(beforePairs.flatMap(p=>p.uids)),reserveUids=new Set(best.reserveUids||[]);
 const singles=all.filter(p=>p.kind==='chess'&&!pairUids.has(p.uid)&&checkAction(o,{t:'g.sell',uid:p.uid},c).plausible).sort((a,b)=>Number(best.selectedUids.includes(a.uid))-Number(best.selectedUids.includes(b.uid))||(best.roles.find(r=>r.uid===a.uid)?.ground||0)-(best.roles.find(r=>r.uid===b.uid)?.ground||0)).slice(0,6);
 const saleSets=singles.map(p=>[p]);for(let i=0;i<Math.min(4,singles.length);i++)for(let j=i+1;j<Math.min(4,singles.length);j++)saleSets.push([singles[i],singles[j]]);
 for(const p of beforePairs.filter(p=>p.obsolete))saleSets.push(p.uids.map(uid=>all.find(x=>x.uid===uid)));
 if(!retention.hold&&(needsSearch||(ctx.refreshes||0)===0)&&(ctx.refreshes||0)<refreshCap&&o.own.funds<refreshCost+reserve){
  for(const p of singles.filter(p=>!best.selectedUids.includes(p.uid)&&!reserveUids.has(p.uid))){const q=sold(o,p,c);if(!q||q.own.funds<refreshCost+reserve||evaluate(q).score<best.score-.01)continue;plans.push({action:{t:'g.sell',uid:p.uid},value:.12,reason:'存在角色缺口：兑现一张闲置非对子储备，只支持一次保留买牌钱的搜索',finance:true,plan:{kind:'reserve-search',steps:[{action:{t:'g.sell',uid:p.uid}},{action:{t:'g.refresh'}}],expected:{unknownNextShop:true,reservedPurchaseFunds:reserve}}});break;}
 }
 // Interleave offers: a full first-target sale enumeration must not starve
 // all other visible repairs when the bounded work budget ends.
 for(const set of saleSets){if(exhausted())break;for(const {s,slot,reward} of targets){
  if(s.price<=o.own.funds&&o.own.hand.some(x=>!x))continue; // other offers may still need a sale
  if(exhausted())break;let q=o;const steps=[];for(const p of set){if(!checkAction(q,{t:'g.sell',uid:p.uid},c).plausible){q=null;break;}q=sold(q,p,c);if(!q)break;steps.push({action:{t:'g.sell',uid:p.uid}});}if(!q)continue;
  q=prepareBuy(q,steps,c);if(!q)continue;const r=bought(q,slot,c,{upper:true,reward});if(!r)continue;score(r.observation,[...steps,{action:reward?{t:'g.reward',idx:slot}:{t:'g.buy',slot},offerId:s.id}],`比较卖出${set.map(p=>c.chess[p.id].name).join('、')}后取得${c.chess[s.id].name}的完整阵容`,'replace-buy');
 }}
 // Cash savings and a reserve sale may jointly fund a card even when neither
 // alone is enough. Compare that completed route rather than selling two
 // units just because the one-sale-only route is short of a coin.
 if(recipient&&cash.length)for(const {s,slot,reward} of targets){
  if(exhausted())break;const cost=reward?s.price:baseQuoteUpper(s,c);if(s.price<=o.own.funds&&o.own.hand.some(x=>!x))continue;
  let liquid=o;const prefix=[];for(const it of cash){if(liquid.own.funds>=cost&&liquid.own.hand.some(x=>!x))break;liquid=used(liquid,it,c);prefix.push({action:{t:'g.equip',itemUid:it.uid,targetUid:recipient.uid}});}
  if(!prefix.length||liquid.own.funds>=cost)continue;
  for(const set of saleSets){let q=liquid;const steps=[...prefix];for(const p of set){if(!checkAction(q,{t:'g.sell',uid:p.uid},c).plausible){q=null;break;}q=sold(q,p,c);if(!q)break;steps.push({action:{t:'g.sell',uid:p.uid}});}if(!q)continue;q=prepareBuy(q,steps,c);if(!q)continue;const r=bought(q,slot,c,{upper:true,reward});if(r)score(r.observation,[...steps,{action:reward?{t:'g.reward',idx:slot}:{t:'g.buy',slot},offerId:s.id}],`只兑现所需金币并比较卖出${set.map(p=>c.chess[p.id].name).join('、')}后取得${c.chess[s.id].name}的完整阵容`,'redeem-replace-buy');if(exhausted())break;}
 }
 // A useless unpaired reserve may fund the one-coin doll. Compare the
 // completed sale/buy/use against keeping that reserve; never sell a field
 // component or break a pair to fund deferred income. Preserve an actionable
 // current repair or a two-coin purchase/refresh route before banking.
 if(!canSearch&&o.public.round<(o.public.bossRound||14)&&recipient&&o.own.funds===0){
  for(const [slot,s] of o.own.shop.slots.entries()){
   if(!s||s.sold||s.kind!=='item'||s.price!==1||itemFinance(s.id,c)?.kind!=='next-income')continue;
   for(const p of singles.filter(p=>!best.selectedUids.includes(p.uid)&&!reserveUids.has(p.uid))){
    const q=sold(o,p,c);if(!q||evaluate(q).score<best.score-.01||q.own.funds<1)continue;
    if(targets.some(t=>t.s.price<=q.own.funds&&t.after.score>best.score+.03))continue;
    if(!retention.hold&&needsSearch&&q.own.funds>=refreshCost+reserve)continue;
    const r=bought(q,slot,c);if(!r)continue;const it=assets(r.observation).find(p=>p.uid===r.uid),end=used(r.observation,it,c);
    score(end,[{action:{t:'g.sell',uid:p.uid}},{action:{t:'g.buy',slot},offerId:s.id,bind:'bank-item'},{action:{t:'g.equip',targetUid:recipient.uid},itemRef:'bank-item'}],'出售不影响上场阵容的闲置单张，买并启用一元玩偶；未挤占当前修阵交易','bank-reserve-doll');
   }
  }
 }
 // End-of-search banking. Cover searches first; retention saves the shop, not
 // the cash. Carry free refreshes; never consume coins merely to end the prep.
 const canBank=retention.hold||!canSearch;
 if(canBank){
  for(const [slot,s] of o.own.shop.slots.entries()){
   if(!s||s.sold||s.price>o.own.funds||!checkAction(o,{t:'g.buy',slot},c).plausible)continue;
   if(s.kind==='item'){
    const f=itemFinance(s.id,c);if(!f)continue;const returnValue=f.kind==='cash'?f.min:f.kind==='next-income'?f.count:f.count*Math.min(4,Math.max(0,(o.public.bossRound||14)-o.public.round));
    if(f.kind==='permanent-income'&&(!compositionReadiness(best).complete||ctx.repairSearch||returnValue<s.price)){reject('permanent-doll-roster-incomplete-or-repair');continue;}
    if(f.kind==='next-income'&&o.public.round>=(o.public.bossRound||14)){reject('no-next-prep-in-cover-horizon');continue;}
    if(returnValue<.7*s.price)continue;const r=bought(o,slot,c);if(!r)continue;
    if(f.kind==='cash')score(r.observation,[{action:{t:'g.buy',slot},offerId:s.id}],'搜索停止后把余钱保留为金币装备，暂不使用','bank-coin');
    else if(recipient){const it=assets(r.observation).find(p=>p.uid===r.uid),q=used(r.observation,it,c);score(q,[{action:{t:'g.buy',slot},offerId:s.id,bind:'bank-item'},{action:{t:'g.equip',targetUid:recipient.uid},itemRef:'bank-item'}],'搜索停止后将余钱兑现为下轮／后续回合收入','bank-doll');}
    continue;
   }
   const r=c.chess[s.id],f=chessFinance(s.id,c);if(!r||r.isGolden||(groups.get(r.baseId)?.length||0)>0)continue;
   const contest=competitionFor({id:s.id},o,c,prefs),remaining=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById[r.baseId]:null;
   const canHold=contest<=0,canCycle=canHold||remaining>1;
   if(!canHold&&!canCycle)continue;
   const economical=s.price<=f.sale||s.price-f.sale<=1&&(f.nextOnSell||f.freeOnGain||f.freeOnSell)||s.price<=3&&(f.specialOnSell||f.randomOnGain);
   if(!economical)continue;const got=bought(o,slot,c);if(!got||got.merged)continue;
   if(canHold)score(got.observation,[{action:{t:'g.buy',slot},offerId:s.id}],`搜索停止后将余钱存为${r.name}；不占用队友已公开需求`,'bank-body');
   const p=assets(got.observation).find(p=>p.uid===got.uid),q=sold(got.observation,p,c);if(!q)continue;
   const steps=[{action:{t:'g.buy',slot},offerId:s.id,bind:'bank-body'},{action:{t:'g.sell'},uidRef:'bank-body'}];
   score(q,steps,`比较${r.name}买卖后的免费刷新／下轮收入；原卡立即返池，暂不花继承刷新`,'bank-trade');
   // The Greyy + one-coin route preserves both the delayed refund and the sale
   // proceeds. No credit for a random reward before it is actually revealed.
   for(const [coinSlot,cs] of q.own.shop.slots.entries()){if(!cs||cs.sold||cs.kind!=='item'||itemFinance(cs.id,c)?.kind!=='cash'||cs.price>q.own.funds)continue;const end=bought(q,coinSlot,c);if(end)score(end.observation,[...steps,{action:{t:'g.buy',slot:coinSlot},offerId:cs.id}],`买卖${r.name}后把返还的资金存为金币装备`,'bank-trade-coin');}
  }
 }
 for(const p of plans)if(p.plan.kind.startsWith('bank-')&&retention.hold&&retention.action){p.plan.steps.unshift({action:retention.action});p.action=retention.action;p.reason='先冻结保留商店，再'+p.reason;}
 plans.sort((a,b)=>b.value-a.value);const shortlist=plans.slice(0,5),saving=plans.find(p=>p.plan.kind.startsWith('bank-')||p.plan.kind==='prebuy-bank');if(saving&&!shortlist.includes(saving))shortlist.push(saving);
 return{candidates:shortlist,pairs:beforePairs,bank:beforeBank,rejected,elapsedMs:performance.now()-begun,evaluations,workLimit,deadlineHit:performance.now()-begun>limit,workLimitHit:evaluations>=workLimit,canBank,scope:'Bounded visible plans; projections rank only, each actual action re-observes native state.'};
}
export function continuationAction(plan,o,c,bindings={}){
 const step=plan.steps[0];if(!step)return null;const action={...step.action};
 if(step.uidRef)action.uid=bindings[step.uidRef];if(step.itemRef)action.itemUid=bindings[step.itemRef];
 if(action.t==='g.buy'&&step.offerId!==o.own.shop.slots[action.slot]?.id)return null;
 if(action.t==='g.reward'&&step.offerId!==o.own.shop.rewardOffer?.slots[action.idx]?.id)return null;
 return checkAction(o,action,c).plausible?action:null;
}
export function bindPlanGain(step,before,after,bindings={}){
 if(!step.bind)return bindings;const old=new Set(assets(before).map(p=>p.uid)),s=before.own.shop.slots[step.action.slot],p=assets(after).find(p=>!old.has(p.uid)&&p.id===s?.id);
 return p?{...bindings,[step.bind]:p.uid}:null;
}
