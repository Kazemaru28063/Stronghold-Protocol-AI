import {fixedSetupPreference as previous} from './setup-fixed-v43.mjs';
export function fixedSetupPreference(pub,c,p){
 if(!['aegir','siracusa'].includes(p.route)||p.tempoK===0)return previous(pub,c,p);
 const home=p.route==='aegir'?'egirShip':'siracusaShip',ban=new Set(pub.bannedChess||[]),records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&r.visible!==false&&!r.isDiy),reasons=[];
 const missing=records.filter(r=>r.bonds.includes(home)&&(ban.has(r.baseId)||ban.has(r.chessId))).map(r=>r.canonicalFullName);
 if(missing.length)reasons.push({kind:'home-pool-damaged',names:missing});
 const side=p.route==='aegir'?['raidShip',...(p.tempoK<.5?['deputShip']:[])]:p.tempoK<.5?['deputShip']:[];
 for(const id of side){const pool=records.filter(r=>r.tier<=2&&r.bonds.includes(id)),removed=pool.filter(r=>ban.has(r.baseId)||ban.has(r.chessId));if(removed.length>=2||removed.length===pool.length)reasons.push({kind:'required-low-tier-side-pool-damaged',id,names:removed.map(r=>r.canonicalFullName)});}
 return{accept:!reasons.length,route:p.route,tempoK:p.tempoK,home,reasons,source:'v128as public bans only; native self-select Clementine required by actor'};
}
export function fixedTeamSetupPreference(pub,c,profiles){const players=profiles.map(p=>fixedSetupPreference(pub,c,p));return{accept:players.every(p=>p.accept),players,source:'v128as fixed home and taught side legality, no future shop lookahead'};}
