// Harmony adds one identity to the activation count, but each Harmony operator
// receives the active large-alliance effect. Do not collapse effect recipients.
export function aegirMembers(p){return p.active.includes('egirShip')?p.bonds.flatMap((b,i)=>b.includes('egirShip')||p.active.includes('maniShip')&&b.includes('maniShip')?[i]:[]):[];}
export function aegirIdentityCount(p,sources){return new Set(p.bonds.flatMap((b,i)=>b.includes('egirShip')?[sources[i].name]:[])).size+(p.active.includes('maniShip')?1:0);}
