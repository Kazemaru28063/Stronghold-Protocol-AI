// Evaluate only the setup shown to humans. No shop, wave, RNG or private pool.
export function coverSetupPreference(pub,c){
 const banned=new Set(pub.bannedChess||[]),off=new Set(pub.disabledBonds||[]);
 const low=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&r.tier<=2);
 const missing=id=>low.filter(r=>r.bonds.includes(id)&&(banned.has(r.baseId)||off.has(id))).map(r=>r.canonicalFullName);
 const guard=missing('steadShip'),helper=missing('deputShip'),precision=missing('preciShip'),arcane=missing('arcaneShip');
 const reasons=[];
 if(guard.length)reasons.push({kind:'low-tier-guard-banned',names:guard});
 if(helper.length)reasons.push({kind:'low-tier-helper-banned',names:helper});
 if(precision.length&&arcane.length)reasons.push({kind:'both-offensive-low-tier-pools-damaged',precision,arcane});
 return{accept:!reasons.length,reasons,policy:'user-authorized-cover-setup-reroll',input:'public-bans-only'};
}
