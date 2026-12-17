// Compare the jobs still available at the start of a boss battle. Shop effects
// already settled on acquisition / refresh / sale don't require a field seat.
const home={chiave:'siracusaShip',duyaoye:'yanShip',emperor:'kazimierzShip',
 jessica:'egirShip',pith:'egirShip'};
const spent=new Set(['SERVER_GAIN','SERVER_CHESS_SOLD','SERVER_REFRESH_SHOP']);
const links=new Set(['荒芜拉普兰德','铃兰','忍冬','缄默德克萨斯','玛恩纳','耀骑士临光',
 '赤刃明霄陈','夕','溯光星源','克莱门莎','浊心斯卡蒂']);
const specialists=new Set(['烛煌','仇白','余','琳琅诗怀雅','录武官','伺夜','远牙','锏','流星']);

export function bossJobs(branch,c,rows,enabled){
 const b=home[branch], food=b==='egirShip';
 const main=q=>q.bs.includes(b);
 const catalog=q=>c.chess[q.r.id];
 const deployed=new Set(),filler=new Set(),production=new Set();
 const items=q=>(q.r.items??[]).some(x=>{
  const item=c.items[x.id];
  return !item?.canGiveBond&&item?.name!=='商业包装方案';
 });
 for(const q of rows){
  const r=catalog(q),native=r.bonds?.includes(b);
  const effects=(r.garrisonIds??[]).map(id=>c.garrisons?.[id]);
  // A converted outsider, blocker, food, or an actual support link is not
  // interchangeable with a one-time economy effect, regardless of tier.
  if(!native)continue;
  const fin=effects.some(e=>e?.eventType==='SERVER_PREP_FIN'&&e.effectType?.includes('BOND'));
  if(fin&&enabled)production.add(q.n);
  if(links.has(q.n)||specialists.has(q.n)||production.has(q.n)||food&&['乌尔比安','水月'].includes(q.n)){
   deployed.add(q.n);
  }else if(!food&&effects.length&&effects.every(e=>spent.has(e?.eventType))&&
    !items(q)&&r.profession!=='TANK')filler.add(q.uid);
 }
 const producer=q=>deployed.has(q.n);
 const idle=q=>filler.has(q.uid);
 const count=t=>new Set(t.filter(producer).map(q=>q.n)).size;
 const gold=t=>new Set(t.filter(q=>q.g&&producer(q)).map(q=>q.n)).size;
 // Prefer a known deployable talent even across a small tier gap. The
 // three-tier prior only resolves non-core choices with a real battle effect.
 function improves(q,old){
  if(!idle(old)||!main(q)||q.n===old.n||q.r.zone==='temp')return false;
  if(producer(q))return q.tier>=old.tier;
  return q.tier>=old.tier+3&&catalog(q).garrisonIds?.some(id=>c.garrisons?.[id]?.eventType==='IN_BATTLE');
 }
 const finishers=t=>new Set(t.filter(q=>production.has(q.n)).map(q=>q.n)).size;
 return {producer,idle,count,gold,improves,finishers};
}

// Finish the default lineup before allocating a single formation simulation.
// Preserve membership, transfers, supports, distinct gold names and blockers.
export function preferBattleJobs(w,current){
 let team=current;
 const stock=[...w.before,...w.extra],jobs=w.jobs;
 const extra=stock.filter(q=>!team.includes(q)&&q.r.zone!=='temp')
  .sort((a,b)=>+jobs.producer(b)-+jobs.producer(a)||b.tier-a.tier||+b.g-+a.g||a.uid-b.uid);
 for(const q of extra){
  if(team.some(x=>x.n===q.n))continue;
  const replace=team.filter(x=>jobs.improves(q,x)).sort((a,b)=>a.tier-b.tier||+a.g-+b.g);
  for(const old of replace){
   const next=team.with(team.indexOf(old),q);
   if(!w.viable(next)||!w.retains(team,next)||w.natural(next)<w.natural(team))continue;
   team=next;
   break;
  }
 }
 return team;
}
