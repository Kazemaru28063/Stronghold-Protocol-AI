import {assets} from '../operations-cover/identity.mjs';
import {normalGroups,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';

// Preference discount, NOT a fabricated shop probability. The native shop
// samples remaining copies across all eligible tiers. Keep the two separate.
export function pairTierDiscount(tier,level,{allowLowTierPairLoop=false,tierOnePairSearch=false}={}){
 if(allowLowTierPairLoop||tier===1&&tierOnePairSearch)return 1;
 if(tier===1&&level>=5)return .1;
 return Math.pow(.65,Math.max(0,level-tier-2));
}

export function pairQuality(o,c,d,best){
 const rows=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=o.own.shop.level&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId));
 const stock=o.stockEstimate?.kind==='exact-public'?o.stockEstimate.remainingById:null;
 const total=stock?rows.reduce((s,r)=>s+Math.max(0,stock[r.baseId]||0),0):0;
 const rounds=Math.max(0,(o.public.bossRound||14)-o.public.round),slots=Math.max(1,o.own.shop.slots.filter(s=>s?.kind==='chess').length),draws=Math.min(8,rounds*2)*slots;
 const selected=new Set(best.selectedUids),all=assets(o).filter(p=>p.kind==='chess'),out=[];
 for(const [id,group]of normalGroups(o,c)){
  const r=c.chess[id],f=chessFinance(id,c),needed=Math.max(0,(c.config.economy.mergeCountOverrides?.[id]||c.config.economy.mergeCount||3)-group.length);
  // Reward-granted high-tier copies cannot appear in a lower shop. Their
  // future ownership value is retained, but this roll horizon has zero access.
  const p=r.tier>o.own.shop.level||o.public.bannedChess?.includes(id)||o.own.diyBanned?.includes(id)?0:stock?(total?(stock[id]||0)/total:0):null;
  // Native roll is copy-weighted across all eligible tiers, NOT uniform by
  // tier. This frozen-pool horizon is a ranking estimate, not a future promise.
  let chance=null;if(p!==null){let state=Array(needed+1).fill(0);state[0]=1;for(let i=0;i<draws;i++){const next=Array(needed+1).fill(0);for(let n=0;n<=needed;n++){next[n]+=state[n]*(1-p);next[Math.min(needed,n+1)]+=state[n]*p;}state=next;}chance=state[needed];}
  const onField=all.some(x=>c.chess[x.id]?.baseId===id&&selected.has(x.uid)),target=!!d.cardValues?.[id]?.retain;
  const economic=!!f&&(f.sale>=baseQuoteUpper({id,price:0},c)||f.freeOnGain+f.freeOnSell+f.nextOnSell>=baseQuoteUpper({id,price:0},c)-f.sale);
  // Cash/refresh identity does not make an unlikely late pair immortal.
  const role=d.cardValues?.[id]||{},useful=(role.useValue||0)>0||target;
  const supported=role.repeatAccess&&rounds>0||role.pairBasis&&rounds>=2;
  const tierDiscount=supported?(role.repeatAccess?1:.8):pairTierDiscount(r.tier,o.own.shop.level,d.economy),qualityScore=(chance??.35)*tierDiscount;
  // Role scores are ordinal proxies, not coins or extra draw probability.
  // Keep physical completion probability separate from investment usefulness.
  const protectionValue=Math.max(0,Math.min(1,Math.log1p(role.useValue||0)/Math.log(9)));
  const production=role.production===true;
  const investmentQuality=qualityScore*(1+.35*protectionValue+.2*Number(production));
  const shown=o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='chess'&&s.id===id).length;
  const visibleCompletion=needed>0&&shown>=needed&&(stock?.[id]??needed)>=needed;
  const avoidNewInvestment=!supported&&!d.economy?.allowLowTierPairLoop&&!d.economy?.tierOnePairSearch&&r.tier===1&&o.own.shop.level>=5;
  // Retire only the pair option. A useful body remains protected by strategy.
  // Do not discard a third copy that is already visible at a useful reward tier.
  const retirePair=!visibleCompletion&&(!role.finalMember||stock?.[id]===0)&&(avoidNewInvestment||stock?.[id]===0||rounds<=3&&qualityScore<.12||!d.economy?.tierOnePairSearch&&!supported&&o.own.shop.level>=4&&r.tier===1&&qualityScore<.25);
  const stale=!useful&&retirePair;
  out.push({id,held:group.length,needed,onField,target,economic,remaining:stock?.[id]??null,remainingRounds:rounds,illustrativeSearchDraws:draws,completionChance:chance,tierDiscount,qualityScore,protectionValue,production,investmentQuality,visibleCompletion,avoidNewInvestment,retirePair,stale,uids:group.map(p=>p.uid)});
 }
 return out;
}

