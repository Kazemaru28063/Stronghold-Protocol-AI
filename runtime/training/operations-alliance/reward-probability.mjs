// Exact expectation of the BEST displayed goal utility in <=3 weighted,
// distinct-ID draws. Native promotion offers remove an ID after drawing it,
// not one copy. No RNG, future offer generation, or private stock access.
const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0),clamp=x=>Math.max(0,Math.min(1,x));
function entries(input){
 const byId=new Map();for(const [i,e]of input.entries()){
  if(!(e.weight>0))continue;const id=e.id??i,value=Math.max(0,e.value||0);
  if(byId.has(id)){const r=byId.get(id);if(r.value!==value)throw Error('Conflicting utility for one reward ID');r.weight+=e.weight;}
  else byId.set(id,{id,value,weight:e.weight});
 }return[...byId.values()];
}
export function bestRewardUtility(input,count=3,{floor=0}={}){
 if(!Number.isInteger(count)||count<1||count>3)throw Error('Only native one/two/three-choice rewards supported');
 const es=entries(input).map(e=>({...e,value:Math.max(floor,e.value)}));if(!es.length)return floor;
 if(es.length<=count)return Math.max(floor,...es.map(e=>e.value));
 const W=sum(es,e=>e.weight),values=[...new Set(es.map(e=>e.value))].filter(x=>x>0).sort((a,b)=>a-b);let result=0,previous=0;
 for(const value of values){
  const low=es.filter(e=>e.value<value),L=sum(low,e=>e.weight);let none=0;
  if(low.length>=count){
   if(count===1)none=L/W;
   else for(const a of low){
    if(count===2)none+=a.weight/W*(L-a.weight)/(W-a.weight);
    else for(const b of low)if(a.id!==b.id)none+=a.weight/W*b.weight/(W-a.weight)*(L-a.weight-b.weight)/(W-a.weight-b.weight);
   }
  }
  result+=(value-previous)*(1-clamp(none));previous=value;
 }
 return result;
}
export function tieredRewardUtility(tiers,count=3){
 let left=count,floor=0;
 for(const tier of tiers){const es=entries(tier);if(!es.length)continue;
  if(es.length<left){floor=Math.max(floor,...es.map(e=>e.value));left-=es.length;}
  else return bestRewardUtility(es,left,{floor});
 }
 return floor;
}
