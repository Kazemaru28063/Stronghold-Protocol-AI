// End-of-search / below-target-tier savings. Every step is a native human
// action. Future coin/refresh entitlements are options, never current funds.
import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,itemFinance} from '../operations-cover/economy-rules.mjs';
import {competitionFor,teamPreferences} from '../operations-cover/team-preferences.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
export function accessBanking(o,c,{best,plan,ctx,top}={}){
 if(o.public.phase!=='PREP'||o.own.ready||o.own.shop.rewardOffer||(ctx.bankCycles||0)>=4||!top?.tempo)return[];
 const savingLevel=plan.accessDiscipline?.targetLevel??plan.targetLevel;
 const waiting=savingLevel>plan.level&&o.own.funds<o.own.shop.upgradePrice;
 const end=!top.action||o.own.shop.frozen;
 if(!waiting&&!end||!o.own.hand.some(x=>!x)||o.public.round>=(o.public.bossRound||14))return[];
 const all=assets(o),groups=normalGroups(o,c),prefs=teamPreferences(o,c),recipient=all.find(p=>p.kind==='chess'),out=[];
 const t=top.tempo,add=(slot,s,wealth,steps,reason,kind)=>{
  if(!(wealth>0)||!checkAction(o,{t:'g.buy',slot},c).plausible)return;
  const future=wealth*t.opportunity,cost=.15,risk=best.unmetNeeds.length&&!end ? .3*best.unmetNeeds.length*t.now:0;
  out.push({action:{t:'g.buy',slot},value:future-cost-risk,reason,finance:true,
   tempo:{...t,category:'access-bank',current:0,future,cost,risk},
   plan:{kind:'access-bank-'+kind,steps,expected:{futureEntitlement:wealth,notCurrentMoney:true,targetCard:plan.objectives?.targetCard,targetLevel:savingLevel,nativeReobserve:true}}});
 };
 for(const [slot,s]of o.own.shop.slots.entries()){
  if(!s||s.sold||s.price>o.own.funds)continue;
  if(s.kind==='item'){
   const f=itemFinance(s.id,c);if(!f)continue;
   if(f.kind==='cash')add(slot,s,f.min*.85,[{action:{t:'g.buy',slot},offerId:s.id}],'保留金币装备，升到目标等级后再按需兑现','cash');
   else if(recipient){
    const horizon=f.kind==='next-income'?1:Math.min(3,(o.public.bossRound||14)-o.public.round);
    if(f.kind==='permanent-income'&&(best.unmetNeeds.length||best.roles.length<6))continue;
    add(slot,s,f.count*horizon*.8,[{action:{t:'g.buy',slot},offerId:s.id,bind:'access-bank-item'},{action:{t:'g.equip',targetUid:recipient.uid},itemRef:'access-bank-item'}],'当前无法有效兑现修阵／目标等级找牌：比较可继承收入','income');
   }
  }else if(s.kind==='chess'){
   const r=c.chess[s.id],f=chessFinance(s.id,c);if(!r||r.isGolden||groups.has(r.baseId)||f.randomOnGain||f.specialOnSell||f.gainItems.length)continue;
   const economic=s.price<=f.sale||s.price-f.sale<=1&&(f.nextOnSell||f.freeOnGain||f.freeOnSell)||s.price<=2;
   if(!economic)continue;
   if(competitionFor({id:s.id},o,c,prefs)<=0)add(slot,s,.85*f.sale+.6*(f.freeOnGain+f.freeOnSell)+.8*f.nextOnSell,
    [{action:{t:'g.buy',slot},offerId:s.id}],'目标牌在更高商店等级：比较把余钱留作可出售身体与经济特质','body');
   const future=.7*(f.freeOnGain+f.freeOnSell)+.9*f.nextOnSell;
   if(future>0)add(slot,s,future,[{action:{t:'g.buy',slot},offerId:s.id,bind:'access-bank-body'},{action:{t:'g.sell'},uidRef:'access-bank-body'}],
    '将当前难以兑现的余钱转为下轮收入／可继承免费刷新；本体立即返池','trade');
  }
 }
 return out.sort((a,b)=>b.value-a.value).slice(0,3);
}
