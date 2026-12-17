import {fixedSetupPreference as previous} from './setup-fixed-v129as.mjs';
export function fixedSetupPreference(pub,c,p){
 const result=previous(pub,c,p);
 if(p.route!=='siracusa'||p.tempoK!==.6)return result;
 const ban=new Set(pub.bannedChess||[]),records=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&r.visible!==false&&!r.isDiy&&r.tier<=5);
 const usable=r=>!ban.has(r.baseId)&&!ban.has(r.chessId),names=new Set(records.filter(usable).map(r=>r.canonicalFullName));
 const required=['妮芙','铃兰','忍冬'],missing=required.filter(n=>!names.has(n));
 const investors=[...new Set(records.filter(r=>usable(r)&&r.bonds.includes('investShip')).map(r=>r.canonicalFullName))];
 const reasons=[...result.reasons];
 if(missing.length)reasons.push({kind:'siracusa-k06-five-engine-required-key-unavailable',names:missing});
 if(investors.length<3)reasons.push({kind:'siracusa-k06-five-engine-investors-unavailable',available:investors,requiredDistinct:3,maxTier:5});
 return {...result,accept:!reasons.length,reasons,fiveEngineFeasibility:{required,investors,feasible:!missing.length&&investors.length>=3},source:'v130as public setup legality; fixed K0.6 five-engine gate; no future shop lookahead'};
}
export function fixedTeamSetupPreference(pub,c,profiles){
 const players=profiles.map(p=>fixedSetupPreference(pub,c,p));
 return {accept:players.every(p=>p.accept),players,source:'v130as accepted-home and required five-engine public pool legality'};
}
