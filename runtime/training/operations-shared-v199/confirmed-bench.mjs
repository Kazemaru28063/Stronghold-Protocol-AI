import {assets} from '../operations-cover/identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {chessFinance,itemFinance,normalGroups} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {openSavings,redeemableCoins} from '../operations-common/bench-coins.mjs';

// Called after the lineup contest. Never acquire a speculative replacement
// for a chosen unit, merge it away or spend its equipment.
export function confirmedBenchStep(o,c,field){
 const {hand,temp,shop,bandId,funds}=o.own;
 if(o.public.phase!=='PREP'||o.public.round!==(o.public.hiddenRound??15)||
    o.own.ready||!field?.length)return;
 // The controller retires summons before swapping the lineup. An owned token
 // waiting for its selected operator is redeployed after the final spend.
 // All other temporary objects still block it, and never count as free space.
 if(temp.some(p=>p&&(p.kind!=='token'||!field.includes(p.ownerUid))))return;
 const keep=new Set(field),units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
 if(keep.size!==field.length||units.filter(p=>keep.has(p.uid)).length!==keep.size)return;
 const space=hand.filter(p=>!p).length;
 const legal=a=>checkAction(o,a,c).plausible;
 const release=units.filter(p=>!keep.has(p.uid)&&
  (p.items?.length??0)<=space+Number(p.zone==='hand')&&legal({t:'g.sell',uid:p.uid}));
 const rank=p=>{
  const bonds=pieceBonds(p,c);
  return bonds.includes('investShip')?3:bonds.includes('miraShip')?2:bonds.includes('visiShip')?1:0;
 };
 release.sort((a,b)=>rank(a)-rank(b)||(a.items?.length??0)-(b.items?.length??0)||a.uid-b.uid);
 const spare=release[0];
 const sell=spare&&{action:{t:'g.sell',uid:spare.uid},reason:'最终名单外提现，奇迹和投资人最后卖'};
 const savings=openSavings(o,c)??redeemableCoins(o,c)[0];
 if(savings&&!shop.rewardOffer)return {action:savings.action,reason:'最终名单已定，兑现储蓄和金币'};
 const yan=bandId==='band_duyaoy';
 const groups=normalGroups(o,c);
 const wouldMerge=id=>{
  const base=c.chess[id]?.baseId;
  return !!base&&!c.chess[id].isGolden&&(groups.get(base)?.length??0)+1>=
   (c.config.economy.mergeCountOverrides?.[base]??c.config.economy.mergeCount??3);
 };
 const reward=shop.rewardOffer,choices=[];
 // Consider a visible purchase against actual sell quotes before spending a
 // refresh. Only the next sale is authorized, so the page is re-read each time.
 const ceiling=funds+release.reduce((sum,p)=>sum+(chessFinance(p.id,c)?.sale??0),0);
 const quoted={...o,own:{...o.own,funds:ceiling}};
 const active=new Set(units.filter(p=>keep.has(p.uid)).flatMap(p=>pieceBonds(p,c)));
 const hasPair=[...groups.values()].some(group=>group.length>=2&&group.some(p=>keep.has(p.uid)));
 for(const [slot,s] of (reward??shop).slots.entries()){
  if(!s||s.sold||s.price>ceiling)continue;
  const action=reward?{t:'g.reward',idx:slot}:{t:'g.buy',slot};
  if(!checkAction(quoted,action,c).plausible)continue;
  if(s.kind!=='chess'){
   if(reward&&legal(action))choices.push({action,order:6});
   continue;
  }
  const rec=c.chess[s.id],f=chessFinance(s.id,c);
  if(!rec||!f||wouldMerge(s.id))continue;
  const name=rec.canonicalFullName;
  // Random grants could otherwise merge a locked pair, or overflow the hand.
  const gift=name==='焰尾';
  if((f.randomOnGain||gift||f.specialOnSell)&&hasPair)continue;
  if(space<1+f.gainItems.length+(gift?2:0)||f.randomOnGain&&!gift)continue;
  const income=f.gainItems.reduce((v,id)=>v+(itemFinance(id,c)?.min??0),0);
  const cost=s.price-f.sale-income;
  const layer=rec.bonds?.some(b=>active.has(b))&&rec.garrisonIds?.some(id=>{
   const g=c.garrisons[id];return g?.eventType==='SERVER_GAIN'&&g.effectType?.startsWith('SERVER_ADD_');
  });
  const free=f.freeOnGain+f.freeOnSell;
  if(!reward&&!layer&&!gift&&!(yan&&(cost<=2||f.specialOnSell||free))&&!(free&&cost<=free))continue;
  if(!reward&&gift&&!yan&&!active.has('kazimierzShip'))continue;
  if(!reward&&f.specialOnSell&&!yan)continue;
  // When several purchases are possible, preserve working cash for the next one.
  choices.push({action,needsSale:s.price>funds,order:layer?0:cost<=0?1:gift?2:free?3:f.specialOnSell?4:5,cost});
 }
 const pick=choices.sort((a,b)=>Number(!!a.needsSale)-Number(!!b.needsSale)||a.order-b.order||(a.cost??0)-(b.cost??0))[0];
 if(pick?.needsSale)return sell;
 if(pick)return {action:pick.action,reason:reward?'末轮兑现奖励':'末轮优先兑现获得叠层和可周转购买'};
 if(reward)return;
 // Cash out ordinary reserves before rolling. Keep the last investors
 // through any remaining free rolls and paid turns of the shop.
 if(spare&&rank(spare)<2)return sell;
 if(legal({t:'g.refresh'}))return {action:{t:'g.refresh'},reason:'最终名单已定，用剩余刷新寻找获得收益'};
 return sell;
}

export async function settleConfirmedBench({port,catalog,field,deadline,maxActions,onStep,realizeField}){
 let count=0;
 while(count<maxActions&&performance.now()<deadline){
  const o=await port.observe(),next=confirmedBenchStep(o,catalog,field);
  if(performance.now()>=deadline)break;
  // A full hand can block the return of gear from a displaced operator.
  // Let the deployment controller perform the actual authorized swaps once.
  if(!next&&realizeField&&!o.own.hand.includes(null)&&
     o.own.hand.some(p=>p&&field.includes(p.uid))&&
     o.own.board.some(p=>p?.kind==='chess'&&!field.includes(p.uid)&&p.items?.length)&&
     !o.own.temp.some(p=>p&&p.kind!=='token')){
   realizeField();realizeField=null;
   continue;
  }
  if(!next)break;
  const {action}=next;
  const r=await port.act(action,{observationId:o.observationId,deadlineAt:deadline});
  const native=r.nativeResult;
  onStep({...next,reason:'终阵结算 · '+next.reason,beforeObservation:o,afterObservation:r.after,native,
   demand:{closeout:{field},protectedUids:field,search:{tier:o.own.shop.level,phase:'confirmed'},economy:{
    protectedStructureUids:field,disposableUids:action.t==='g.sell'?[action.uid]:[]}}});
  count++;
  if(!native?.ok||native.uncertainCommit)break;
 }
 return count;
}
