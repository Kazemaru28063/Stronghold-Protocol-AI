import {chessFinance,normalGroups} from '../../operations-cover/economy-rules.mjs';
import {visibleCounterNeeds} from '../../operations-cover/counter-plan.mjs';
import {earlyShooter,airDemand} from '../../operations-cover/early-air.mjs';
import {assets} from '../../operations-cover/identity.mjs';
import {checkAction} from '../../operations-cover/native-actions.mjs';
import {permitsRefresh} from '../../operations-common/refresh-permission.mjs';
import {fundingResource} from '../../operations-shared-v199/economy.mjs';
import {active588,estimate588,log588,blend588}from'./cover588.mjs';
import {openingFighterBenefit} from '../opening538/nominate.mjs';

export const enabled=()=>['Plan','Student','StudentReplay','PlanB','StudentB','StudentBReplay','PlanC','StudentCReplay','StudentC'].includes(process.env.OPENING544);
const fast=o=>['band_chiave','band_emperor'].includes(o.own.bandId);
const bodyTarget=(o)=>fast(o)?[0,2,2,4][o.public.round]:[0,2,4,5][o.public.round];
const bodies=(o)=>assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
const atOneDuringOpening=o=>o.public.round<=3&&o.own.shop.level===1;
const reserve=(o)=>atOneDuringOpening(o)&&(o.public.round===3||fast(o)&&o.public.round===2)?o.own.shop.upgradePrice:0;

// Strategy names a body. The same cash envelope is used by the economic executor.
export function nominateOpeningBody(o,c,ctx){
 const t=o.public.round,d=ctx.demand,held=bodies(o);
 if(t>3||d.cards.length)return;
 const names=held.map(p=>c.chess[p.id]?.canonicalFullName);
 const student=!process.env.OPENING544.startsWith('Plan')&&process.env.OPENING544_FORCE_RULE_NOMINATION!=='1';
 const revised=student&&active588()&&process.env.SUPPLEMENT588!=='mid'&&t>1;
 // Briefing is a reason to use one existing filler slot, not to spend extra.
 // A currently visible air-majority wave can justify a second ranged attacker.
 const air=student?visibleCounterNeeds(o,c):{};
 const target=student?airDemand(o,c):0;
 const gap=target-held.filter(p=>earlyShooter(p,c)).length;
 const spare=o.own.funds-reserve(o);
 const exchange=t>1&&air.airNow&&gap>0&&held.length>=2&&spare===1&&atOneDuringOpening(o)&&!fast(o);
 if(!exchange&&held.length>=bodyTarget(o))return;
 const offers=o.own.shop.slots.flatMap((s,slot)=>{
  if(s?.kind!=='chess'||s.sold||s.price>2||s.price>spare+Number(exchange))return [];
  const r=c.chess[s.id];
  if(!r||names.includes(r.canonicalFullName))return [];
  const cash=chessFinance(s.id,c),liquid=cash?.sale??0;
  const gain=student?openingFighterBenefit(names,r.canonicalFullName):0;
  const base=liquid-s.price+gain;
  const value=revised?liquid-s.price+blend588(gain,estimate588(o,c,slot)):base;
  const cover=gap>0&&earlyShooter(s,c);
  if(exchange&&!cover)return [];
  return [{r,value,base,slot,cover}];
 }).sort((a,b)=>Number(b.cover)-Number(a.cover)||b.value-a.value);
 if(revised&&offers.length>1)log588(o,'opening',offers.map(q=>[q.slot,+q.value.toFixed(3),+q.base.toFixed(3)]));
 if(offers[0]?.cover)log588(o,'air-seat',[air.airNow?'wave':'briefing',gap,offers[0].slot,exchange]);
 if(offers.length)d.cards.push({id:offers[0].r.baseId,acquire:'use',purpose:'transition',urgency:'normal',priority:30,...(offers[0].cover?{openingAir:true}:{})});
}

