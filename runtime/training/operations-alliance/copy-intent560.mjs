// Shared across reward, purchase and liquidation. A seat cap is not a merge cap.
export const revision560=()=>Number(process.env.SP_REV560||0);
export function copyIntent(o,c,branch,units){
 const names=new Map();
 for(const p of units){
  const r=c.chess[p.id],n=r.canonicalFullName;
  if(!names.has(n))names.set(n,{regular:0,gold:0});
  names.get(n)[r.isGolden?'gold':'regular']++;
 }
 const amount=n=>names.get(n)??{gold:0,regular:0};
 const road=o.public.round<(o.public.bossRound??14),last=o.public.round>=(o.public.hiddenRound??15);
 const support=amount('铃兰'),flame=amount('焰尾'),honey=amount('忍冬');
 const kaz=branch==='emperor',sir=branch==='chiave';
 const combo=kaz&&names.has('铃兰')&&names.has('焰尾');
 const finishSupport=!support.gold&&support.regular>=2&&(combo||sir&&!road);
 const finishFlame=combo&&!flame.gold&&flame.regular>=2&&o.own.shop.level>=4;
 const finishHoney=sir&&honey.gold===1&&honey.regular>=2&&(!road||support.gold||support.regular>=2);
 // A late economic first copy may be worthless while the third still buys a promotion.
 const finishIncome=revision560()>=2&&o.own.shop.level===5&&amount('琳琅诗怀雅').regular===2&&!amount('琳琅诗怀雅').gold;
 function complete(n){return n==='琳琅诗怀雅'&&finishIncome||n==='铃兰'&&finishSupport||n==='焰尾'&&finishFlame||n==='忍冬'&&!!finishHoney}
 const turnIn=(n)=>last&&['野鬃','灰毫','忍冬','拉普兰德'].includes(n);
 return {amount,road,last,complete,turnIn,finishSupport,finishFlame,finishHoney};
}
