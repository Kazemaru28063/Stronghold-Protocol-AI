import {fixedSetupPreference as previous} from './setup-fixed-v21.mjs';
export function fixedSetupPreference(pub,c,p){
 const r=previous(pub,c,p);
 if(p.route==='kazimierz'&&p.tempoK>0&&p.tempoK<.5&&p.kazMode!=='indom'){r.reasons=r.reasons.filter(x=>!(x.kind==='required-low-tier-side-pool-damaged'&&x.id==='indomShip'));r.accept=!r.reasons.length;}
 return r;
}
export function fixedTeamSetupPreference(pub,c,profiles){const players=profiles.map(p=>fixedSetupPreference(pub,c,p));return {accept:players.every(p=>p.accept),players,source:'Public setup filter; low-K raid needs raid support, indom support optional'};}
