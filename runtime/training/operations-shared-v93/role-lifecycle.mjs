import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {counterFieldScore} from '../operations-alliance/counter-plan-v81x.mjs';

// A temporary deployment is not strategic adoption. Only route membership,
// a named current need, or a concrete counter need can promote a bank body.
export function refineRoleLifecycle(o,c,ctx,options,memory){
 const d=ctx.demand,all=assets(o).filter(p=>p.kind==='chess'),selected=new Set(ctx.best.selectedUids);
 const bank=new Set((memory.bankHoldings||[]).map(x=>x.uid));
 const release=new Set(),economic=[],audit=[];
 const field=all.filter(p=>selected.has(p.uid)),fc=counterFieldScore(o,c,field,options);
 for(const p of all){
  const r=c.chess[p.id],bonds=pieceBonds(p,c),home=bonds.includes(ctx.profile.homeId);
  const routeUse=home||ctx.profile.targetNames.includes(r.canonicalFullName)||ctx.profile.buyKeys.includes(r.canonicalFullName)||bonds.some(b=>ctx.profile.side.includes(b));
  if(bank.has(p.uid)&&!routeUse&&!p.items?.length){
   release.add(p.uid);economic.push(p.uid);audit.push({uid:p.uid,reason:'economic-body-may-fill-empty-field-without-adoption'});continue;
  }
  if(options.route!=='kazimierz'||r.canonicalFullName!=='伊内丝'||o.public.round<10||p.items?.length)continue;
  const otherRaid=all.filter(q=>q.uid!==p.uid&&pieceBonds(q,c).includes('raidShip'));
  if(new Set(otherRaid.map(q=>c.chess[q.id].canonicalFullName)).size<2)continue;
  const after=counterFieldScore(o,c,field.filter(q=>q.uid!==p.uid),options);
  if(fc.value-after.value>=1||after.unmet.some(n=>!fc.unmet.some(m=>m.id===n.id)))continue;
  release.add(p.uid);audit.push({uid:p.uid,reason:'late-raid-alternative-present-no-unique-counter-duty'});
 }
 d.economy.protectedStructureUids=(d.economy.protectedStructureUids||[]).filter(uid=>!release.has(uid));
 d.economy.disposableUids=[...new Set([...(d.economy.disposableUids||[]),...release])];
 d.economy.economicBodyUids=economic;d.explanation.roleLifecycle=audit;
}
