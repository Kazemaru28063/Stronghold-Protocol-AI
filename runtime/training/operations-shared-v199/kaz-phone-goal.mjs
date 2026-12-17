import {sharedNeeds,indomComplete} from '../operations-alliance/inventory-needs558.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {recruitRecords,remaining} from './opportunities.mjs';

export function completedBlemishineId(o,c){
 const gold=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='瑕光'&&c.chess[p.id].isGolden);
 return gold.length>=2?c.chess[gold[0].id].baseId:null;
}

// A late pager reveals choices. Prefer Flametail's on-gain supply, then a
// useful immediate merge, then Ashlock's immediately payable stack gain.
function lateKazPager(o,c,d,people){
 const records=recruitRecords(o,c,o.own.shop.level,true).filter(r=>remaining(o,r.baseId)>0);
 const targets=[],capped=completedBlemishineId(o,c);
 const flame=records.find(r=>r.canonicalFullName==='焰尾');
 if(flame)targets.push(flame);
 const mergeAllowed=!d.search?.forbiddenMergeShopTiers?.includes(o.own.shop.level);
 for(const r of records){
  if(r.baseId===capped||!mergeAllowed||!r.bonds.includes('kazimierzShip')&&!d.cardValues?.[r.baseId]?.investment)continue;
  const normal=people.filter(p=>c.chess[p.id].baseId===r.baseId&&!c.chess[p.id].isGolden).length;
  const need=c.config.economy.mergeCountOverrides?.[r.baseId]??c.config.economy.mergeCount??3;
  if(normal===need-1&&!(r.canonicalFullName==='砾'&&people.some(p=>c.chess[p.id].canonicalFullName==='砾'&&c.chess[p.id].isGolden)))targets.push(r);
 }
 const ash=records.find(r=>r.canonicalFullName==='灰毫');
 if(ash&&o.own.bonds?.some(b=>b.active))targets.push(ash);
 const senders=people.filter(p=>(p.items?.length??0)<2);
 for(const target of targets){
  const eligible=senders.filter(p=>pieceBonds(p,c).some(b=>target.bonds.includes(b)));
  if(!eligible.length)continue;
  const self=target===flame&&eligible.find(p=>c.chess[p.id].baseId===flame.baseId);
  return {ids:[...new Set(targets.map(r=>r.baseId))],primary:target.baseId,receiver:self?flame.baseId:null,
   latePager:true,reason:self?'后期给焰尾打电话，优先焰尾，再看可碰或获得时叠层':'后期寻呼模块找焰尾、可兑现的碰或获得时叠层'};
 }
 return null;
}

export function isPagerReward(offer){
 return offer?.source==='item'||offer?.source==='special'&&offer.label==='寻呼模块';
}

export function kazPhoneGoal(o,c,d,item){
 if(!d.stageId?.startsWith('kazimierz:')||!['简易通讯机','寻呼模块'].includes(item?.name)||o.public.disabledBonds?.includes('indomShip'))return null;
 const gravel=c.chess.chess_char_2_12_a?.baseId;
 if(!gravel)return null;
 const people=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const copies=people.filter(p=>c.chess[p.id].baseId===gravel);
 if(copies.length&&!people.some(p=>c.chess[p.id].baseId!==gravel&&pieceBonds(p,c).includes('indomShip'))){
  const partners=recruitRecords(o,c,o.own.shop.level,item.name==='寻呼模块')
   .filter(r=>r.baseId!==gravel&&r.bonds.includes('indomShip')&&remaining(o,r.baseId)!==0)
   .sort((a,b)=>a.tier-b.tier||a.baseId.localeCompare(b.baseId));
  if(partners.length)return {ids:partners.map(r=>r.baseId),receiver:gravel,reason:'给砾打电话找第二个不同名不屈'};
 }
 const finished=sharedNeeds()&&indomComplete(o)&&copies.length>0||copies.length>=2||o.public.bannedChess?.includes(gravel)||o.own.diyBanned?.includes(gravel);
 if(item.name==='寻呼模块'&&o.public.round>=10&&(finished||copies.length&&o.own.shop.level>=4)){
  const late=lateKazPager(o,c,d,people);if(late)return late;
 }
 if(finished)return null;
 return {ids:[gravel],receiver:null,reason:'给二选一不屈或纯卡西米尔打电话找砾'};
}

export function smallPhoneProducerGoal(o,c,d,item){
 return kazPhoneGoal(o,c,d,item)?.ids[0]??null;
}