// A previously deployed filler can finance a named member or a pair, for one purchase only.
function exchangeOpeningBody(o,c,d,base,held){
 const s=o.own.shop,t=o.public.round,committed=base.state.openingExchange;
 const result=(action,reason,state,req)=>({...base,action,reason,state:{...base.state,pageSettlement:null,openingExchange:state},
  requestedAction:undefined,purchaseRequest:req,economic:undefined,funding:undefined,pageOrder:undefined,
  completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,unsupported:undefined});
 if(committed?.round===t&&s.slots[committed.slot]?.id===committed.id&&!s.slots[committed.slot].sold){
  const action={t:'g.buy',slot:committed.slot};
  if(checkAction(o,action,c).plausible)return result(action,'开局换人：按原价买下换人时点名的牌',null,committed.req);
 }
 const spare=o.own.funds-reserve(o);
 if(t>3||spare!==1||held.length<2||!d.economy.openingSwapUids?.length)return null;
 const groups=normalGroups(o,c);
 const targets=s.slots.flatMap((slot,i)=>{
  if(slot?.kind!=='chess'||slot.sold||slot.price!==2)return [];
  const id=c.chess[slot.id]?.baseId,count=groups.get(id)?.length??0;
  const req=d.cards.find(x=>x.id===id&&(x.slot==null||x.slot===i)&&(x.openingAir||!['transition','bridge-reserve'].includes(x.purpose)));
  const limit=c.config.economy.mergeCountOverrides?.[id]??c.config.economy.mergeCount??3;
  if(count+1>=limit||!req&&(count!==1||d.cardValues?.[id]?.pairDenied))return [];
  return [{slot:i,id:slot.id,priority:req?.priority??0,req:req??{id,acquire:'pair',purpose:'bridge-reserve'}}];
 }).sort((a,b)=>b.priority-a.priority||a.slot-b.slot);
 const target=targets[0];
 if(!target)return null;
 const unit=held.find(p=>d.economy.openingSwapUids.includes(p.uid)&&p.id!==target.id&&
  (!target.req.openingAir||!earlyShooter(p,c))&&
  !p.items?.length&&groups.get(p.id)?.length===1&&chessFinance(p.id,c)?.sale>=1);
 if(!unit)return null;
 const action={t:'g.sell',uid:unit.uid};
 if(!checkAction(o,action,c).plausible)return null;
 return result(action,target.req.openingAir?'开局换人：保留升本费，替换临时位补当轮对空':'开局换人：差一元，卖一张临时牌取当页户口或对子',{...target,round:t,outgoing:unit.uid});
}

