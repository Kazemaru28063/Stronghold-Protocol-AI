import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance} from '../operations-cover/economy-rules.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {remaining} from './opportunities.mjs';
import {pairQuality} from './pair-quality.mjs';

// One transfer is a two-item investment. A second is not automatically bought:
// identical garments merge even when worn, so it needs its own financing plan.
export function transferPlan(o,c,home,k=0){
 const all=assets(o),ps=all.filter(p=>p.kind==='chess'&&c.chess[p.id]);
 const items=[...all.filter(p=>p.kind==='item'),...ps.flatMap(p=>p.items||[])];
 const orbs=items.filter(p=>c.items[p.id]?.canGiveBond).length,garments=items.filter(p=>c.items[p.id]?.giveBondId===home).length;
 const candidates=ps.filter(p=>!pieceBonds(p,c).includes(home)&&(p.items||[]).length<=((p.items||[]).some(i=>c.items[i.id]?.canGiveBond||c.items[i.id]?.giveBondId===home)?1:0)&&['史尔特尔','隐德来希','锏','烛煌','缪尔赛思'].includes(c.chess[p.id].canonicalFullName));
 return{orbs,garments,receiverUids:candidates.map(p=>p.uid),
  wantGarment:garments===0&&(orbs>0||k>=.6&&o.own.shop.level>=4&&o.own.funds>=5&&candidates.length>0),
  purpose:'retain one useful terminal / flexible identity for a funded home transfer; no automatic second transfer'};
}

export function refineLiquidity(o,c,d,best,profile){
 const ps=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),selected=new Set(best.selectedUids),rounds=Math.max(0,(o.public.bossRound||14)-o.public.round);
 const eligible=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId));
 const total=eligible.reduce((s,r)=>s+(remaining(o,r.baseId)||0),0),release=[],audit=[];
 for(const [id,group]of normalGroups(o,c)){
  if(group.length<2)continue;const left=remaining(o,id),slots=o.own.shop.slots.filter(s=>s?.kind==='chess').length;
  const hit=left===null||!total?null:1-(1-left/total)**Math.max(1,slots),opportunity=hit===null?null:1-(1-hit)**Math.min(8,rounds*2);
  const useful=group.some(p=>selected.has(p.uid)||d.search.targetIds.includes(id)||profile.transfer?.receiverUids.includes(p.uid));
  const obsolete=!useful&&(left===0||c.chess[id].tier<=o.own.shop.level-3&&rounds<=3&&opportunity!==null&&opportunity<.5);
  if(obsolete)release.push(...group.map(p=>p.uid));
  audit.push({id,remaining:left,opportunityBeforeBoss:opportunity,rounds,useful,obsolete});
 }
 const quality=pairQuality(o,c,d,best),stale=new Set(quality.filter(x=>x.stale&&!x.uids.some(uid=>profile.transfer?.receiverUids.includes(uid))).map(x=>x.id));
 for(const q of quality)if(stale.has(q.id))release.push(...q.uids);
 d.search.bridgeIds=d.search.bridgeIds.filter(id=>!stale.has(id));
 d.cards=d.cards.filter(req=>!(stale.has(req.id)&&req.acquire==='pair'));
 d.economy.releasePairUids=[...new Set(release)];d.economy.pairEvidence=audit;d.economy.pairQuality=quality;
 const transfer=new Set(profile.transfer?.receiverUids||[]);
 if(profile.transfer?.orbs||profile.transfer?.garments){
  d.economy.disposableUids=d.economy.disposableUids.filter(uid=>!transfer.has(uid));
  d.economy.releaseToTeamUids=d.economy.releaseToTeamUids.filter(uid=>!transfer.has(uid));
  for(const field of ['coreSaleUids','upgradeSaleUids'])d.economy[field]=(d.economy[field]||[]).filter(uid=>!transfer.has(uid));
  d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids||[]),...transfer])];
 }
 d.economy.deferredEconomyUids=ps.filter(p=>{const f=chessFinance(p.id,c);return f&&(f.freeOnGain||f.freeOnSell)&&!d.cards.some(r=>r.id===c.chess[p.id].baseId&&r.urgency==='now');}).map(p=>p.uid);
 return d;
}
