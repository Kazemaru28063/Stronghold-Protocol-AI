import {sharedNeeds,indomComplete} from './inventory-needs558.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {requestVisible} from '../tempo385/investor-followup.mjs';
import {kazPhoneGoal,completedBlemishineId} from '../operations-shared-v199/kaz-phone-goal.mjs';
import {ownedKazGear} from '../operations-shared-v199/gravel-solvent.mjs';
import {materializeShopAccess} from '../operations-shared-v199/shop-access.mjs';
import {pieceBonds} from './membership.mjs';

export function kazGravelTarget(o,c,people){
 const owned=people.filter(p=>c.chess[p.id]?.canonicalFullName==='砾');
 const copies=owned.reduce((n,p)=>n+(c.chess[p.id].isGolden?3:1),0);
 // Three ordinary copies merge into one fieldable actor. Buy a single
 // replacement when revealed, even if the Raid engine is not complete yet.
 if(sharedNeeds()&&indomComplete(o))return {copies,limit:1};
 return {copies,limit:owned.some(p=>c.chess[p.id].isGolden)?4:3};
}

export function doubleGravelOpening(o,c,people){
 const enabled=process.env.KAZ414_SECOND_BEFORE_THREE!=='0'&&o.public.modeId?.startsWith('mode_single')&&
  o.own.shop.level===2&&!o.public.disabledBonds?.includes('indomShip')&&
  ![...(o.public.bannedChess??[]),...(o.own.diyBanned??[])].some(id=>c.chess[id]?.canonicalFullName==='砾');
 if(!enabled)return false;
 const units=people.filter(p=>p.ownerUid==null);
 const count=units.filter(p=>c.chess[p.id]?.canonicalFullName==='砾').length;
 const mate=units.some(p=>c.chess[p.id]?.canonicalFullName!=='砾'&&pieceBonds(p,c).includes('indomShip'));
 if(process.env.STRONGHOLD_OPERATIONS545==='1'&&
    !(process.env.STRONGHOLD_KAZ549==='1'&&o.public.round<6))return count<1||!mate;
 return count<2||!mate||!ownedKazGear(o,c).has('源石溶剂');
}

