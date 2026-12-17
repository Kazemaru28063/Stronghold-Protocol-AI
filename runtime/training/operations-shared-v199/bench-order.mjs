import {pieceBonds} from '../operations-alliance/membership.mjs';

// Keep presentation data off the wire. Only the native g.move object is sent.
const annotations=new WeakMap();
export function noteBench(action,notes){
 if(notes)annotations.set(action,notes);
 return action;
}
export const benchNotes=action=>annotations.get(action);

// Use the actual post-review contract, never a second set of purchase scores.
// Positions are not stable identifiers. A merge or withdrawal can change them.
export function benchPlan(own,c,d){
 const e=d.economy??{},kept=new Set([...(d.protectedUids??[]),...(e.protectedStructureUids??[])]);
 const sales=d.saleValues??e.saleValues??[];
 const temporary=new Set(sales.filter(x=>x.temporaryStacker).map(x=>x.uid));
 const listed=new Map(sales.filter(x=>x.canSell!==false).map(x=>[x.uid,x.order]));
 const allowed=new Set(e.disposableUids??listed.keys());
 const pairKeep=new Set(e.pairKeepUids),released=new Set(e.releasePairUids);
 const quality=new Map((e.pairQuality??[]).flatMap(q=>(q.uids??[]).map(uid=>[uid,q])));
 const copies=new Map(),first=new Map();
 const units=[...(own.board??[]),...own.hand].filter(p=>p?.kind==='chess'&&c.chess[p.id]);
 for(const p of units)if(!c.chess[p.id].isGolden)copies.set(p.id,(copies.get(p.id)??0)+1);
 const rows=[];
 for(const [slot,p]of own.hand.entries()){
  if(p?.kind!=='chess'||!c.chess[p.id])continue;
  const {uid,id}=p,bonds=pieceBonds(p,c),q=quality.get(uid);
  const sale=allowed.has(uid)&&listed.has(uid)&&!kept.has(uid);
  const pair=!released.has(uid)&&(copies.get(id)??0)>=2&&(pairKeep.has(uid)||!q?.retirePair);
  const investor=bonds.includes('investShip');
  const gate=bonds.includes('miraShip')?'奇迹':bonds.includes('visiShip')?'远见':'';
  const key=c.chess[id].baseId??id;
  if(!first.has(key))first.set(key,slot);
  const order=sale?listed.get(uid):null;
  let group,tag;
  if(!sale&&investor){group=0;tag='投资人';}
  else if(!sale&&gate){group=1;tag=gate;}
  else if(!sale&&!pair){group=2;tag=kept.has(uid)?'保护':'保留';}
  else if(pair){group=3;tag='对子';}
  else if(!released.has(uid)&&(pairKeep.has(uid)||q?.held===1&&!q.retirePair&&(q.production||q.target||q.visibleCompletion))){
   group=4;tag='留作对子';
  }else if(temporary.has(uid)){group=5;tag='临时叠层';}
  else{group=6;tag='可售';}
  const reason=[tag,group<3&&pair?'对子':'',sale?'出售顺位 '+(order+1):'合同未授权出售'].filter(Boolean).join(' · ');
  rows.push({uid,group,tag,reason,order,first:first.get(key),slot});
 }
 rows.sort((a,b)=>a.group-b.group||(a.group>=5?b.order-a.order:0)||a.first-b.first||a.slot-b.slot);
 return rows.map(({uid,tag,reason,order})=>({uid,tag,reason,order}));
}

// A pass moves operators into earlier empty/operator slots. Items, summons and temp
// stay in place. Every swap is submitted individually and its result reread.
export function createBenchOrder(c,observe,send){
 let demand,steps=0,round,notes;
 function arrange(deadline=Infinity){
  if(!demand||performance.now()>=deadline)return;
  let view=observe();
  if(view.public.round!==round||view.public.phase!=='PREP'||view.own.ready||
     view.own.shop?.rewardOffer||view.own.personalChoice||view.own.temp?.some(Boolean))return;
  const rows=benchPlan(view.own,c,demand);
  const slots=view.own.hand.flatMap((p,i)=>!p||p.kind==='chess'&&c.chess[p.id]?[i]:[]);
  notes=rows;
  for(const [i,idx]of slots.slice(0,rows.length).entries()){
   const uid=rows[i].uid;
   if(view.own.hand[idx]?.uid===uid)continue;
   if(performance.now()>=deadline||!view.own.hand.some(p=>p?.uid===uid))break;
   send(noteBench({t:'g.move',uid,to:{area:'hand',idx}},rows));
   view=observe();
   if(view.public.phase!=='PREP'||view.public.round!==round||view.own.hand[idx]?.uid!==uid)break;
  }
  steps=0;
 }
 return {
  capture(o,d){
   round=o.public.round;
   demand=d?.saleValues?d:null;
  },
  afterStep(action,deadline){
   if(++steps>=5&&['g.refresh','g.freeze','g.levelUp'].includes(action.t))arrange(deadline);
  },
  finish(deadline){notes=undefined;arrange(deadline);return notes;}
 };
}