export function openingOrder(o,c,d,base){
 const t=o.public.round,s=o.own.shop,level=s.level,fee=s.upgradePrice,held=bodies(o);
 if(t>4||o.public.phase!=='PREP'||s.rewardOffer||o.own.personalChoice||base.state.trade||o.own.temp.some(Boolean))return null;
 if(['StudentC','StudentCReplay','PlanC'].includes(process.env.OPENING544)){
  const exchange=exchangeOpeningBody(o,c,d,base,held);
  if(exchange)return exchange;
 }
 // The tier change preserves the page. Redeem an already requested 1-coin
 // starter before a more expensive membership request causes another freeze.
 if(t===2&&level===2&&fast(o)&&o.own.funds===1){
  const item=d.items.find(x=>{
   const z=s.slots[x.slot];
   return z?.kind==='item'&&!z.sold&&z.id===x.id&&z.price===1&&c.items[z.id]?.name==='源石溶剂';
  });
  if(item){
   const action={t:'g.buy',slot:item.slot};
   if(checkAction(o,action,c).plausible)return {...base,action,reason:'开局顺序：升二后用余款取首瓶溶剂',
    requestedAction:undefined,economic:undefined,funding:undefined,unsupported:undefined,
    purchaseRequest:undefined,itemPurchaseIntent:item,acquisitionIntent:undefined,
    deferredIntent:undefined,completion:undefined,pageOrder:undefined,state:{...base.state,pageSettlement:null}};
  }
 }
 if(!atOneDuringOpening(o)&&!(t===4&&level===2&&d.search.tier>=3))return null;
 const legal=a=>checkAction(o,a,c).plausible;
 const answer=(action,reason,extra={})=>({...base,action,reason:'开局顺序：'+reason,requestedAction:undefined,unsupported:undefined,economic:undefined,purchaseRequest:undefined,funding:undefined,pageOrder:undefined,completion:undefined,deferredIntent:undefined,acquisitionIntent:undefined,itemPurchaseIntent:undefined,...extra,state:{...base.state,pageSettlement:null}});
 const advance={t:'g.levelUp'},roll={t:'g.refresh'},lock={t:'g.freeze'};
 const cash=o.own.funds,rollFee=s.freeRefreshes>0?0:s.refreshPrice;
 const groups=normalGroups(o,c),target=d.search.tier;
 const wantUpgrade=target>level&&(reserve(o)>0||t===4||fee===0&&t===3);
 const budget=cash-(wantUpgrade?fee:0);
 const rows=s.slots.flatMap((slot,index)=>{
  if(!slot||slot.sold)return [];
  const req=(slot.kind==='chess'?d.cards:d.items).find(x=>x.id===(c.chess[slot.id]?.baseId??slot.id)&&(x.slot==null||x.slot===index));
  const count=groups.get(slot.id)?.length??0;
  const total=c.config.economy.mergeCountOverrides?.[slot.id]??c.config.economy.mergeCount??3;
  const pair=slot.kind==='chess'&&!d.cardValues?.[slot.id]?.pairDenied&&count===total-2&&count>0&&
    (d.cardValues?.[slot.id]?.investment||held.some(p=>p.id===slot.id));
  const third=slot.kind==='chess'&&count>=total-1;
  return [{index,slot,req,pair,third}];
 });
 const important=x=>x.req&&!['transition','bridge-reserve'].includes(x.req.purpose);
 const buy=(x,reason)=>answer({t:'g.buy',slot:x.index},reason,x.req?{purchaseRequest:x.req}:{purchaseRequest:{id:x.slot.id,purpose:'bridge-reserve',acquire:'pair'}});
 const canBuy=x=>legal({t:'g.buy',slot:x.index});
 // T4's third should resolve on tier three. Upgrading preserves current stock.
 if(t===4&&wantUpgrade&&cash>=fee&&legal(advance))return answer(advance,'先升三，原页可买可碰，剩余刷新看三本');
 if(t===4)return null;
 // On a fast-two route, buy one-tier keys on the still visible page after upgrading.
 if(fast(o)&&wantUpgrade&&t===2&&cash>=fee&&legal(advance))return answer(advance,'速二，保留当页');
 if(fast(o)&&t>=2)return null;
 const needed=rows.filter(x=>important(x)&&!x.third).sort((a,b)=>(b.req.priority??0)-(a.req.priority??0));
 const pairs=rows.filter(x=>x.pair&&!x.third);
 const fillers=rows.filter(x=>x.req?.purpose==='transition'&&!x.third);
 const airFill=fillers.filter(x=>x.req.openingAir);
 const candidates=[...needed,...airFill,...pairs,...fillers.filter(x=>!airFill.includes(x))];
 // With a four-coin opener the solvent has no recipient before tier two.
 // Reserve it on the same page, rather than sacrificing a whole fighting slot.
 if(t===1&&held.length<2&&budget===2*(2-held.length)&&
    needed.some(x=>x.slot.kind==='item'&&x.slot.price===1&&c.items[x.slot.id]?.name==='源石溶剂')&&
    rows.filter(x=>x.slot.kind==='chess'&&!x.third&&x.slot.price===2).length>=2-held.length&&
    (s.frozen||legal(lock))){
  const body=candidates.find(x=>x.slot.kind==='chess'&&x.slot.price===2&&canBuy(x));
  if(body)return buy(body,'先补齐两人，溶剂留原页升二兑现');
 }
 const affordable=candidates.find(x=>x.slot.price<=budget&&canBuy(x));
 if(affordable)return buy(affordable,important(affordable)?'兑现合同':affordable.pair?'留有用途的对子':'补开局人数');
 // Redemption competes with one refresh only for a named member or a pair.
 // Honor previous sale consent, keep the counterpart and never spend the upgrade reserve.
 const valuable=[...needed,...pairs].find(x=>x.slot.kind==='chess'&&x.slot.price>budget);
 if(valuable&&budget>=1&&held.length>=2){
  const safe=held.filter(p=>p.id===valuable.slot.id||groups.get(p.id)?.length>=2).map(p=>p.uid);
  const pay=fundingResource(o,c,{...d,fundingPurpose:'purchase',fundingLimit:0},valuable.slot.price+(wantUpgrade?fee:0),{protectedUids:safe});
  if(pay&&legal(pay))return answer(pay,'兑现可售资金，留升本本金取当页户口或对子');
 }
 const remainingPeople=rows.filter(x=>x.slot.kind==='chess');
 if(remainingPeople.length&&remainingPeople.every(x=>x.third)&&!wantUpgrade){
  const unavoidable=remainingPeople.find(x=>x.slot.price<=budget&&canBuy(x));
  if(unavoidable)return buy(unavoidable,'剩余人选都会碰，直接兑现一次碰牌');
 }
 const promise=rows.find(x=>important(x)||x.pair||x.third&&(d.cardValues?.[x.slot.id]?.investment||d.cards.some(r=>r.id===x.slot.id)));
 if(promise&&!s.frozen&&legal(lock))return answer(lock,'留已见目标或第三张，空格下轮自然补牌');
 const canRoll=!s.frozen&&!promise&&permitsRefresh(d)&&budget>=rollFee&&legal(roll);
 if(canRoll&&(budget<2||!candidates.length))return answer(roll,'一元余钱在一本过牌，保留升本本金');
 if(wantUpgrade&&cash>=fee&&legal(advance))return answer(advance,'已结算一本页，兑现升二');
 // Gear usage and lossless banking may still act. They cannot consume reserved cash.
 if(base.action?.t==='g.equip')return null;
 if(base.action?.t==='g.buy'&&s.slots[base.action.slot]?.kind==='item'&&s.slots[base.action.slot].price<=budget)return null;
 return answer(null,'已结算当前页，保留冻结或等待下轮');
}
