import {checkAction} from '../operations-cover/native-actions.mjs';
import {pieceBonds} from './membership.mjs';

const bond=(o,k)=>o.own.bonds.find(v=>(v.bondId??v.id)===k);
function leads(o){
 const k=bond(o,'kazimierzShip');
 return k?.active&&k.layers>0&&!o.own.bonds.some(b=>b.active&&b!==k&&(b.bondId??b.id)!=='indomShip'&&b.layers>=k.layers);
}
// No foresight of Flametail's random grant. Open the window only when even a
// possible Ashlock would otherwise spend her effect on capped Indomitable.
export function gainWindow(o,c,a){
 if(o.own.bandId!=='band_emperor'||o.public.phase!=='PREP')return null;
 const slot=a.t==='g.buy'?o.own.shop.slots[a.slot]:a.t==='g.reward'?o.own.shop.rewardOffer?.slots[a.idx]:null;
 const name=p=>c.chess[p?.id]?.canonicalFullName??c.chess[p?.id]?.name;
 if(!slot||!['焰尾','灰毫'].includes(name(slot))||!checkAction(o,a,c).plausible)return null;
 const un=bond(o,'indomShip');
 if(!un?.active||un.count!==2||un.layers<200||!leads(o)||bond(o,'kazimierzShip').layers>un.layers)return null;
 const board=o.own.board.filter(p=>p.kind==='chess');
 const members=board.filter(p=>pieceBonds(p,c).includes('indomShip'));
 const mates=members.filter(p=>name(p)!=='砾'&&!pieceBonds(p,c).includes('kazimierzShip'));
 if(!mates.length||mates.some(p=>name(p)!==name(mates[0])||o.own.board.some(q=>q.ownerUid===p.uid)))return null;
 // Every copy of the same partner has to leave. Keep one free bench slot for the actual purchase.
 const hand=o.own.hand,empty=hand.flatMap((p,i)=>p?[]:[i]);
 const swaps=hand.flatMap((p,i)=>p?.kind==='chess'&&p.ownerUid==null&&
   !['灰毫','焰尾','野鬃','远牙'].includes(name(p))&&!pieceBonds(p,c).includes('indomShip')&&
   !c.chess[p.id]?.tokens?.length?[i]:[]);
 const slots=[...empty.slice(1),...swaps];
 if(slots.length<mates.length)return null;
 return mates.map((p,i)=>({take:{t:'g.move',uid:p.uid,to:{area:'hand',idx:slots[i]}},
  restore:{t:'g.move',uid:p.uid,to:{area:'board',row:p.row,col:p.col},dir:p.dir??'RIGHT'}}));
}

// The prep coordinator owns movement. The original shop port still validates
// the quote, observation id and action, and sees the restored state on return.
export function prepPort556(port,c,move){
 if(process.env.STRONGHOLD_OPS556!=='1')return port;
 return {...port,async act(a,args={}){
  if(a.t!=='g.buy'&&a.t!=='g.reward')return port.act(a,args);
  const before=port.observe();
  const plan=before.observationId===args.observationId&&gainWindow(before,c,a);
  if(!plan||performance.now()>=(args.deadlineAt??Infinity))return port.act(a,args);
  const undo=[];let result;
  try{
   for(const step of plan){
    if(!move(step.take))break;
    undo.unshift(step.restore);
   }
   const mid=port.observe();
   if(!bond(mid,'indomShip')?.active&&leads(mid)&&checkAction(mid,a,c).plausible)
    result=await port.act(a,{...args,observationId:mid.observationId});
  }finally{
   for(const step of undo)if(!move(step))throw Error('Failed to restore the original blocker after the gain window');
  }
  const after=port.observe();
  if(!bond(after,'indomShip')?.active)throw Error('Indomitable did not reopen after the gain window');
  if(!result)return port.act(a,{...args,observationId:after.observationId});
  return {...result,before,after};
 }};
}

