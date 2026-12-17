import {authorizedLiquidity} from './economy.mjs';
import {finalPackageTransfer} from './secondary-556.mjs';
import {openSavings} from '../operations-common/bench-coins.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

// Rescue only if the route's terminal is absent and in range of the shop.
// Keep the confirmed roster and working equipment intact. Siracusa
// can carry as a six-piece team and has no mandatory single terminal.
export function missingCarry588(o,c){
 if(process.env.CARRY588!=='1'||o.public.round!==(o.public.bossRound??14)||o.own.shop.level<5)return false;
 const targets={band_duyaoy:['赤刃明霄陈'],band_pith:['克莱门莎'],band_jesica:['克莱门莎'],band_emperor:['玛恩纳']}[o.own.bandId];
 if(!targets)return false;
 return !assets(o).some(q=>q.kind==='chess'&&targets.includes(c.chess[q.id]?.canonicalFullName));
}
// Reissue the contract for this observation, without changing
// its requests or issuing sales here. Protected UIDs never fund a blind roll.
export function finalReserve(o,c,d,field){
 const rescue=missingCarry588(o,c);
 if(o.public.phase!=='PREP'||(!rescue&&o.public.round!==(o.public.hiddenRound??15))||
    !field?.length||o.own.temp.some(Boolean)||o.own.shop.rewardOffer)return d;
 const units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const fixed=new Set(field);
 if(fixed.size!==field.length||units.filter(p=>fixed.has(p.uid)).length!==fixed.size||
    fixed.size<Math.min(o.own.deployCap,units.length))return d;
 const prior=new Map(d.saleValues.map(r=>[r.uid,r]));
 // A store offer lists every possible recipient. Only an owned item can lock a host.
 const owned=new Set(assets(o).filter(p=>p.kind==='item').map(p=>p.uid));
 const pinned=new Set([...(d.equipment?.assignments??[]).filter(x=>x.itemUid!=null&&owned.has(x.itemUid))
   .map(x=>x.targetUid),d.equipment?.transfer?.to]);
 const rank=p=>{
  const b=pieceBonds(p,c);
  return b.includes('investShip')?3:b.includes('miraShip')?2:b.includes('visiShip')?1:0;
 };
 // The timed BOSS comparison can still deploy a second carry. Keep one
 // eligible reserve copy until that comparison instead of buying a blind roll.
 if(process.env.BOSS588==='1'&&o.own.bandId==='band_duyaoy'){
  const fire=units.filter(p=>c.chess[p.id]?.canonicalFullName==='赤刃明霄陈');
  if(fire.filter(p=>fixed.has(p.uid)).length===1){
   const next=fire.filter(p=>!fixed.has(p.uid)).sort((a,b)=>Number(!!b.golden)-Number(!!a.golden)||(b.items?.length??0)-(a.items?.length??0))[0];
   if(next)pinned.add(next.uid);
  }
 }
 // After confirmation a bare orb has no active effect. A spare packaging
 // carrier may also return its item. Require room for both recovery and buy.
 const slots=o.own.hand.filter(x=>!x).length;
 const recoverable=p=>{
  if(p.items?.length!==1||slots<1+Number(p.zone==='board'))return false;
  const item=c.items[p.items[0].id];
  // A parked conversion orb can return to the hand. Rescue sales with
  // equipment still require a concrete purchase in authorizedLiquidity.
  if(rescue)return !!item?.canGiveBond;
  return !!item?.canGiveBond||item?.name==='商业包装方案';
 };
 const spare=units.filter(p=>!fixed.has(p.uid)&&(!p.items?.length||recoverable(p))&&!pinned.has(p.uid)&&
    (!rescue||!['铃兰','瑕光','砾','远牙','夕','烛煌','溯光星源','塞雷娅','浊心斯卡蒂','歌蕾蒂娅','白面鸮','断崖'].includes(c.chess[p.id]?.canonicalFullName))&&
    !o.own.shop.slots.some(s=>s&&!s.sold&&s.id===p.id&&d.cards.some(v=>v.id===s.id)));
 const feed=p=>rescue&&['band_pith','band_jesica'].includes(o.own.bandId)&&pieceBonds(p,c).includes('egirShip')?
   (c.chess[p.id].stats?.atk??1):0;
 spare.sort((a,b)=>feed(a)-feed(b)||rank(a)-rank(b)||(prior.get(a.uid)?.order??999)-(prior.get(b.uid)?.order??999)||a.uid-b.uid);
 // The board still shows the previous deployment. Each such sale
 // returns one extra loose item before the confirmed lineup is applied.
 let returns=Math.max(0,slots-1);
 const sales=spare.filter(p=>{
  if(!p.items?.length||p.zone!=='board')return true;
  if(returns<=0)return false;
  returns--;
  return true;
 }).map((p,order)=>({...prior.get(p.uid),uid:p.uid,id:p.id,baseId:c.chess[p.id].baseId,canSell:true,
    order,finalCash:true,loss:0,...(p.items?.length?{recoverEquipment:true}:{}),reason:rescue?'主战缺终端，先释放名单外闲置牌，奇迹和投资人最后兑现':'末轮按确认名单兑现余牌，保留有效装备并核对回收空位'}));
 const disposableUids=sales.map(x=>x.uid),protectedUids=units.filter(p=>!disposableUids.includes(p.uid)).map(p=>p.uid);
 const spendProducer=!rescue&&units.some(p=>fixed.has(p.uid)&&c.chess[p.id].canonicalFullName==='溯光星源');
 const revised={...d,closeout:{field,spendProducer,rescue},saleValues:sales,protectedUids,
   economy:{...d.economy,protectedStructureUids:protectedUids,disposableUids,coreSaleUids:[],upgradeSaleUids:[],
     slotFallback:[],pairKeepUids:[],reserveCash:0}};
 // A holder can be moved from bench to board during liquidation. Check
 // the confirmed lineup again, irrespective of its temporary location.
 if(!rescue&&o.own.bandId==='band_duyaoy'&&d.equipment&&
    (!d.equipment.transfer||d.equipment.transfer.finalPackage)){
  const transfer=finalPackageTransfer(o,c,{side:{branch:'duyaoye'},finalRoles:{roster:field}},field,true);
  revised.equipment={...d.equipment,transfer};
 }
 // The final shop has no next income. Only drop an order if even the
 // maximum authorized cash cannot pay it. Opening random savings goes first.
 if(rescue||openSavings(o,c))return revised;
 const {capacity}=authorizedLiquidity(o,c,{...revised,fundingPurpose:'purchase'});
 const feasible=row=>!o.own.shop.slots.some((s,i)=>s&&!s.sold&&s.id===row.id&&
   (row.slot==null||row.slot===i)&&s.price>capacity);
 return {...revised,cards:d.cards.filter(feasible),items:d.items.filter(feasible)};
}
