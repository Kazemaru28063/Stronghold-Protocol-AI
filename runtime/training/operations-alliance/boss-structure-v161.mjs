import {assets} from '../operations-cover/identity.mjs';
import {memberCounts} from './membership.mjs';
// Strategy-owned consent, before the existing sequential economic plan. Never
// promise a future purchase to pay for a structure that already exists now.
export function bossStructureReserve161(o,c,options,selected=[]){
 if(o.public.round<(o.public.bossRound||14)||options.route!=='siracusa')return [];
 let keep=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const count=xs=>memberCounts(o,c,xs.map(p=>p.uid)).siracusaShip;
 const available=count(keep);if(available?.disabled||available?.count<3)return [];
 const floor=available.count>=6?6:3,on=new Set(selected);
 // Prefer fielded and stronger copies. All removals use the CUMULATIVE set,
 // so two independently replaceable identities cannot both be released.
 const order=keep.slice().sort((a,b)=>Number(on.has(a.uid))-Number(on.has(b.uid))||Number(c.chess[a.id].isGolden)-Number(c.chess[b.id].isGolden)||c.chess[a.id].tier-c.chess[b.id].tier);
 for(const p of order){const rest=keep.filter(q=>q.uid!==p.uid);if(count(rest).count>=floor)keep=rest;}
 return keep.map(p=>p.uid);
}
export function protectBossStructure161(o,c,ctx,options){
 const keep=bossStructureReserve161(o,c,options,ctx.best.selectedUids);if(!keep.length)return;
 const d=ctx.demand,locked=new Set(keep);
 d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]),...keep])];
 for(const key of ['disposableUids','coreSaleUids','upgradeSaleUids','economicBodyUids','releaseToTeamUids','releasePairUids'])if(d.economy[key])d.economy[key]=d.economy[key].filter(uid=>!locked.has(uid));
 d.explanation.bossStructure161={home:'siracusaShip',protectedUids:keep,reason:'retain currently owned final-combat covenant through the complete sale sequence'};
}