const protectedGear=new Set(['源石溶剂','不屈弹射器']);
const phonesByName=new Set(['简易通讯机','寻呼模块']);
// Keep the same instance-level buy and sale contract for operations and its
// capacity service, including a new Flametail in an otherwise cached shop.
export function kazMarketPriorities(o,c,d,{ruleBoss=false,solventGate=true,memory={}}={}){
 if(!d?.stageId?.startsWith('kazimierz:')||o.public.phase!=='PREP')return d;
 const flametail=id=>c.chess[id]?.canonicalFullName==='焰尾';
 let next=d;
 const phones=new Map(),ownedGear=ownedKazGear(o,c);
 for(const [slot,s] of o.own.shop.slots.entries()){
  if(!s||s.sold)continue;
  if(s.kind==='chess'&&flametail(s.id))next=requestVisible(next,slot,s.id,s.price);
  if(s.kind==='item'){
   const rec=c.items[s.id],goal=kazPhoneGoal(o,c,d,rec);
   if(goal||ruleBoss&&phonesByName.has(rec?.name)&&o.public.round<(o.public.bossRound??14))
    phones.set(s.id,goal?.reason??'保留电话用于后续找人');
  }
 }
 if(phones.size)next={...next,items:[...(next.items??[]).filter(r=>!phones.has(r.id)),
  ...[...phones].map(([id,reason])=>({id,purpose:'key-access-phone',retain:true,priority:100,funding:'commitment',reason}))]};
 const people=assets(o).filter(p=>p.kind==='chess');
 const gold=people.find(p=>c.chess[p.id]?.isGolden&&c.chess[p.id].canonicalFullName==='砾');
 const {copies,limit}=kazGravelTarget(o,c,people);
 const waitingForOpening=doubleGravelOpening(o,c,people);
 if(waitingForOpening){
  const slot=o.own.shop.slots.findIndex(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]?.canonicalFullName==='砾');
  if(slot>=0&&copies<limit)next=requestVisible(next,slot,o.own.shop.slots[slot].id,o.own.shop.slots[slot].price);
  const sf=o.own.shop.slots.find(s=>s?.kind==='item'&&!s.sold&&c.items[s.id]?.name==='源石溶剂');
  if(sf&&!ownedGear.has('源石溶剂'))next={...next,items:[...(next.items??[]).filter(v=>v.id!==sf.id),
   {id:sf.id,purpose:'sacrifice-cycle',priority:85,retain:true,funding:'commitment',reason:'双砾启动需要首瓶源石溶剂'}]};
  if(next.search?.tier>2||next.afterPurchases?.targetTier>2){
   next={...next,economy:{...next.economy},nextKeyTier:2};
   // Preserve the strategy refresh directive across market reconciliation.
   materializeShopAccess(o,next,2);
  }
 }
 if(ruleBoss){
  const slot=o.own.shop.slots.findIndex(s=>s?.kind==='chess'&&!s.sold&&c.chess[s.id]?.canonicalFullName==='砾');
  if(slot>=0&&copies<limit&&((process.env.KAZ440_FINANCE??process.env.KAZ440_POLICY)!=='0'||copies<3||o.own.shop.slots[slot].price<=o.own.funds))next=requestVisible(next,slot,o.own.shop.slots[slot].id,o.own.shop.slots[slot].price);
  const sf=o.own.shop.slots.find(s=>s?.kind==='item'&&!s.sold&&c.items[s.id]?.name==='源石溶剂');
  let items=(next.items??[]).filter(r=>!protectedGear.has(c.items[r.id]?.name)||!ownedGear.has(c.items[r.id].name));
  if(sf&&!ownedGear.has('源石溶剂')&&!items.some(r=>r.id===sf.id))items=[...items,{id:sf.id,priority:85,purpose:'sacrifice-cycle',reason:'普通卡西米尔保留首瓶源石溶剂'}];
  const finalRound=o.public.round>=(o.public.bossRound??14)+1;
  items=items.map(r=>{
   const n=c.items[r.id]?.name,valuable=phonesByName.has(n)||n==='源石溶剂';
   const spent=memory.kazFrozenItems?.round===o.public.round-1&&memory.kazFrozenItems.ids.includes(r.id);
   const retain=valuable&&!spent&&!finalRound;
   return {...r,retain,funding:retain?'commitment':undefined};
  });
  const heldGear=[...ownedGear].filter(n=>protectedGear.has(n));
  const surplus=next.equipment?.surplus?.filter(row=>!heldGear.includes(c.items[o.own.shop.slots[row.action?.slot]?.id]?.name));
  next={...next,items,...(surplus?{equipment:{...next.equipment,surplus}}:{})};
  if((process.env.KAZ440_FINANCE??process.env.KAZ440_POLICY)==='0'&&copies===3&&slot>=0&&o.own.shop.slots[slot].price>o.own.funds){
   const id=c.chess[o.own.shop.slots[slot].id].baseId,keep=r=>r.id!==id&&r.chessId!==id;
   next={...next,cards:(next.cards??[]).filter(keep),purchaseSequence:(next.purchaseSequence??[]).filter(keep)};
  }
  if(process.env.STRONGHOLD_OPERATIONS545!=='1'&&solventGate&&o.own.shop.level===2&&!ownedGear.has('源石溶剂')&&next.search?.tier>2){
   next={...next,search:{...next.search},economy:{...next.economy},nextKeyTier:2};
   // Preserve the strategy refresh directive across market reconciliation.
   materializeShopAccess(o,next,2);
  }
 }
 const doneGravel=sharedNeeds()&&indomComplete(o)?people.find(p=>c.chess[p.id]?.canonicalFullName==='砾'):ruleBoss&&gold&&copies>=limit?gold:null;
 const finished=[doneGravel?c.chess[doneGravel.id].baseId:null,completedBlemishineId(o,c)].filter(Boolean);
 for(const id of finished){
  const keep=r=>c.chess[r.id??o.own.shop.slots[r.slot]?.id]?.baseId!==id;
  next={...next,cards:(next.cards??[]).filter(keep),purchaseSequence:(next.purchaseSequence??[]).filter(keep),
   phoneOutcomes:(next.phoneOutcomes??[]).filter(row=>row.id!==id),
   search:{...next.search,...Object.fromEntries(['bridgeIds','targetIds','fallbackTargetIds','rewardTargetIds','growthIds'].filter(key=>Array.isArray(next.search?.[key])).map(key=>[key,next.search[key].filter(x=>x!==id)])),investmentBlockedIds:[...new Set([...(next.search?.investmentBlockedIds??[]),id])]},
   economy:{...next.economy,completedPurchaseIds:[...new Set([...(next.economy?.completedPurchaseIds??[]),id])]}};
 }
 const held=people.filter(p=>flametail(p.id)&&!c.chess[p.id].isGolden).map(p=>p.uid);
 if(ruleBoss&&o.public.round<(o.public.bossRound??14)){
  const gravel=people.filter(p=>c.chess[p.id].canonicalFullName==='砾').sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||(b.items?.length??0)-(a.items?.length??0));
  held.push(...gravel.slice(0,sharedNeeds()&&indomComplete(o)?1:2).map(p=>p.uid));
 }
 // Keep the only distinct Indom carrier through the startup. Selling it to fund a level-up
 // would force buying the same carrier again when Gravel arrives.
 if((ruleBoss||o.public.round<(o.public.bossRound??14))&&!o.public.disabledBonds?.includes('indomShip')){
  const partners=people.filter(p=>c.chess[p.id]?.canonicalFullName!=='砾'&&pieceBonds(p,c).includes('indomShip'));
  if(partners.length===1)held.push(partners[0].uid);
  if(ruleBoss&&o.public.round>=(o.public.bossRound??14)){
   const best=people.filter(p=>c.chess[p.id]?.canonicalFullName==='砾')
    .sort((a,b)=>Number(!!c.chess[b.id].isGolden)-Number(!!c.chess[a.id].isGolden)||(b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid)[0];
   if(best)held.push(best.uid);
  }
 }
 if(!held.length)return next;
 const reserved=new Set(held),keep=xs=>[...new Set([...(xs??[]),...held])],econ={...next.economy};
 for(const key of ['disposableUids','coreSaleUids','upgradeSaleUids','releaseToTeamUids','releasePairUids'])
  if(econ[key])econ[key]=econ[key].filter(uid=>!reserved.has(uid));
 econ.protectedStructureUids=keep(econ.protectedStructureUids);
 econ.saleValues=(econ.saleValues??[]).filter(v=>!reserved.has(v.uid));
 return {...next,economy:econ,protectedUids:keep(next.protectedUids),saleValues:(next.saleValues??[]).filter(v=>!reserved.has(v.uid))};
}
