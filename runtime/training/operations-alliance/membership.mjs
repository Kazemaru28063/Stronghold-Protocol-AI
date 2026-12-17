import {assets,combatBondDisabled} from './identity.mjs';
let membershipMemo199=null;
// Only the synchronous, read-only strategy inference uses this scope. Never
// retain a catalog/inventory cache across live actions or a new observation.
export function withMembershipCache199(fn){const previous=membershipMemo199;membershipMemo199=new WeakMap();try{return fn();}finally{membershipMemo199=previous;}}
export function pieceBonds(p,c){
 let cache,key;
 if(membershipMemo199){let byId=membershipMemo199.get(c);if(!byId)membershipMemo199.set(c,byId=new Map());cache=byId.get(p.id);if(!cache)byId.set(p.id,cache=new Map());key=JSON.stringify((p.items||[]).map(i=>i.id));if(cache.has(key))return cache.get(key).slice();}
 const r=c.chess[p.id],out=new Set(r?.bonds||[]),items=(p.items||[]).map(i=>c.items[i.id]).filter(Boolean);if(items.some(i=>i.canGiveBond))for(const i of items)if(i.giveBondId&&c.bonds[i.giveBondId])out.add(i.giveBondId);
 const result=[...out];if(cache){cache.set(key,result);return result.slice();}return result;
}
export function memberCounts(o,c,ids){
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),chosen=new Set(ids),out={};
 for(const [id,b]of Object.entries(c.bonds)){
  const eligible=all.filter(p=>chosen.has(p.uid)||b.countMode==='BOARD_AND_DECK'&&(p.zone==='board'||p.zone==='hand'));
  const members=eligible.filter(p=>b.countMode==='BOARD_ALL_CHESS'?c.chess[p.id].isGolden:pieceBonds(p,c).includes(id));
  // User rule: ordinary/elite same full name count once; do not exploit helper quality.
  const names=[...new Set(members.map(p=>c.chess[p.id].canonicalFullName))],count=b.countMode==='BOARD_ALL_CHESS'?members.length:names.length,disabled=combatBondDisabled(o,id);
  const downward=b.thresholdTemplate==='count_threshold_downward';const tier=disabled?0:downward?(count===1?1:0):(b.thresholds||[]).filter(n=>n<=count).length;
  out[id]={id,count,names,tier,active:tier>0,disabled,layers:o.own.bonds.find(x=>(x.id||x.bondId)===id)?.layers||0};
 }
 const harmony=all.some(p=>chosen.has(p.uid)&&pieceBonds(p,c).includes('maniShip'))&&!combatBondDisabled(o,'maniShip');
 if(harmony)for(const [id,b]of Object.entries(c.bonds))if(b.isCore&&out[id].count&&!out[id].disabled){out[id].count++;out[id].harmony=1;out[id].tier=(b.thresholds||[]).filter(n=>n<=out[id].count).length;out[id].active=out[id].tier>0;}
 return out;
}
