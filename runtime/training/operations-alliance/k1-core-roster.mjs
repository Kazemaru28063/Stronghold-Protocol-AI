import {roleGold558} from './inventory-needs558.mjs';
import {yanPrimary} from './yan-primary.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {memberCounts,pieceBonds} from './membership.mjs';
import {combatBondDisabled} from './identity.mjs';

// Rank gold before ordinary and, within each rank, prefer Honeysuckle.
export function siracusaPartnerRank(name,gold){
 if(name!=='忍冬'&&name!=='普罗旺斯')return 0;
 return (gold?2:0)+(name==='忍冬'?2:1);
}
function siracusaPartner(people,c){
 const rank=p=>siracusaPartnerRank(c.chess[p.id].canonicalFullName,c.chess[p.id].isGolden);
 const partners=people.filter(p=>rank(p)>0);
 partners.sort((a,b)=>rank(b)-rank(a)||(b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid);
 return partners[0];
}

// Lock the mechanism actually present in the inventory, then keep the old
// lineup order for seats which do not enable a required breakpoint.
export const siracusaGateOrder=Object.freeze(['忍冬','缄默德克萨斯','阿罗玛','安洁莉娜','拉普兰德','德克萨斯']);
export function k1Roster(o,c,original,route){
 const people=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 // A reserve Vigil opens Miracle without needing a combat slot in Yan.
 const reserveVigil=route==='yan'&&process.env.STRONGHOLD_NEEDS558==='1';
 const lap=p=>c.chess[p.id].canonicalFullName==='荒芜拉普兰德';
 const singleLap=route==='siracusa'&&people.some(lap);
 const old=new Set(original);
 const ranked=people.slice().sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||
  Number(old.has(b.uid))-Number(old.has(a.uid))||(b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid);
 const firstLap=singleLap&&ranked.find(lap);
 const minimum=people.length-(o.own.hand??[]).filter(u=>!u||u.kind==='chess').length;
 const excludeLap=singleLap&&Math.max(minimum,1)<=people.filter(p=>!lap(p)).length+1;
 const fieldable=p=>(!reserveVigil||c.chess[p.id].canonicalFullName!=='伺夜')&&
  (!excludeLap||!lap(p)||p===firstLap);
 const limit=Math.min(route==='siracusa'?people.length:original.length,people.filter(fieldable).length,o.own.deployCap??8);
 const name=p=>c.chess[p.id].canonicalFullName, best=n=>ranked.find(p=>name(p)===n),chosen=[];
 const put=p=>{if(p&&fieldable(p)&&chosen.length<limit&&!chosen.includes(p))chosen.push(p);};
 const add=n=>put(best(n)),boss=o.public.round>=(o.public.bossRound??14);
 const gate=(id,target,preferred=[])=>{
  if(combatBondDisabled(o,id))return;
  const count=pieces=>memberCounts(o,c,pieces.map(p=>p.uid))[id]?.count??0;
  if(count(people)<target)return;
  const order=[...preferred.map(best).filter(Boolean),...ranked.filter(p=>old.has(p.uid)),...ranked];
  for(const p of order){
   if(count(chosen)>=target||chosen.length>=limit)break;
   if(!chosen.includes(p)&&count([...chosen,p])>count(chosen))put(p);
  }
 };
 if(route==='aegir'){
  add('克莱门莎');add('浊心斯卡蒂');
  if(!boss)add('歌蕾蒂娅');
  if(!boss){add('瑕光');if(!best('瑕光'))add('史尔特尔');}
  gate('egirShip',5,['克莱门莎','斯卡蒂','归溟幽灵鲨','幽灵鲨','深巡']);gate('raidShip',2,['瑕光','史尔特尔']);
 }else if(route==='siracusa'){
  // A second ordinary is promotion inventory, not a second kill engine.
  add('荒芜拉普兰德');
  if(boss&&!singleLap)add('缄默德克萨斯');
  const partner=siracusaPartner(ranked,c);
  put(partner);
  if(partner||boss)add('铃兰');
  const prioritize=process.env.STRONGHOLD_NEEDS558==='1'&&!boss;
  if(prioritize&&best('缄默德克萨斯')&&c.chess[best('缄默德克萨斯').id].isGolden)add('缄默德克萨斯');
  if(o.public.round>=9||singleLap)gate('siracusaShip',6,siracusaGateOrder);
  gate('siracusaShip',3,['忍冬','普罗旺斯','拉普兰德']);
  if(prioritize){
   if(partner&&name(partner)==='忍冬')for(const p of ranked.filter(p=>name(p)==='铃兰').slice(0,2))put(p);
   const silver=best('凛御银灰');
   if(silver&&memberCounts(o,c,[...chosen,silver].map(p=>p.uid)).kjeragShip?.active)add('凛御银灰');
   add('琳琅诗怀雅');
  }
  if(process.env.STRONGHOLD_OPS553!=='1'&&(!boss||(o.own.bonds.find(b=>(b.id??b.bondId)==='swiftShip')?.layers??0)>=100))gate('swiftShip',2);
 }else if(route==='yan'){
  if(boss)add(yanPrimary(c.chess));
  add('夕');add('溯光星源');
  const target=best('溯光星源')||best('夕')||best('小满');
  if(!best('夕')&&!best('溯光星源'))add('小满');
  // Let the blocker also cover a Yan slot. Lu Wu's acquisition already settled.
  const front=boss?['琳琅诗怀雅','余']:['余','琳琅诗怀雅'];
  put(front.map(best).find(Boolean));
  gate('yanShip',3,[yanPrimary(c.chess),...front,'小满']);
  if(target)add('塞雷娅');
  if(best('夕')||best('溯光星源')){
    gate('arcaneShip',2,boss?['烛煌','余']:['余','烛煌']);
    // Prep settles before both bosses. Two separate copies can copy the same Dusk.
    if(boss)for(const p of ranked.filter(p=>name(p)==='塞雷娅').slice(0,2))put(p);
    if(best('溯光星源')||(o.own.bonds.find(x=>(x.bondId??x.id)==='skillfulShip')?.layers??0)>0)gate('skillfulShip',2,['小满']);
   }
  if(!boss&&target)for(const p of ranked.filter(p=>name(p)==='塞雷娅').slice(0,2))put(p);
  if(boss&&!best('塞雷娅'))put(['录武官','华法琳','白面鸮','夜莺','闪灵','纯烬艾雅法拉','流明'].map(best).find(Boolean));
  if(boss)add('烛煌');
  if(!boss||!best('琳琅诗怀雅'))add('余');
  add('小满');
 }else if(route==='sargon'){
  if(boss){add('异客');add('莱恩哈特');gate('preciShip',3);gate('swiftShip',2);gate('sargonShip',6);}
  else{
   add('莱恩哈特');add('缇缇');
   add('华法琳');if(best('华法琳')||best('缇缇'))add('魔王');
   if(best('莱恩哈特')||best('缇缇'))gate('preciShip',2);
   if(best('莱恩哈特'))gate('swiftShip',2);
   gate('sargonShip',3);
  }
 }else return original;

 // Spare slots only. Vision counts reserve names, but the generators need
 // deployment. Do not break the route gates or tie the final search to them.
 if(!boss&&process.env.STRONGHOLD_NEEDS558==='1'&&chosen.length<limit){
  const active=id=>o.own.bonds.some(b=>(b.bondId??b.id)===id&&b.active);
  if(active('visiShip')){add('寒檀');add('圣约送葬人');add('伊内丝');}
  if(active('miraShip')){
   add('引星棘刺');
   if(route==='siracusa')add('伺夜');
  }
 }
 for(const uid of original)put(people.find(p=>p.uid===uid));
 for(const p of ranked)put(p);
 if(chosen.length!==limit||chosen.length===original.length&&chosen.every(p=>old.has(p.uid)))return original;
 return chosen.map(p=>p.uid);
}

// Applied only to the named rule's public-wave comparison. Other seats remain
// swappable. Preserve the concrete core already proposed, including its gold rank.
export function k1RosterCommitments(o,c,selected,branch){
 const set=new Set(selected);
 const board=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&set.has(p.uid));
 const name=p=>c.chess[p.id].canonicalFullName;
 const boss=o.public.round>=(o.public.bossRound??14);
 const names=branch==='jessica'?['浊心斯卡蒂','克莱门莎',...(!boss?['歌蕾蒂娅','空弦','断崖','白面鸮']:[])]:
  branch==='pith'?['浊心斯卡蒂','克莱门莎',...(!boss?['歌蕾蒂娅','瑕光','史尔特尔']:[])]:
  branch==='emperor'?['耀骑士临光',...(boss?['玛恩纳']:[])]:
  branch==='chiave'?['荒芜拉普兰德','铃兰']:
  branch==='pepe'?(boss?['异客']:['莱恩哈特','缇缇']):
  branch==='duyaoye'?['夕','溯光星源',...(boss?[yanPrimary(c.chess)]:['小满'])]:[];
 const required=new Set();
 if(Number(process.env.SP_REV560)>=20&&branch==='duyaoye'&&boss&&!board.some(u=>name(u)==='塞雷娅')){
  const heal=board.find(u=>['录武官','华法琳','白面鸮','夜莺','闪灵','纯烬艾雅法拉','流明'].includes(name(u)));
  if(heal)required.add(heal.uid);
 }
 if(branch==='duyaoye'&&boss&&board.some(p=>['夕','溯光星源'].includes(name(p))))
  for(const p of board.filter(p=>name(p)==='塞雷娅').slice(0,2))required.add(p.uid);
 if(branch==='chiave'){
  const partner=siracusaPartner(board,c);
  if(partner)required.add(partner.uid);
 }
 for(const n of names){
  const p=board.filter(u=>name(u)===n).sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||
   (b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid)[0];
  if(p)required.add(p.uid);
 }
 if(branch==='emperor'&&!boss&&process.env.STRONGHOLD_NEEDS558==='1'){
  for(const n of ['砾','瑕光']){
   const top=board.filter(p=>name(p)===n).sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden))[0];
   if(top)required.add(top.uid);
  }
 }
 if(branch==='jessica'){
  if(process.env.STRONGHOLD_NEEDS558!=='1'&&o.public.round<=9&&o.own.shop?.level<=3&&board.some(p=>name(p)==='琳琅诗怀雅')){
   const counts=memberCounts(o,c,selected);
   if(!counts.yanShip?.active&&!counts.investShip?.active)
    for(const p of board)if(name(p)==='琳琅诗怀雅')required.add(p.uid);
  }
  const kept=new Set(board.filter(p=>required.has(p.uid)&&pieceBonds(p,c).includes('skillfulShip')).map(name));
  for(const p of board)if(kept.size<2&&!kept.has(name(p))&&pieceBonds(p,c).includes('skillfulShip')){required.add(p.uid);kept.add(name(p));}
 }
 return [...required];
}

