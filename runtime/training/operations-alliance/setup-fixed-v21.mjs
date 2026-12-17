import {ROUTES} from './routes-v21.mjs';
import {coverSetupPreference} from '../operations-cover/setup-preference.mjs';

// This is an experimental cohort filter, not an online rescue/restart action.
// Only the setup already visible to humans may decide whether to reroll.
export function fixedSetupPreference(pub,c,{route,tempoK=.3}={}){
 if(!ROUTES[route])throw Error('Unknown fixed route: '+route);
 const spec=tempoK===0?ROUTES.mixed:ROUTES[route],banned=new Set(pub.bannedChess||[]),reasons=[];
 const cards=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy);
 // Native bans remove a card when ALL its memberships are disabled. The
 // public bannedChess list already contains the resolved result; a disabled
 // identity alone cannot tell us whether a mixed card remains obtainable.
 const bannedCard=r=>banned.has(r.baseId)||banned.has(r.chessId);
 const home=spec.home?cards.filter(r=>r.bonds.includes(spec.home)):[];
 const missing=home.filter(bannedCard).map(r=>r.canonicalFullName);
 if(missing.length)reasons.push({kind:'home-pool-damaged',home:spec.home,names:[...new Set(missing)]});
 const checks={};
 const low=(id,{required=false}={})=>{
  if(checks[id]){checks[id].required ||= required;return checks[id];}
  // Gravel is the anchor, not its own second distinct Indom member.
  const pool=cards.filter(r=>r.tier<=2&&r.bonds.includes(id)&&!(route==='kazimierz'&&id==='indomShip'&&r.canonicalFullName==='砾')),removed=pool.filter(bannedCard),remaining=pool.filter(r=>!bannedCard(r));
  // One intact partner can join a higher-tier home member (e.g. Blemishine).
  // Two banned low-tier names, or losing the entire low-tier pool, excludes it.
  const damaged=removed.length>=2||pool.length>0&&!remaining.length;
  return checks[id]={id,required,available:remaining.map(r=>r.canonicalFullName),removed:removed.map(r=>r.canonicalFullName),damaged};
 };
 const requireLow=id=>{const x=low(id,{required:true});if(x.damaged)reasons.push({kind:'required-low-tier-side-pool-damaged',...x});};
 if(tempoK===0){const cover=coverSetupPreference(pub,c);reasons.push(...cover.reasons);}
 else{
  for(const id of spec.side)low(id);
  if(route==='kazimierz'){requireLow('indomShip');requireLow('raidShip');}
  else if(route==='aegir'){
   if(low('raidShip').damaged&&low('skillfulShip').damaged)reasons.push({kind:'both-aegir-speed-packages-damaged'});
  }else if(route==='mixed'){
   if(low('preciShip').damaged&&low('arcaneShip').damaged)reasons.push({kind:'both-small-offense-packages-damaged'});
   requireLow('skillfulShip');requireLow('swiftShip');
  }else for(const id of spec.side)requireLow(id);
  if(route==='kjerag'){
   const archetto=cards.find(r=>r.canonicalFullName==='空弦');
   if(!archetto||bannedCard(archetto))reasons.push({kind:'required-ice-starter-banned',name:'空弦'});
  }
 }
 return{accept:!reasons.length,route,tempoK,home:spec.home,reasons,sideChecks:Object.values(checks),source:'Public bans only; excludes whole/multiple missing low-tier side bodies, not enemy or shop luck'};
}

export function fixedTeamSetupPreference(pub,c,profiles){
 const players=profiles.map(p=>fixedSetupPreference(pub,c,p));
 return{accept:players.every(p=>p.accept),players,source:'Fixed-route unbanned experimental cohort; every nonrandom teammate checked; no future data'};
}
