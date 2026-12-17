import {counterKit,visibleCounterNeeds} from './counter-plan.mjs';
// A support's ability to target flying enemies does not discharge the DPS requirement.
// The short-ranged defender slot is usable in an Aegir firing line.
export function earlyShooter(p,c){
 const card=c.chess[p?.id];
 return !!card&&(card.canonicalFullName==='深巡'||
   (['SNIPER','CASTER'].includes(card.profession)&&counterKit(p,c).primaryAir>0));
}
export function airDemand(o,c){
 if(o.public.round>8)return 0;
 const a=visibleCounterNeeds(o,c);
 if(!a.airKnown)return 0;
 const total=o.own.nextEnemies?.reduce((n,e)=>n+(e.count??1),0)??0;
 return a.airCount*2>total?2:1;
}
// Prioritise the last shooter over equivalent disposable bodies. The original
// sale authorisations, upgrade, core purchases and limits remain in force.
export function preferAirCover(o,c,d,people){
 const want=airDemand(o,c);
 if(!want)return;
 const shooters=people.filter(p=>p.ownerUid==null&&earlyShooter(p,c));
 if(!shooters.length||shooters.length>want)return;
 const keep=new Set(shooters.map(x=>x.uid));
 const sales=d.saleValues.map(s=>keep.has(s.uid)?{...s,counterReserveLoss:Math.max(s.counterReserveLoss||0,1),order:s.order+people.length+1}:s);
 d.saleValues=d.economy.saleValues=sales.sort((a,b)=>a.order-b.order);
}

