// Public roster facts only. Production commitments never override worse survival.
export function production556(scene,data,deployment=null){
 if(['boss','hidden'].includes(scene.kind))return [0,0,0,0];
 const roster=scene.roster??[], disabled=new Set(scene.disabledBonds??[]);
 const rec=p=>data.chess[p.id]??{};
 const name=p=>rec(p).canonicalFullName??rec(p).name??p.name;
 const bonds=p=>{
  const items=(p.items??[]).map(i=>data.items[typeof i==='string'?i:i.id]);
  return [...(rec(p).bonds??[]),...(items.some(i=>i?.canGiveBond)?items.map(i=>i?.giveBondId).filter(Boolean):[])];
 };
 const harmony=!disabled.has('maniShip')&&roster.some(p=>bonds(p).includes('maniShip'));
 const count=id=>{
  if(disabled.has(id))return 0;
  if(id==='suntShip')return roster.filter(p=>rec(p).isGolden).length;
  const people=data.bonds[id]?.countMode==='BOARD_AND_DECK'?[...roster,...(scene.bench??[]).filter(p=>p.reserveArea!=='temp')]:roster;
  const n=new Set(people.filter(p=>bonds(p).includes(id)).map(name)).size;
  return n+Number(n>0&&harmony&&data.bonds[id]?.isCore);
 };
 const route=scene.midCoverDemand?.route;
 const has=n=>roster.some(p=>name(p)===n);
 const emperor=route==='kazimierz'&&(scene.layers?.indomShip??0)<200&&has('瑕光')&&has('砾')&&count('kazimierzShip')>=3&&count('indomShip')>=2&&count('raidShip')>=2;
 const aegir=route==='aegir'&&count('egirShip')>=5&&count('raidShip')>=2;
 const honey=roster.filter(p=>name(p)==='忍冬'&&rec(p).isGolden);
 const suzu=roster.filter(p=>name(p)==='铃兰');
 // Keep the opportunity to arrange two copiers; do not book unaligned effects as income.
 const shared=process.env.STRONGHOLD_NEEDS558==='1';
 const kaz=shared&&route==='kazimierz';
 const sir=route==='siracusa'&&count('siracusaShip')>=6;
 const yan=Number(process.env.SP_REV560)>=6&&route==='yan'&&count('yanShip')>=3&&deployment;
 if(yan){
  const byKey=new Map(deployment.operators.map((v,i)=>[v.key,name(roster[i])]));
  let active=0;
  for(const [i,p]of roster.entries())if(name(p)==='塞雷娅'){
   const at=deployment.operators[i], [r,c]=at.key.split(',').map(Number);
   const [dr,dc]=({UP:[1,0],DOWN:[-1,0],LEFT:[0,-1],RIGHT:[0,1]})[at.dir]??[0,0];
   const to=byKey.get(`${r+dr},${c+dc}`);
   if(to==='夕'||(Number(process.env.SP_REV560)>=9&&to==='小满'&&!has('夕')&&!has('溯光星源'))||to==='溯光星源'&&(count('skillfulShip')>=2||count('arcaneShip')>=2))active++;
  }
  return [active,0,0,0,0,0,0];
 }
 const donors=kaz?roster.filter(p=>name(p)==='焰尾'):honey;
 const pair=(sir||kaz)&&donors.length?Math.min(2,suzu.length):0;
 let aligned=0;
 if(pair&&deployment){
  const pos=p=>deployment.operators[roster.indexOf(p)];
  for(const p of suzu){const at=pos(p);if(!at)continue;const [r,c]=at.key.split(',').map(Number),[dr,dc]=({UP:[1,0],DOWN:[-1,0],LEFT:[0,-1],RIGHT:[0,1]})[at.dir]??[0,0];
   for(let d=1;d<=(rec(p).isGolden?2:1);d++)if(donors.some(h=>pos(h)?.key===`${r+dr*d},${c+dc*d}`))aligned+=12*(count('investShip')>=3?((scene.layers?.investShip??0)>=100?3:2):1);
  }
 }
 const future=!['boss','hidden'].includes(scene.kind); // Next prep can also be the BOSS preparation.
 const v=[Number(emperor||aegir),future?pair:0,future?aligned:0,Number(route==='siracusa'&&count('suntShip')>=5)];
 if(shared&&future){
  // Prefer real jobs, not a duplicate credential. The common-seed survival
  // comparator below still takes priority over all production tiebreaks.
  const extraRefresh=sir&&roster.some(p=>name(p)==='缄默德克萨斯'&&rec(p).isGolden);
  const bank=(sir||kaz&&(scene.layers?.indomShip??0)>=200)&&has('琳琅诗怀雅');
  const second=kaz&&(scene.layers?.indomShip??0)<200&&roster.filter(p=>name(p)==='砾').length>=2;
  return [v[0],Number(second),Number(aligned>0),aligned,Number(extraRefresh),Number(bank),v[3]];
 }
 return v;
}
export function compareProduction556(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
export function chooseProduction556(rows,chosen,route=null){
 if(!rows.length)return chosen;
 let win=chosen??rows.reduce((a,r,i)=>r.score>rows[a].score?i:a,0);
 const baseline=rows[win];
 for(let i=0;i<rows.length;i++){
  const row=rows[i];
  // Common seeds: no extra leak in any draw, including when the original run is already dead.
  if(!row.draws?.length||!baseline.draws||row.draws.some(([d],j)=>d>baseline.draws[j][0]+1e-8))continue;
  // Do not trade a clear public field win for one extra copy opportunity in Yan.
  if(Number(process.env.SP_REV560)>=6&&route==='yan'&&
    row.draws.every(([,v],j)=>baseline.draws[j][1]-v>10))continue;
  const cmp=compareProduction556(row.production556??[],rows[win].production556??[]);
  if(cmp>0||(cmp===0&&win!==chosen&&row.score>rows[win].score))win=i;
 }
 return win;
}
