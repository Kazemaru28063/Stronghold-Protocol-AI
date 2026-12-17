// One prepared context belongs to one inventory, catalog and option set.
// Whether a unit is useful to promote does not depend on the candidate roster.
// Only its eligibility (selected, or the high-K Kaz reserve exception) does.
export function promotionInventoryValue(value,groups,prepared,selected,c,isRelevant,includeReserves=false){
 const memo=prepared.promotionRelevant??=new Map();
 for(const group of groups.values()){
  if(group.filter(p=>!c.chess[p.id].isGolden).length<2)continue;
  if(group.some(p=>{
   if(!includeReserves&&!selected.has(p.uid))return false;
   if(!memo.has(p.uid))memo.set(p.uid,isRelevant(p));
   return memo.get(p.uid);
  }))value+=.75;
 }
 return value;
}
