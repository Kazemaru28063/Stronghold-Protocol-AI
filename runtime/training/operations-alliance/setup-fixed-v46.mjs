import {fixedSetupPreference as previous} from './setup-fixed-v33.mjs';

export function kazCoverFeasibility(pub,c){
 const banned=new Set(pub.bannedChess||[]),required=['瑕光','斯卡蒂','灰毫'];
 const cards=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=3&&!banned.has(r.baseId)&&!banned.has(r.chessId));
 const byName=new Map(cards.map(r=>[r.canonicalFullName,r]));
 const missing=required.filter(n=>!byName.has(n));
 if(missing.length)return{feasible:false,missing,witness:[]};
 const bonds=['raidShip','steadShip','kazimierzShip','deputShip'],targets=[2,3,3,3];
 const add=(v,r)=>v.map((n,i)=>Math.min(targets[i],n+Number(r.bonds.includes(bonds[i]))));
 const base=required.reduce((v,n)=>add(v,byName.get(n)),[0,0,0,0]);
 let states=new Map([[base.join(','),{counts:base,names:required}]]);
 for(const [name,r]of byName){
  if(required.includes(name))continue;
  const next=new Map(states);
  for(const v of states.values()){
   if(v.names.length>=8)continue;
   const counts=add(v.counts,r),key=counts.join(','),names=[...v.names,name];
   if(!next.has(key)||names.length<next.get(key).names.length)next.set(key,{counts,names});
  }states=next;
 }
 const solved=states.get(targets.join(','));
 return{feasible:!!solved,missing,witness:solved?.names||[],targets:Object.fromEntries(bonds.map((id,i)=>[id,targets[i]])),cap:8};
}
export function fixedSetupPreference(pub,c,p){
 const r=previous(pub,c,p);
 if(p.route==='kazimierz'&&p.tempoK>0&&p.tempoK<.5){
  r.reasons=r.reasons.filter(x=>!(x.kind==='required-low-tier-side-pool-damaged'&&x.id==='indomShip'));
  r.coverFeasibility=kazCoverFeasibility(pub,c);
  if(!r.coverFeasibility.feasible)r.reasons.push({kind:'low-k-2333-unavailable',...r.coverFeasibility});
  r.accept=!r.reasons.length;
 }return r;
}
export function fixedTeamSetupPreference(pub,c,profiles){
 const players=profiles.map(p=>fixedSetupPreference(pub,c,p));
 return{accept:players.every(p=>p.accept),players,source:'Public pool only; low Kaz requires Blemishine, Skadi, Ashlock and a feasible eight-slot 2333 roster'};
}