// A substitute may change identity while preserving the build's active threshold.
// Use observed equipment and harmony, just as memberCounts does for core bonds.
export function k1TierCommitments(o,c,selected,branch){
 const boss=o.public.round>=(o.public.bossRound??14);
 const gates=branch==='emperor'&&process.env.STRONGHOLD_OPS553==='1'?[['indomShip',2]]:
  branch==='chiave'&&(o.public.round>=9||assets(o).some(p=>p.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='荒芜拉普兰德'))?[['siracusaShip',6]]:
  branch==='jessica'?[['skillfulShip',2],...(boss||process.env.STRONGHOLD_OPERATIONS545==='1'?[['egirShip',5]]:[])]:
  branch==='pith'&&boss?[['egirShip',5],['raidShip',2]]:
  branch==='pepe'?[['preciShip',boss?3:2],['swiftShip',2],...(boss?[['sargonShip',6]]:[])]:
  branch==='duyaoye'?[['arcaneShip',2],['skillfulShip',2]]:[];
 if(!boss&&process.env.STRONGHOLD_NEEDS558==='1'&&['pith','jessica'].includes(branch))
  gates.push(['egirShip',3],['egirShip',5]);
 if(boss&&!roleGold558())gates.push(['suntShip',5]);
 if(!gates.length)return null;
 // An incomplete first proposal cannot waive an attainable six. The rule
 // proposal is reconstructed from actual inventory within the real seat cap.
 let counts=memberCounts(o,c,selected);
 if(branch==='chiave'&&counts.siracusaShip.count<6)
  counts=memberCounts(o,c,k1Roster(o,c,selected,'siracusa'));
 const floors=[...new Map(gates.map(v=>[v.join(':'),v])).values()].filter(([k,n])=>!counts[k]?.disabled&&counts[k]?.count>=n);
 const reserveVigil=branch==='duyaoye'&&process.env.STRONGHOLD_NEEDS558==='1'&&
    assets(o).some(p=>p?.kind==='chess'&&c.chess[p.id]?.canonicalFullName==='伺夜');
 if(!floors.length&&!reserveVigil)return null;
 const members=Object.fromEntries(assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id])
  .map(p=>[p.uid,[c.chess[p.id].canonicalFullName,pieceBonds(p,c),!!c.chess[p.id].isGolden]]));
 return {floors,members,...(reserveVigil?{reserveVigil}:{}),coreIds:floors.map(([k])=>k).filter(k=>c.bonds[k].isCore),harmonyEnabled:!counts.maniShip?.disabled};
}
export function preservesK1Tiers(contract,ids){
 if(!contract)return true;
 const roster=ids.map(id=>contract.members[id]).filter(Boolean);
 if(contract.reserveVigil&&roster.some(([name])=>name==='伺夜'))return false;
 const harmony=contract.harmonyEnabled&&roster.some(([,bs])=>bs.includes('maniShip'));
 return contract.floors.every(([k,n])=>{
  if(k==='suntShip')return roster.filter(([, , gold])=>gold).length>=n;
  const count=new Set(roster.filter(([,bs])=>bs.includes(k)).map(([name])=>name)).size;
  return count+Number(harmony&&count>0&&contract.coreIds.includes(k))>=n;
 });
}
