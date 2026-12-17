import {fixedSetupPreference as previous} from './setup-fixed-v43.mjs';
export function fixedSetupPreference(pub,c,p){
 if(p.branch==='jessica'&&(p.route??'aegir')==='aegir'){
  const bans=new Set(pub.bannedChess??[]),reasons=[];
  const available=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&r.visible!==false&&
   !bans.has(r.baseId)&&!bans.has(r.chessId));
  const names=new Set(available.map(r=>r.canonicalFullName));
  for(const id of ['egirShip','skillfulShip'])if(pub.disabledBonds?.includes(id))reasons.push({kind:'disabled',id});
  if(!['空弦','断崖'].some(n=>names.has(n))||['空弦','断崖','白面鸮'].filter(n=>names.has(n)).length<2)
   reasons.push({kind:'skillful-producers-unavailable'});
  if(!names.has('歌蕾蒂娅')||!available.some(r=>r.tier<=3&&r.bonds?.includes('egirShip')))
   reasons.push({kind:'aegir-startup-unavailable'});
  return {accept:!reasons.length,route:'aegir',branch:'jessica',home:'egirShip',reasons,source:'public Jessica skillful opening'};
 }
 if(!['aegir','siracusa'].includes(p.route)||p.tempoK===0)return previous(pub,c,p);
 const home=p.route==='aegir'?'egirShip':'siracusaShip',ban=new Set(pub.bannedChess||[]),records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&r.visible!==false&&!r.isDiy),reasons=[];
 const missing=records.filter(r=>r.bonds.includes(home)&&(ban.has(r.baseId)||ban.has(r.chessId))).map(r=>r.canonicalFullName);
 if(missing.length)reasons.push({kind:'home-pool-damaged',names:missing});
 const side=p.route==='aegir'?['raidShip',...(p.tempoK<.5?['deputShip']:[])]:p.tempoK<.5?['deputShip']:[];
 for(const id of side){const pool=records.filter(r=>r.tier<=2&&r.bonds.includes(id)),removed=pool.filter(r=>ban.has(r.baseId)||ban.has(r.chessId));if(removed.length>=2||removed.length===pool.length)reasons.push({kind:'required-low-tier-side-pool-damaged',id,names:removed.map(r=>r.canonicalFullName)});}
 return{accept:!reasons.length,route:p.route,tempoK:p.tempoK,home,reasons,source:'v129as public bans only; native self-select Clementine required by actor'};
}
export function fixedTeamSetupPreference(pub,c,profiles){const players=profiles.map(p=>fixedSetupPreference(pub,c,p));return{accept:players.every(p=>p.accept),players,source:'v129as fixed home and taught side legality, no future shop lookahead'};}
