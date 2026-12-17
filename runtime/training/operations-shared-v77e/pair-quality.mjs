import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';

export function pairQuality(o,c,d,best){
 const rows=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId));
 const stock=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById:null;
 const total=stock?rows.reduce((s,r)=>s+Math.max(0,stock[r.baseId]||0),0):0;
 const rounds=Math.max(0,(o.public.bossRound||14)-o.public.round),slots=Math.max(1,o.own.shop.slots.filter(s=>s?.kind==='chess').length),draws=Math.min(8,rounds*2)*slots;
 const selected=new Set(best.selectedUids),all=assets(o).filter(p=>p.kind==='chess'),out=[];
 for(const [id,group]of normalGroups(o,c)){
  const r=c.chess[id],f=chessFinance(id,c),needed=Math.max(0,(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-group.length);
  const p=stock&&total?(stock[id]||0)/total:null;
  // Native roll is copy-weighted across all eligible tiers, NOT uniform by
  // tier. This frozen-pool horizon is a ranking estimate, not a future promise.
  let chance=null;if(p!==null){let state=Array(needed+1).fill(0);state[0]=1;for(let i=0;i<draws;i++){const next=Array(needed+1).fill(0);for(let n=0;n<=needed;n++){next[n]+=state[n]*(1-p);next[Math.min(needed,n+1)]+=state[n]*p;}state=next;}chance=state[needed];}
  const onField=all.some(x=>c.chess[x.id]?.baseId===id&&selected.has(x.uid)),target=d.search.targetIds.includes(id);
  const economic=!!f&&(f.sale>=baseQuoteUpper({id,price:0},c)||f.freeOnGain+f.freeOnSell+f.nextOnSell>=baseQuoteUpper({id,price:0},c)-f.sale);
  const useful=onField||target||economic;
  const stale=!useful&&(stock?.[id]===0||rounds<=3&&chance!==null&&chance<.35);
  out.push({id,held:group.length,needed,onField,target,economic,remaining:stock?.[id]??null,remainingRounds:rounds,illustrativeSearchDraws:draws,completionChance:chance,stale,uids:group.map(p=>p.uid)});
 }
 return out;
}
