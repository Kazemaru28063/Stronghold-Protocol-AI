import {assets,combatBondDisabled} from './identity.mjs';
import {pieceBonds,memberCounts} from './membership.mjs';

// Flametail pays on acquisition. Fartooth needs a field seat to grant her trait.
export function preferFieldFartooth(o,c,preferred){
 const all=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const field=new Set(preferred),name=p=>c.chess[p.id].canonicalFullName;
 if(all.some(p=>field.has(p.uid)&&name(p)==='远牙'))return preferred;
 const candidates=all.filter(p=>!field.has(p.uid)&&name(p)==='远牙')
  .sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||(b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid);
 const flames=all.filter(p=>field.has(p.uid)&&name(p)==='焰尾').sort((a,b)=>Number(c.chess[a.id].isGolden)-Number(c.chess[b.id].isGolden));
 if(!candidates.length||!flames.length)return preferred;
 const before=memberCounts(o,c,preferred);
 for(const far of candidates)for(const flame of flames){
  const next=preferred.map(id=>id===flame.uid?far.uid:id),after=memberCounts(o,c,next);
  if(['indomShip','kazimierzShip','raidShip'].every(b=>(after[b]?.tier??0)>=(before[b]?.tier??0)))return next;
 }
 return preferred;
}

// Between three and six distinct Kazimierz names the home tier does not change.
// A field producer may displace an acquisition specialist if the active tiers survive.
export function preferKazFieldProducers(o,c,preferred){
 if(o.public.round>=(o.public.bossRound??14))return preferFieldFartooth(o,c,preferred);
 const all=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const name=p=>c.chess[p.id].canonicalFullName??c.chess[p.id].name;
 const tierIds=['indomShip','kazimierzShip','raidShip'];
 const targets=new Set(['野鬃','灰毫','焰尾']);
 let selected=preferred;
 for(const producer of ['耀骑士临光','远牙','空弦']){
  if(all.some(p=>selected.includes(p.uid)&&name(p)===producer))continue;
  const best=all.filter(p=>name(p)===producer).sort((a,b)=>Number(!!c.chess[b.id].isGolden)-Number(!!c.chess[a.id].isGolden)||a.uid-b.uid)[0];
  if(!best)continue;
  const before=memberCounts(o,c,selected);
  const outgoing=all.filter(p=>selected.includes(p.uid)&&targets.has(name(p)))
   .sort((a,b)=>(a.items?.length??0)-(b.items?.length??0)||Number(!!c.chess[a.id].isGolden)-Number(!!c.chess[b.id].isGolden)||a.uid-b.uid);
  for(const old of outgoing){
   const next=selected.map(id=>id===old.uid?best.uid:id),after=memberCounts(o,c,next);
   if(tierIds.every(id=>(after[id]?.tier??0)>=(before[id]?.tier??0))){selected=next;break;}
  }
 }
 if(process.env.STRONGHOLD_OPERATIONS546==='1'&&
    (o.own.bonds?.find(b=>b.bondId==='indomShip')?.layers??0)>=200){
  if(process.env.STRONGHOLD_OPS553==='1'&&!o.own.bonds?.some(b=>b.bondId==='investShip'&&b.active)){
   const banker=all.find(p=>!selected.includes(p.uid)&&name(p)==='琳琅诗怀雅'&&c.chess[p.id].isGolden);
   const spare=all.find(p=>selected.includes(p.uid)&&name(p)==='锡人'&&!p.items?.length);
   if(banker&&spare){
    const swap=selected.map(uid=>uid===spare.uid?banker.uid:uid);
    const counts=memberCounts(o,c,swap),current=memberCounts(o,c,selected);
    if(tierIds.every(id=>(counts[id]?.tier??0)>=(current[id]?.tier??0)))selected=swap;
   }
  }
  const before=memberCounts(o,c,selected);
  const gravel=all.filter(p=>selected.includes(p.uid)&&name(p)==='砾');
  const next=all.filter(p=>!selected.includes(p.uid)&&name(p)==='瑕光')
   .sort((a,b)=>Number(!!c.chess[b.id].isGolden)-Number(!!c.chess[a.id].isGolden)||a.uid-b.uid)[0];
  const spare=gravel.filter(p=>!p.items?.length)
   .sort((a,b)=>Number(!!c.chess[a.id].isGolden)-Number(!!c.chess[b.id].isGolden)||b.uid-a.uid)[0];
  if(next&&spare&&gravel.length>=2){
   const roster=selected.map(id=>id===spare.uid?next.uid:id),after=memberCounts(o,c,roster);
   if(tierIds.every(id=>(after[id]?.tier??0)>=(before[id]?.tier??0)))return roster;
  }
 }
 return selected;
}

