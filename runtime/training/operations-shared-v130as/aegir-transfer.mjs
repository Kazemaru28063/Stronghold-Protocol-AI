import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

// A transfer is conditional on its two real components. This is not permission
// to shop for every generic damage card while the home engine is incomplete.
export function aegirTransferPlan(o,c){
 const all=assets(o),ps=all.filter(p=>p.kind==='chess'),items=[...all.filter(p=>p.kind==='item'),...ps.flatMap(p=>p.items||[])];
 const orbs=items.filter(p=>c.items[p.id]?.canGiveBond).length,garments=items.filter(p=>c.items[p.id]?.giveBondId==='egirShip').length;
 const lateranoTeammate=o.public.players.some(p=>p.playerId!==o.own.playerId&&p.alive!==false&&(p.bonds||[]).some(b=>(b.bondId||b.id)==='lateranoShip'&&b.active));
 const preferredNames=lateranoTeammate?['能天使']:['新约能天使','能天使'];
 const transferred=ps.filter(p=>preferredNames.includes(c.chess[p.id]?.canonicalFullName)&&pieceBonds(p,c).includes('egirShip'));
 const candidates=ps.filter(p=>preferredNames.includes(c.chess[p.id]?.canonicalFullName)&&!pieceBonds(p,c).includes('egirShip')&&(p.items||[]).every(i=>c.items[i.id]?.canGiveBond||c.items[i.id]?.giveBondId==='egirShip'));
 return {orbs,garments,receiverUids:candidates.map(p=>p.uid),preferredNames,lateranoTeammate,completed:transferred.length>0,
  canAcquire:!transferred.length&&(orbs>0||garments>0),wantGarment:!transferred.length&&garments===0&&orbs>0,
  purpose:'real transfer stock enables one high-frequency outsider; no second transfer speculation'};
}
