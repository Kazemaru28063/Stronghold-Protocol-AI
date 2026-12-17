import {assets,combatBondDisabled} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {preservesK1Tiers} from './k1-core-roster.mjs';

// A joint swap is a competing proposal, never a command to change the field.
// Build from revealed units, including conversions. No preview or combat result.
export function kazOutputLines(o,c,preferred,required=[]){
 const floors=[['kazimierzShip',6],['indomShip',2],['raidShip',2]];
 const limit=preferred.length,home=floors[0][0];
 if(limit<6||floors.some(([b])=>combatBondDisabled(o,b)))return [];
 const old=new Set(preferred),must=new Set(required);
 const held=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]).map(p=>{
  const r=c.chess[p.id];
  return {id:p.uid,name:r.canonicalFullName,gold:!!r.isGolden,tier:r.tier,items:p.items?.length??0,bs:pieceBonds(p,c)};
 }).filter(p=>p.name!=='琳琅诗怀雅');
 const coreIds=floors.map(([b])=>b).filter(b=>c.bonds[b].isCore);
 const harmonyEnabled=!combatBondDisabled(o,'maniShip');
 const members=Object.fromEntries(held.map(p=>[p.id,[p.name,p.bs,p.gold]]));
 const contract={floors,members,coreIds,harmonyEnabled};
 const attained=ids=>preservesK1Tiers(contract,ids);
 if(!attained(held.map(p=>p.id))||required.some(id=>!members[id]))return [];
 const carry=held.filter(p=>p.name==='玛恩纳').sort((a,b)=>b.gold-a.gold||b.items-a.items||old.has(b.id)-old.has(a.id))[0];
 if(carry&&!held.some(p=>p.name===carry.name&&must.has(p.id)))must.add(carry.id);
 if(must.size>limit)return [];
 const priority=p=>Number(p.bs.includes(home))+Number(p.bs.includes('indomShip')||p.bs.includes('raidShip'));
 const rest=held.filter(p=>!must.has(p.id)).sort((a,b)=>priority(b)-priority(a)||old.has(b.id)-old.has(a.id)||b.gold-a.gold||b.tier-a.tier||b.items-a.items||a.id-b.id);
 const selected=[...must],out=[],seen=new Set();
 function visit(i){
  const n=limit-selected.length;
  if(rest.length-i<n||out.length>=3)return;
  if(!n){
   if(!attained(selected))return;
   const key=selected.map(id=>members[id][0]).sort().join('/');
   if(seen.has(key))return;
   seen.add(key);
   const added=selected.filter(id=>!old.has(id));
   out.push(preferred.map(id=>selected.includes(id)?id:added.shift()));
   return;
  }
  // An additional seat can supply at most one new name plus a harmony bonus.
  const names=new Set(selected.filter(id=>members[id][1].includes(home)).map(id=>members[id][0]));
  if(names.size+n+Number(harmonyEnabled&&coreIds.includes(home))<6)return;
  for(let j=i;j<=rest.length-n&&out.length<3;j++){
   selected.push(rest[j].id);visit(j+1);selected.pop();
  }
 }
 visit(0);
 return out;
}