// Complete only the attainable BOSS core. Enumerating in increasing number of
// substitutions keeps the native teacher's free seats whenever they still fit.
export function ordinaryKazBossLineup(o,c,preferred){
 if(o.public.round<(o.public.bossRound??14)||!preferred.length||combatBondDisabled(o,'indomShip'))return preferred;
 const all=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const field=new Set(preferred),reserve=all.filter(p=>!field.has(p.uid));if(!reserve.length)return preferred;
 const boost=p=>(p.items??[]).some(i=>c.items[i.id]?.name==='源石溶剂');
 const table=new Map(all.map(p=>{
  const unit=c.chess[p.id],name=unit.canonicalFullName??unit.name;
  return [p.uid,{name,rank:2*Number(!!unit.isGolden)+(name==='砾'?Number(boost(p)):0),bonds:pieceBonds(p,c)}];
 }));
 if(preferred.some(id=>!table.has(id)))return preferred;
 const bestRank=name=>Math.max(-1,...[...table.values()].filter(r=>r.name===name).map(r=>r.rank));
 const gravel=bestRank('砾'),terminal=bestRank('玛恩纳'),nearl=bestRank('耀骑士临光'),harmony=!combatBondDisabled(o,'maniShip');
 const homeEnabled=!combatBondDisabled(o,'kazimierzShip'),raidEnabled=!combatBondDisabled(o,'raidShip');
 function score(ids){
  const home=new Set(),indom=new Set(),raid=new Set();let g=0,m=0,mani=0,haste=0;
  for(const id of ids){
   const row=table.get(id);
   if(row.name==='砾'&&row.rank===gravel)g=1;
   if(row.name==='玛恩纳'&&row.rank===terminal)m=1;
   if(row.name==='耀骑士临光'&&row.rank===nearl)haste=1;
   if(row.bonds.includes('kazimierzShip'))home.add(row.name);
   if(row.bonds.includes('indomShip'))indom.add(row.name);
   if(row.bonds.includes('raidShip'))raid.add(row.name);
   if(harmony&&row.bonds.includes('maniShip'))mani=1;
  }
  return 16*m+8*Number(indom.size>=2)+4*g+2*Number(homeEnabled&&home.size+mani>=6)+Number(raidEnabled&&raid.size>=2)+haste/2;
 }
 const ceiling=score([...table.keys()]);let best=preferred,maximum=score(preferred);
 if(maximum===ceiling)return preferred;
 function choose(items,n,offset,selection,visit){
  if(!n)return visit(selection);
  for(let j=offset;j<=items.length-n;j++){
   selection.push(items[j]);const done=choose(items,n-1,j+1,selection,visit);selection.pop();
   if(done)return true;
  }
  return false;
 }
 const spots=preferred.map((_,j)=>j),bench=reserve.map(p=>p.uid);
 for(let k=1;k<=Math.min(spots.length,bench.length);k++){
  if(choose(spots,k,0,[],out=>choose(bench,k,0,[],into=>{
   const ids=preferred.slice();out.forEach((j,i)=>{ids[j]=into[i];});
   const v=score(ids);if(v>maximum){maximum=v;best=ids;}
   return maximum===ceiling;
  })))break;
 }
 return best;
}
