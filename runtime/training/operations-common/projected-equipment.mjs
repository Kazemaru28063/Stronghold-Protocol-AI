import {assets} from '../operations-cover/identity.mjs';

// Native validation correctly rejects negative UIDs. Conditional strategy
// frames deliberately use them, however: the incoming unit does not exist yet.
// Give this private, read-only candidate calculation a collision-free native
// view, then restore all plan identities before crossing the contract boundary.
const uidKey=k=>/uid(s)?$/i.test(k)||['target','recoverFrom','copyTarget'].includes(k);
function remap(value,ids,key=''){
 if(typeof value==='number')return uidKey(key)&&ids.has(value)?ids.get(value):value;
 if(Array.isArray(value))return value.map(v=>remap(v,ids,key));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,remap(v,ids,k)]));
 return value;
}
export function projectedEquipment(o,ctx,calculate){
 const all=assets(o),used=new Set(all.flatMap(p=>[p.uid,...(p.items||[]).map(i=>i.uid)]));
 const forward=new Map(),backward=new Map();let next=2_000_000_000;
 for(const uid of used)if(uid<0){while(used.has(next))next--;forward.set(uid,next);backward.set(next,uid);next--;}
 if(!forward.size)return calculate(o,ctx);
 const q=remap(o,forward),local={...ctx,best:remap(ctx.best,forward),demand:remap(ctx.demand,forward)};
 if(ctx.evaluate)local.evaluate=x=>remap(ctx.evaluate(remap(x,backward)),forward);
 return remap(calculate(q,local),backward);
}

