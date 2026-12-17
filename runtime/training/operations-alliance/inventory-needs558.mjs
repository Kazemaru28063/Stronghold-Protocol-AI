import {copyIntent,revision560} from './copy-intent560.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {visibleCounterNeeds} from '../operations-cover/counter-plan.mjs';
import {pieceBonds,memberCounts} from './membership.mjs';

export const sharedNeeds=()=>process.env.STRONGHOLD_NEEDS558==='1';
// The already frozen comparison panel retains its original objective.
export const roleGold558=()=>sharedNeeds()&&(process.env.STRONGHOLD_PAIRED558!=='1'||process.env.STRONGHOLD_ROLEGOLD558==='1');
export const indomComplete=o=>(o.own.bonds?.find(b=>(b.bondId??b.id)==='indomShip')?.layers??0)>=200;
export const donorFor=branch=>branch==='emperor'?'焰尾':branch==='chiave'?'忍冬':null;

// Derive needs from the currently observed inventory. Count bodies for production,
// names for thresholds. Never persist a UID's role across economic decisions.
export function inventoryNeeds(o,c,branch,units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id])){
 const name=p=>c.chess[p.id].canonicalFullName;
 const gold=p=>!!c.chess[p.id].isGolden;
 const sorted=units.slice().sort((a,b)=>Number(gold(b))-Number(gold(a))||
  (b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid);
 const group=n=>sorted.filter(p=>name(p)===n);
 const owned=new Set(sorted.map(name));
 const road=o.public.round<(o.public.bossRound??14);
 const pair=donorFor(branch),support=group('铃兰');
 // A road copy is for production. On the Siracusa boss team the first
 // supporter still amplifies damage, even without any additional copies.
 const bossSupport=branch==='chiave'&&!road&&['student','rule'].includes(process.env.SP_PREVIEW616);
 const needsSuz=!!pair&&!support.some(gold)&&support.length<(road?2:bossSupport?1:0);
 const protect=new Set(),wanted=[];
 const revealNow=branch==='chiave'&&visibleCounterNeeds(o,c).stealthNow;
 const prefer=(n,count=1,mandatory=false)=>{
  for(const p of group(n).slice(0,count)){
   if(mandatory)protect.add(p.uid);
   if(!wanted.includes(p.uid))wanted.push(p.uid);
  }
 };
 const full=indomComplete(o);
 const intent=revision560()?copyIntent(o,c,branch,units):null;
 const secondHoney=!!intent?.finishHoney||road&&branch==='chiave'&&group('忍冬').filter(gold).length===1&&
  (support.length>=2||support.some(gold));
 const reserveSuz=()=>{
  if(pair&&road){
   for(const p of support.slice(0,support.some(gold)?1:2))protect.add(p.uid);
   if(support.length&&owned.has(pair)){
    prefer(pair,1,true);prefer('铃兰',support.some(gold)?1:2,true);
   }
  }
 };
 if(road)switch(branch){
  case 'emperor':
   prefer('砾',full?1:2,true);prefer('瑕光',1,true);prefer('耀骑士临光',1,true);prefer('远牙');
   reserveSuz();
   if(full){prefer('瑕光',2);prefer('琳琅诗怀雅');}
   break;
  case 'chiave':
   prefer('荒芜拉普兰德',1,true);
   reserveSuz();
   if(support.length&&!owned.has(pair)){prefer('普罗旺斯');prefer('铃兰');}
   // Order matters when only two seats remain beyond six distinct names.
   prefer('缄默德克萨斯',1,true);
   if(road&&owned.has('凛御银灰')&&!o.public.disabledBonds?.includes('kjeragShip')){
    const extra=sorted.filter(p=>name(p)!=='凛御银灰'&&pieceBonds(p,c).includes('kjeragShip'));
    if(new Set(extra.map(name)).size>=2){
     for(const p of extra)if(p.items?.length===2)prefer(name(p),1,true);
     prefer('凛御银灰',1,true);
    }
   }
   // Vigil needs kills to stack Miracle, so offer him for combat only at home.
   if(owned.has('伺夜')&&o.own.bonds?.some(b=>(b.bondId??b.id)==='miraShip'&&b.active))prefer('伺夜');
   if(revealNow)prefer('伊内丝',1,true);
   prefer('琳琅诗怀雅');
   break;
  case 'duyaoye':
   prefer('夕',2,true);prefer('溯光星源',2,true);
   if(Number(process.env.SP_REV560)>=20||owned.has('夕')||owned.has('溯光星源'))prefer('塞雷娅',2,true);
   if(Number(process.env.SP_REV560)>=20&&road)prefer('余',1,true);
   break;
 }
 const aspirationalSkill=road&&branch==='duyaoye'&&!owned.has('溯光星源');
 const capped=n=>n==='铃兰'&&!!pair&&!needsSuz&&!intent?.finishSupport||branch==='emperor'&&n==='砾'&&full&&owned.has(n)||
   branch==='duyaoye'&&n==='塞雷娅'&&(Number(process.env.SP_REV560)>=20?
    group(n).length>=2&&(group(n).some(gold)||!road||o.own.shop.level<5):
    group(n).some(gold)||group(n).length>=2);
 const allowMember=(r,goals)=>{
  if(!r||owned.has(r.canonicalFullName))return false;
  return goals.some(([b,k])=>r.bonds.includes(b)&&!o.public.disabledBonds?.includes(b)&&
   new Set(sorted.filter(p=>pieceBonds(p,c).includes(b)).map(name)).size<k);
 };
 return {intent,protect,wanted,revealNow,road,secondHoney,aspirationalSkill,capped,allowMember,needsSuz,full};
}

// Offer a production-first neighbour for real combat review. A sale floor
// is not a deployment lock: losing the battle may justify fewer producers.
export function productionRoster(o,c,preferred,branch){
 if(!sharedNeeds()||o.public.round>=(o.public.bossRound??14)||!['emperor','chiave'].includes(branch))return preferred;
 const needs=inventoryNeeds(o,c,branch);
 const priorities=needs.wanted,units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null);
 const pool=new Map(units.map(p=>[p.uid,p]));
 const ids=preferred.slice(),counts=memberCounts(o,c,preferred);
 const gates=branch==='emperor'?['indomShip','raidShip','kazimierzShip']:['siracusaShip'];
 const floor=gates.map(b=>[b,counts[b]?.tier??0]);
 const settled=new Set();
 const price=uid=>{
  const p=pool.get(uid),r=c.chess[p.id];
  return (p.items?.length??0)*10+Number(r.isGolden)*4+
    Number(r.canonicalFullName==='玛恩纳')*50+
    Number(!ids.some(v=>v!==uid&&c.chess[pool.get(v).id].baseId===r.baseId))*3+
    Number(priorities.includes(uid))*2;
 };
 for(const uid of priorities){
  if(!ids.includes(uid)){
   const options=ids.filter(x=>!settled.has(x)).sort((a,b)=>price(a)-price(b));
   for(const old of options){
    const next=ids.map(x=>x===old?uid:x),after=memberCounts(o,c,next);
    if(floor.every(([b,n])=>after[b].tier>=n)){ids[ids.indexOf(old)]=uid;break;}
   }
  }
  if(ids.includes(uid))settled.add(uid);
 }
 return ids.some(uid=>!preferred.includes(uid))?ids:preferred;
}
