import {normalGroups,baseQuoteUpper,chessFinance} from '../operations-cover/economy-rules.mjs';
// Only pairs already owned are priced here. Buying two useless new bodies is
// not assigned this probability. One public shop, then one native promotion.
export function pairSearch(o,c,{records,copies,level,slots,rewardHit,rewardValue,targetHit,targetPrice,targetLevel,home,keys,directedKind}){
 const pool=records.filter(r=>r.tier<=level&&(directedKind!=='home'||r.bonds.includes(home))),total=pool.reduce((s,r)=>s+copies(r),0),groups=normalGroups(o,c),rows=[];
 for(const [id,ps]of groups){
  const r=pool.find(r=>r.baseId===id);if(ps.length!==2||!r||copies(r)<=0)continue;
  const weight=copies(r),price=baseQuoteUpper({id,price:0},c),gold=Object.values(c.chess).find(x=>x.baseId===id&&x.isGolden);
  const lostSalvage=ps.reduce((s,p)=>s+(chessFinance(p.id,c)?.sale||0),0)-(chessFinance(gold?.chessId||id,c)?.sale||0);
  const cost=price*.25+Math.max(0,price+lostSalvage)*.75;
  rows.push({id,name:r.canonicalFullName,weight,price,cost,preferred:r.bonds.includes(home)||keys.includes(r.canonicalFullName)});
 }
 const mass=rows.reduce((s,r)=>s+r.weight,0),homeTotal=pool.filter(r=>r.bonds.includes(home)).reduce((s,r)=>s+copies(r),0),homeMass=rows.filter(x=>c.chess[x.id].bonds.includes(home)).reduce((s,r)=>s+r.weight,0);
 const chance=total?(directedKind==='one-home'&&homeTotal?1-(1-homeMass/homeTotal)*(1-mass/total)**Math.max(0,slots-1):1-(1-mass/total)**slots):0;
 const avg=k=>mass?rows.reduce((s,r)=>s+r.weight*r[k],0)/mass:0,fee=o.own.shop.freeRefreshes?0:o.own.shop.refreshPrice||1;
 const success=chance*rewardHit,spend=fee+chance*avg('price');
 const viaPair=success>0?spend/success:null;
 const direct=targetHit>0?(targetLevel>level?o.own.shop.upgradePrice:0)+(fee/targetHit)+targetPrice:null;
 const surplus=rewardHit>0?chance*Math.max(0,2*rewardValue-avg('cost')):0;
 return {directedKind,pairs:rows,chance,rewardHit,jointKeyChance:success,expectedSpend:spend,viaPairCoinsPerKey:viaPair,directCoinsPerKey:direct,
  surplus,preferPair:viaPair!==null&&direct!==null&&viaPair<direct,
  scope:'One public shop and one reward; finite owned pairs, not repeatable guaranteed income. Direct upgrade quote covers only the next tier.'};
}
