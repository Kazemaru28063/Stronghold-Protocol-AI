import {carrierRank} from '../operations-alliance/conversion-carrier567.mjs';
import {teamWindow,damageSides} from '../operations-alliance/terminal-fit560.mjs';
import {unavailableOnField} from '../operations-alliance/identity.mjs';
import {planEnd,applyEnd} from './settle-side560.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

// One shared optional conversion. No peeking at rolls or advancing the shop for a side line.
export function sidePlan556(o,c,branch,units,ids){
 const name=p=>c.chess[p.id].canonicalFullName;
 const has=n=>units.some(p=>name(p)===n);
 // A draft restriction may remove some vendors without disabling an
 // attainable conversion. The public field panel and individual vendor
 // availability are separate checks. Do not extend the opening eligibility.
 const local=process.env.SP_BOSS589==='1';
 const ban=local?{has:b=>unavailableOnField(o,b)}:new Set(o.public.disabledBonds??[]);
 const banned=n=>(o.public.bannedChess??[]).some(id=>c.chess[id]?.canonicalFullName===n);
 const names=b=>new Set(units.filter(p=>pieceBonds(p,c).includes(b)).map(name));
 const investor=new Set(units.filter(p=>p.zone!=='temp'&&pieceBonds(p,c).includes('investShip')).map(name)).size>=3&&!ban.has('investShip');
 const honeys=units.filter(p=>name(p)==='忍冬'&&c.chess[p.id].isGolden);
 const core=branch==='chiave'?names('siracusaShip').size>=6&&has('铃兰')&&honeys.length:
  branch==='emperor'?names('kazimierzShip').size>=6&&has('玛恩纳')&&has('瑕光')&&has('砾')&&
    (o.own.bonds.find(x=>(x.bondId??x.id)==='indomShip')?.layers??0)>=200:
  branch==='duyaoye'?has('夕')&&has('溯光星源')&&has('赤刃明霄陈'):
  ['pith','jessica'].includes(branch)&&names('egirShip').size>=5&&has('克莱门莎')&&
   names(branch==='pith'?'raidShip':'skillfulShip').size>=2;
 const loose=assets(o).filter(p=>p.kind==='item'&&p.uid>0);
 const orbs=loose.filter(it=>c.items[it.id]?.canGiveBond);
 const waiting=units.filter(p=>p.items?.length===1&&c.items[p.items[0].id]?.canGiveBond);
 const count=orbs.length+waiting.length;
 // Include conversions already worn, without counting their source items twice.
 const totalConverters=orbs.length+units.reduce((n,p)=>n+(p.items??[]).filter(i=>c.items[i.id]?.canGiveBond).length,0);
 const capped=process.env.STRONGHOLD_OVERFLOW557==='1'&&totalConverters>=9;
 const spare=b=>loose.filter(it=>c.items[it.id]?.giveBondId===b);
 const sources=b=>[...spare(b),...units.flatMap(p=>p.items?.length===1&&c.items[p.items[0].id]?.giveBondId===b?p.items:[])];
 const ice='kjeragShip',hammer='victoriaShip';
 const iceReady=!ban.has(ice)&&(sources(ice).length>0||(!banned('耶拉')&&o.own.shop.level>=3));
 const sheragReady=iceReady&&!banned('凛御银灰');
 const early=o.public.round<(o.public.bossRound??14);
 const enabled=core&&investor&&(early||count>0);
 // Prefer a realised pair of hammers to gambling on a future Yera. Never buy a random
 // crafting unit or spend a turn downgrading the main economy to complete the set.
 const natural=b=>names(b).size+Number(has('缪尔赛思')&&!ban.has('maniShip')&&c.bonds[b]?.isCore);
 const complete=b=>!ban.has(b)&&natural(b)+Math.min(sources(b).length,count)>=3;
 const target=!enabled?null:complete(ice)&&sources(ice).length?ice:
  iceReady&&(natural(ice)<3||early&&count>0&&(names(ice).size<3||waiting.some(p=>['普罗旺斯','德克萨斯'].includes(name(p)))))?ice:complete(hammer)&&sources(hammer).length?hammer:
  !iceReady&&!ban.has(hammer)&&!banned('洛洛')?hammer:null;
 const protect=[];
 // An unused converter can be parked without selling a pair. Leave all actual
 // sales and capacity decisions to operations, under the existing consent list.
 const room=o.own.hand.some(p=>!p)||orbs.length&&units.some(p=>!p.items?.length)||
   units.some(p=>p.zone==='hand'&&!p.items?.length&&!c.chess[p.id].isGolden&&
       units.some(q=>q.uid!==p.uid&&name(q)===name(p))&& !['铃兰','忍冬','琳琅诗怀雅'].includes(name(p)));
 const endPlan=planEnd(o,c,branch,units,ids,{orbs,waiting,loose});
 const carrier=p=>carrierRank(branch,name(p),!!c.chess[p.id].isGolden,target??(iceReady?ice:hammer),early);
 const priority=(r,reward)=>{
  if(endPlan?.offer===r.canonicalFullName)return 177;
  if(endPlan?.plan)return 0;
  const n=r.canonicalFullName;
  if(n==='凛御银灰'&&sheragReady&&investor&&!has(n)&&core&&!o.own.temp.some(Boolean)&&
      o.public.round<(o.public.bossRound??14)&&
      units.some(p=>name(p)!=='琳琅诗怀雅'&&pieceBonds(p,c).includes('investShip')&&name(p)!=='锡人')&&
      (reward||o.own.funds>=r.price&&room))return 146;
  if(!enabled)return 0;
  if(!capped&&early&&n==='缪尔赛思'&&!has(n)&&!count&&!ban.has('maniShip')&&
     (iceReady||!ban.has(hammer)&&(!banned('洛洛')||sources(hammer).length>=2)))return 154;
  if(!target||!count)return 0;
  if(has(n)&&['耶拉','洛洛'].includes(n)&&names(target).size>=3)return 0;
  // Yera and Rockrock grant the material on acquisition. With three
  // investors the two drops can merge, so always re-check the actual drops.
  const vendor=target===ice?'耶拉':'洛洛';
  if(n===vendor&&!banned(n)&&!sources(target).length&&(natural(target)<3||early&&names(target).size<3)&&
    (natural(target)+Number(!has(n))+count>=3||target===ice&&honeys.length)&&
    (reward||o.own.funds>=r.price||room)&&units.some(p=>carrier(p)>0&&
      (!p.items?.length||waiting.includes(p))&&!pieceBonds(p,c).includes(target)))return 177;
  if(n==='耶拉'&&target===ice&&!banned(n)&&!sources(ice).length&&
     (!has(n)||!complete(ice)||names(ice).size<3&&waiting.length>0)&&
     (reward||room||o.own.temp.every(p=>!p)&&waiting.length))return 148;
  if(n==='洛洛'&&!has(n)&&!banned(n)&&!ban.has(hammer)&&sources(hammer).length&&
     natural(hammer)+Math.min(sources(hammer).length,count)===2)return 136;
  return 0;
 };
 if(target&&count){
  for(const p of waiting)if(carrier(p)>0)protect.push(p.uid);
  if(target===ice&&names(ice).size<3&&has('耶拉')&&complete(ice)&&waiting.every(u=>carrier(u)>0))protect.push(units.find(p=>name(p)==='耶拉').uid);
  for(const p of waiting)if(honeys.includes(p))protect.push(p.uid);
  for(const n of ['缪尔赛思',target===ice?'凛御银灰':'洛洛']){
   const p=units.find(p=>name(p)===n);if(p)protect.push(p.uid);
  }
 }
 const material=enabled&&count&&o.own.shop.slots.find(s=>{
  if(!s||s.sold||s.kind!=='item'||s.price>o.own.funds)return false;
  const b=c.items[s.id]?.giveBondId;
  if(![ice,hammer].includes(b)||ban.has(b)||sources(b).length||names(b).size>=3)return false;
  if(b===ice&&target===ice&&honeys.length)return true;
  return (target===b||!target)&&natural(b)===2;
 });
 return {carrier,branch,endPlan,capped,totalConverters,sheragReady,priority,protect,target,orbs,waiting,spare,complete,units,honeys,material};
}
// A dedicated transfer authorizes exactly one sale. It never makes the
// holder available to speculative refreshes or normal purchase funding.
function redundantConversion(o,c,inv){
 if(o.public.round<(o.public.hiddenRound??15)||o.own.temp.some(Boolean))return;
 const {units,finalRoles,name,side}=inv,branch=side.branch;
 for(const u of units){
  if(u.zone!=='hand'||c.chess[u.id].isGolden||!u.items?.length||name(u)!=='烛煌')continue;
  if(u.items.length>1&&!o.own.hand.some(x=>!x))continue;
  const orb=u.items.find(x=>c.items[x.id]?.canGiveBond);
  const source=u.items.find(x=>x!==orb)??assets(o).find(x=>x.kind==='item'&&c.items[x.id]?.giveBondId==='victoriaShip');
  const b=source&&c.items[source.id]?.giveBondId;
  if(!orb||!damageSides.includes(b)||!c.chess[u.id].bonds.includes(b)||unavailableOnField(o,b))continue;
  const court=teamWindow(o,c,branch,finalRoles?.roster,units);
  if(!court)return;
  const receivers=court.before.filter(q=>q.g&&!q.r.items?.length&&!q.bs.includes(b)&&
    ['赤刃明霄陈','夕','溯光星源'].includes(q.n)).sort((x,y)=>carrierRank(branch,y.n,true,b)-carrierRank(branch,x.n,true,b));
  for(const q of receivers)for(const team of court.nearby(true)){
   if(team.some(p=>p.uid===u.uid)||!team.includes(q)||!court.viable(team)||court.natural(team)<court.natural(court.before))continue;
   if(court.fits(team,b,q.uid))return {from:u.uid,to:q.uid,items:[orb.uid,source.uid]};
  }
 }
}
// With two copies, commit one to immediate output, leave the other
// available for a delayed promotion. No sale to force a conversion.
function splitCarry(o,c,side,compiled){
 const arc='arcaneShip';
 if(side.endPlan?.plan||side.target&&side.complete(side.target)||unavailableOnField(o,arc))return;
 const copies=side.units.filter(p=>p.zone!=='temp'&&p.uid>0&&c.chess[p.id].canonicalFullName==='赤刃明霄陈');
 if(copies.length<2)return;
 const boss=o.public.round>=(o.public.bossRound??14);
 const source=side.spare(arc)[0],orb=side.orbs[0];
 const gained=p=>p.items.some(i=>c.items[i.id].canGiveBond)&&p.items.some(i=>c.items[i.id].giveBondId===arc);
 const converted=copies.find(gained);
 const gold=copies.find(p=>c.chess[p.id].isGolden&&!p.items.length);
 if(converted){
  // The actual gold must exist and have both slots free. Returned gear is
  // immediately equipped by UID; never authorize a general sale of this unit.
  if(gold&&!c.chess[converted.id].isGolden&&o.public.round>=(o.public.hiddenRound??15)&&
     !o.own.temp.some(Boolean)&&o.own.hand.filter(x=>!x).length+Number(converted.zone==='hand')+o.own.temp.length>=2)
    compiled.transfer={from:converted.uid,to:gold.uid,items:converted.items.map(i=>i.uid),sameCarry:true,fromId:converted.id,toId:gold.id};
  return;
 }
 if(gold||!source||!boss&&o.own.hand.some(x=>!x))return;
 const available=copies.filter(p=>!compiled.reservedSlots.some(v=>v.uid===p.uid));
 const host=available.find(p=>side.waiting.includes(p))||(orb&&available.find(p=>!p.items.length));
 if(!host)return;
 const use=host.items.length?[source]:[orb,source];
 applyEnd(compiled,{uid:host.uid,use});
 return true;
}
// Reclaim a single parked material. The wearer must be a bench spare under
// both the current and the predicted roster. Never dismantle a completed pair.
export function recoverParkedMaterial(o,c,inv,selected){
 if(!inv||o.public.round<(o.public.bossRound??14)||o.own.temp.some(Boolean))return;
 const {side,finalRoles,units,name}=inv;
 if(!side||side.endPlan?.plan?.use?.length||side.target&&side.complete(side.target))return;
 const goal=side.branch==='duyaoye'?['赤刃明霄陈','arcaneShip']:side.branch==='emperor'?['玛恩纳','raidShip']:null;
 if(!goal||unavailableOnField(o,goal[1])||side.spare(goal[1]).length)return;
 const [carry,b]=goal;
 const roster=finalRoles.roster;
 const receiver=side.waiting.find(p=>roster.includes(p.uid)&&name(p)===carry);
 if(!receiver||!units.some(q=>roster.includes(q.uid)&&name(q)!==carry&&pieceBonds(q,c).includes(b)))return;
 const donor=units.find(q=>q.zone==='hand'&&!selected.includes(q.uid)&&!roster.includes(q.uid)&&!finalRoles.names.has(name(q))&&
   !c.chess[q.id].isGolden&&!inv.needs?.protect?.has(q.uid)&&q.items.length===1&&c.items[q.items[0].id]?.giveBondId===b&&
   !pieceBonds(q,c).some(v=>c.bonds[v]?.countMode==='BOARD_AND_DECK'&&o.own.bonds.some(x=>x.bondId===v&&x.active)));
 if(donor)return {parked:true,from:donor.uid,to:receiver.uid,items:[donor.items[0].uid],fromId:donor.id,toId:receiver.id,
  converter:receiver.items[0].uid,roster};
}
// The last wave has no future shop. A package is expendable only when
// both components and a final damage dealer have already been identified.
export function finalPackageTransfer(o,c,inv,selected,confirmed=false){
 if(inv?.side?.branch!=='duyaoye'||o.public.round<(o.public.hiddenRound??15)||
    o.own.temp.some(Boolean)||unavailableOnField(o,'arcaneShip'))return;
 const roster=inv.finalRoles?.roster??selected;
 const stock=assets(o).filter(p=>p.uid>0&&p.zone!=='temp'&&p.ownerUid==null);
 const owns=(p,n)=>c.chess[p.id]?.canonicalFullName===n;
 const carry=stock.find(p=>p.kind==='chess'&&owns(p,'赤刃明霄陈')&&roster.includes(p.uid)&&
   p.items.some(it=>c.items[it.id]?.name==='商业包装方案'));
 if(!carry||pieceBonds(carry,c).includes('arcaneShip'))return;
 const pkg=carry.items.find(it=>c.items[it.id]?.name==='商业包装方案');
 const ball=it=>c.items[it.id]?.canGiveBond;
 const arc=it=>c.items[it.id]?.giveBondId==='arcaneShip';
 const on=carry.items.filter(it=>it!==pkg);
 if(on.some(it=>!ball(it)&&!arc(it)))return;
 const loose=stock.filter(p=>p.kind==='item');
 const court=teamWindow(o,c,'duyaoye',roster);
 if(!court||!court.fits(court.before,'arcaneShip',carry.uid))return;
 const plan=inv.side.endPlan?.plan;
 if(plan?.use?.length&&damageSides.includes(plan.b))return;
 // One spare can donate an equipped half. Do not count a projected sale
 // as a free item, or break the projected lineup for the conversion.
 const donors=stock.filter(p=>p.kind==='chess'&&(p.zone==='hand'||confirmed&&p.zone==='board')&&p.items?.length&&
   !roster.includes(p.uid)&&!selected.includes(p.uid)&&!inv.needs?.protect?.has(p.uid)&&
   !inv.finalRoles?.names?.has(c.chess[p.id].canonicalFullName)&&
   p.items.every(it=>arc(it)||ball(it))&&p.items.length<=o.own.hand.filter(v=>!v||v.uid===p.uid).length&&
   !pieceBonds(p,c).some(b=>c.bonds[b]?.countMode==='BOARD_AND_DECK'&&o.own.bonds.some(q=>(q.bondId??q.id)===b&&q.active)));
 for(const donor of [null,...donors]){
  const available=[...on,...loose,...(donor?.items??[])];
  const orb=available.find(ball),source=available.find(arc);
  if(!orb||!source||orb.uid===source.uid)continue;
  const items=[orb.uid,source.uid];
  if(donor&&!donor.items.every(it=>items.includes(it.uid)))continue;
  return {finalPackage:true,confirmed,from:donor?.uid,fromId:donor?.id,to:carry.uid,toId:carry.id,
    replace:pkg.uid,items,roster};
 }
}
export function assignSide556(o,c,ctx,compiled){
 const side=ctx.inventoryPriority?.side;
 const finish=finalPackageTransfer(o,c,ctx.inventoryPriority,ctx.best.selectedUids);
 if(finish){
  compiled.transfer=finish;
  compiled.assignments=compiled.assignments.filter(a=>!finish.items.includes(a.itemUid)&&a.targetUid!==finish.to);
  compiled.actions=compiled.actions.filter(a=>!finish.items.includes(a.action?.itemUid)&&a.action?.targetUid!==finish.to);
  compiled.reservedSlots=compiled.reservedSlots.filter(p=>p.uid!==finish.to);
  compiled.reservedSlots.push({uid:finish.to,itemIds:finish.items.map(id=>assets(o).find(p=>p.uid===id)?.id).filter(Boolean)});
  return;
 }
 if(Number(process.env.SP_REV560)>=21&&side?.branch==='duyaoye'){
  const transfer=redundantConversion(o,c,ctx.inventoryPriority);
  if(transfer)compiled.transfer=transfer;
 }
 // Store a single inexpensive Arcane source for the carry. An actual
 // three-member independent multiplier still has priority when assigning it.
 if(Number(process.env.SP_REV560)>=20&&side?.branch==='duyaoye'&&o.own.shop.level>=4){
  const arc=item=>c.items[item.id]?.giveBondId==='arcaneShip';
  const held=assets(o).some(p=>arc(p)||p.items?.some(arc));
  const slot=o.own.shop.slots.findIndex(s=>s&&!s.sold&&s.price<=Math.min(1,o.own.funds)&&arc(s));
  const main=side.units.find(p=>c.chess[p.id]?.canonicalFullName==='赤刃明霄陈');
  const canWait=o.public.round<(o.public.hiddenRound??15);
  if(slot>=0&&!held&&!side.endPlan?.plan&&(!main||!main.items.some(x=>['kjeragShip','victoriaShip'].includes(c.items[x.id]?.giveBondId)))&&
     (canWait||side.waiting.some(q=>q.uid===main?.uid)||side.orbs.length&&main&&!main.items.length)&&
     !ctx.demand.items.some(x=>x.id===o.own.shop.slots[slot].id)){
    ctx.demand.items.push({id:o.own.shop.slots[slot].id,slot,purpose:'side-conversion',priority:48,retain:false,reason:'给火陈保留一份奥术法阵，谢维优先，未成再转奥术'});
  }
 }
 const offer=side?.endPlan?(typeof side.endPlan.offer==='object'?side.endPlan.offer:null):side?.material;
 if(offer&&!ctx.demand.items.some(x=>x.id===offer.id)&&!ctx.demand.cards.some(x=>x.priority>=145)&&
    (o.own.hand.some(x=>!x)||side.waiting.length&&o.own.temp.every(p=>!p))){
  ctx.demand.items.push({id:offer.id,slot:o.own.shop.slots.indexOf(offer),purpose:'side-conversion',
   priority:48,retain:false,purchaseForLater:false,reason:'用当前可买的材料完成已有转职球，不冻结或降本找材料'});
 }
 // A capacity fallback must not attach two converters to one unit.
 compiled.assignments=compiled.assignments.filter(a=>{
  if(!c.items[a.itemId]?.canGiveBond)return true;
  const p=side?.units.find(x=>x.uid===a.targetUid);
  return p&&!p.items.some(it=>c.items[it.id]?.canGiveBond)&&(a.conversion||p.items.some(it=>c.items[it.id]?.giveBondId));
 });
 if(!side)return;
 if(process.env.BOSS588==='1'&&!compiled.transfer){
  const move=recoverParkedMaterial(o,c,ctx.inventoryPriority,ctx.best.selectedUids);
  if(move)compiled.transfer=move;
 }
 const parked=new Set(side.waiting.map(p=>c.chess[p.id].canonicalFullName));
 compiled.converterHosts=side.units.filter(p=>p.zone!=='temp'&&side.carrier(p)>0&&!p.items?.length&&
   !parked.has(c.chess[p.id].canonicalFullName)&&!pieceBonds(p,c).includes(side.target))
  .sort((a,b)=>side.carrier(b)-side.carrier(a)||a.uid-b.uid).map(p=>p.uid);
 if(Number(process.env.SP_REV560)>=27&&side.branch==='duyaoye'&&splitCarry(o,c,side,compiled))return;
 if(side.endPlan?.plan){applyEnd(compiled,side.endPlan.plan);return;}
 if(!side?.target||!side.orbs.length&&!side.waiting.length)return;
 const {target,orbs,units,honeys,waiting}=side;
 const held=side.spare(target),orb=orbs[0];
 const existing=new Set(units.filter(p=>pieceBonds(p,c).includes(target)).map(p=>c.chess[p.id].canonicalFullName));
 const hasSource=p=>p.items?.length===1&&c.items[p.items[0].id]?.giveBondId===target;
 const blocked=new Set(compiled.reservedSlots.filter(x=>!x.itemIds.includes(orb?.id)&&!held.some(i=>x.itemIds.includes(i.id))).map(x=>x.uid));
 const choices=units.filter(p=>p.uid>0&&!blocked.has(p.uid)&&!existing.has(c.chess[p.id].canonicalFullName)&&
  side.carrier(p)>=0&&(orb&&hasSource(p)||held.length&&(orb&&!p.items?.length||waiting.includes(p)))&&
  (honeys.includes(p)||side.carrier(p)>0&&(side.complete(target)||existing.size+orbs.length+waiting.length>=3)||
     side.complete(target)&&ctx.best.selectedUids.includes(p.uid)));
 const weight=p=>side.carrier(p)*1000+Number(hasSource(p))*100+
  Number(c.chess[p.id].isGolden)*20+Number(c.chess[p.id].position==='RANGED')*10+c.chess[p.id].tier;
 const pick=choices.sort((a,b)=>weight(b)-weight(a))[0];
 if(!pick){
  // There is room for one half on the actual carrier, not a pair of orbs.
  const first=honeys.find(p=>!p.items?.length&&!blocked.has(p.uid));
  if(first&&orb&&target==='kjeragShip'&&!existing.has('忍冬')&&!held.length&&o.own.hand.every(Boolean)){
   const item=orbs[0];
   compiled.assignments.unshift({itemUid:item.uid,itemId:item.id,targetUid:first.uid,value:122,conversion:true,reason:'满席先把一颗转职球留在金忍冬，等不融冰'});
   compiled.reservedSlots.push({uid:first.uid,itemIds:[item.id]});
  }
  return;
 }
 const use=hasSource(pick)?[orb]:waiting.includes(pick)?[held[0]]:[orb,held[0]];
 const taken=new Set(use.map(i=>i.uid));
 compiled.assignments=compiled.assignments.filter(a=>!taken.has(a.itemUid)&&a.targetUid!==pick.uid);
 compiled.reservedSlots=compiled.reservedSlots.filter(a=>a.uid!==pick.uid);
 compiled.reservedSlots.push({uid:pick.uid,itemIds:use.map(i=>i.id)});
 compiled.assignments.unshift(...use.map((it,i)=>({itemId:it.id,itemUid:it.uid,targetUid:pick.uid,
   value:120-i,conversion:true,reason:'主阵与三投资就绪，用现有转职材料补'+(target==='kjeragShip'?'谢拉格':'维多利亚')})));
}

