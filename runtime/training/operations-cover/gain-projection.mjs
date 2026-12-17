import {assets} from './identity.mjs';
// A visible inventory counterfactual for ranking, NOT a replacement for native
// acquire/onGain/merge/equipment/reward settlement. No future reward is sampled.
export function projectVisibleGain(o,incoming,c){
 const r=c.chess[incoming.id],need=c.config.economy.mergeCountOverrides?.[r?.baseId]||c.config.economy.mergeCount||3;
 const order={temp:0,hand:1,board:2},copies=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.baseId===r?.baseId&&!c.chess[p.id]?.isGolden).sort((a,b)=>order[a.zone]-order[b.zone]||a.slot-b.slot);
 const merges=r&&!r.isGolden&&r.goldenId&&copies.length+1>=need,consumed=merges?copies.slice(0,need-1):[],remove=new Set(consumed.map(x=>x.uid));
 const gained=merges?{uid:incoming.uid,id:r.goldenId,kind:'chess',golden:true,items:[]}:incoming;
 const own={...o.own,board:o.own.board.filter(p=>!remove.has(p.uid)),hand:o.own.hand.map(p=>remove.has(p?.uid)?null:p),temp:o.own.temp.map(p=>remove.has(p?.uid)?null:p)};
 own.hand=[...own.hand,gained];
 return{observation:{...o,own},projection:{kind:'visible-inventory-estimate',autoMergePossible:!!merges,consumedUids:[...remove],lostDeployedSlots:consumed.filter(x=>x.zone==='board').length,
  gainedId:gained.id,returnedEquipmentIntents:consumed.flatMap(p=>(p.items||[]).map(it=>({itemUid:it.uid,id:it.id,status:'native-return-then-reallocate'}))),
  unseenRewardValue:0,notSimulated:['onGain/onMerge callbacks','inventory pool availability','native reward contents','equipment merge/overflow outcomes']}};
}
