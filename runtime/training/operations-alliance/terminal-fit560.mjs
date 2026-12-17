import {bossJobs,preferBattleJobs} from './boss-jobs.mjs';
import {carrierRank} from './conversion-carrier567.mjs';
import {unavailableOnField} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {assets} from '../operations-cover/identity.mjs';
const goal={
 emperor:{kazimierzShip:6,indomShip:2,raidShip:2},
 chiave:{siracusaShip:6},
 duyaoye:{yanShip:3,arcaneShip:2,skillfulShip:2},
 jessica:{egirShip:5,skillfulShip:2},
 pith:{egirShip:5,raidShip:2},
};
const anchors={
 emperor:['玛恩纳','耀骑士临光','瑕光','砾'],duyaoye:['赤刃明霄陈','夕','溯光星源'],
 chiave:['荒芜拉普兰德','缄默德克萨斯','忍冬','铃兰'],jessica:['克莱门莎','浊心斯卡蒂'],pith:['克莱门莎','浊心斯卡蒂']
};
export const damageSides=['kjeragShip','victoriaShip'];
const targetRole={emperor:['raidShip','indomShip'],duyaoye:['arcaneShip'],chiave:['swiftShip'],pith:['egirShip'],jessica:['egirShip']};
export const squeezeBonds=branch=>targetRole[branch]??[];
// Enumerate local changes, including the two seats that a single conversion can
// release with Harmony. Never downgrade a required identity to reach a side bonus.
export function teamWindow(o,c,branch,base,units=assets(o).filter(q=>q.kind==='chess'&&q.ownerUid==null),sariaLimit=2){
 if(!goal[branch]||!base?.length||base.length<6)return;
 const disabled=b=>unavailableOnField(o,b), seen=new Set(base);
 const rows=units.filter(p=>c.chess[p.id]&&p.uid>0).map(p=>{
  const r=c.chess[p.id];
  return {uid:p.uid,n:r.canonicalFullName,g:!!r.isGolden,tier:r.tier,bs:pieceBonds(p,c),r:p};
 });
 const index=new Map(rows.map(p=>[p.uid,p])), before=base.map(u=>index.get(u));
 if(before.some(q=>!q))return;
 const extra=rows.filter(q=>!seen.has(q.uid));
 const fixed=v=>anchors[branch].includes(v.n);
 const blocked=before.map(v=>fixed(v)&&!before.some(w=>w!==v&&w.n===v.n&&(+w.g>+v.g||w.g===v.g&&w.uid<v.uid)));
 const harmony=t=>!disabled('maniShip')&&t.some(v=>v.bs.includes('maniShip'));
 const count=(t,b,uid=null,add=null)=>{
  if(disabled(b))return 0;
  const set=new Set();
  for(const q of t)if(q.bs.includes(b)||q.uid===uid&&b===add)set.add(q.n);
  return set.size+Number(set.size>0&&c.bonds[b]?.isCore&&harmony(t));
 };
 const gates=Object.entries(goal[branch]).map(([b,cap])=>[b,(c.bonds[b]?.thresholds??[]).filter(z=>z<=cap&&z<=count(before,b)).at(-1)||0]).filter(x=>x[1]);
 const distinct=t=>new Set(t.map(q=>q.n)).size;
 const saria=branch==='duyaoye'&&before.some(r=>['夕','溯光星源'].includes(r.n))?
  Math.min(sariaLimit,before.filter(r=>r.n==='塞雷娅').length):0;
 const healer=r=>['塞雷娅','录武官','夜莺','白面鸮','闪灵','纯烬艾雅法拉','流明','华法琳'].includes(r.n);
 const aegir=['pith','jessica'].includes(branch);
 const recovery=r=>healer(r)||aegir&&r.n==='浊心斯卡蒂';
 const keepHeal=Number(process.env.SP_REV560)>=20&&(branch==='duyaoye'||aegir)&&before.some(recovery);
 const viable=(t,uid=null,add=null)=>(!saria||t.filter(r=>r.n==='塞雷娅').length>=saria)&&
  (!keepHeal||t.some(recovery))&&gates.every(([b,k])=>count(t,b,uid,add)>=k);
 const fits=(t,b,uid)=>!b||count(t,b,uid,b)>=(damageSides.includes(b)?3:c.bonds[b]?.thresholds?.[0]??1);
 const natural=t=>Number(!disabled('suntShip')&&new Set(t.filter(v=>v.g).map(v=>v.n)).size>=5);
 const main=Object.keys(goal[branch])[0];
 const jobs=bossJobs(branch,c,rows,count(before,main)>=(c.bonds[main]?.thresholds?.[0]??1));
 const onBoss=o.public.round>=(o.public.bossRound??14);
 const secondary=branch==='chiave'?{swiftShip:2}:{};
 const retains=(a,t)=>(count(a,'soloShip')!==1||count(t,'soloShip')===1)&&
  [...damageSides,...Object.keys(secondary)].every(id=>{
  const need=secondary[id]??3;
  return count(a,id)<need||count(t,id)>=need;
 });
 const capped=distinct(before);
 function* nearby(skipTwo=false){
  yield before;
  for(let i=0;i<before.length;i++)for(let x=0;x<extra.length;x++){
   if(blocked[i]&&(before[i].n!==extra[x].n||+before[i].g>=+extra[x].g))continue;
   const one=before.with(i,extra[x]);if(distinct(one)>=capped)yield one;
   if(skipTwo||blocked[i])continue;
   for(let j=i+1;j<before.length;j++)if(!blocked[j])for(let y=x+1;y<extra.length;y++){
    const two=one.with(j,extra[y]);if(distinct(two)>=capped)yield two;
   }
  }
 }
 function proposal(b,receivers=[],depth=2){
  const side=damageSides.includes(b);
  const held=receivers.length>0;
  const ready=fits(before,b,null), gold=natural(before);
  // A third real identity can release Harmony without losing the damage gate.
  const releaseHarmony=ready&&side&&held&&harmony(before)&&before.some(r=>r.n==='缪尔赛思')&&
   new Set(before.filter(r=>r.bs.includes(b)).map(r=>r.n)).size===2;
  if(ready&&side&&held&&!releaseHarmony)return;
  let best=null;
  for(const team of nearby(depth<2)){
   if(releaseHarmony&&(harmony(team)||natural(team)<gold))continue;
   if(!held&&!viable(team))continue;
   for(const uid of held?receivers:[null]){
    const q=held&&team.find(p=>p.uid===uid);
    if(held&&(!q||q.bs.includes(b)))continue;
    const receiver=held?carrierRank(branch,q.n,q.g,b):0;
    if(receiver<0)continue;
    if(!fits(team,b,uid)||held&&!viable(team,uid,b))continue;
    // Spending a converter on a side identity must provide an actual opening,
    // a different attainable grade, or the planned carry's own benefit.
    const grade=natural(team),carry=held&&q.n===anchors[branch][0], gain=grade>gold;
    const important=held&&((branch==='emperor'&&carry&&b==='raidShip')||
      (branch==='duyaoye'&&carry&&b==='arcaneShip')||(b==='egirShip'&&receiver>0));
    const frees=held&&!viable(team)&&team.filter(z=>z.g||fixed(z)).length>before.filter(z=>z.g||fixed(z)).length;
    if(held&&!side&&!(gain&&!viable(team)||important||frees||!ready))continue;
    if(!held&&ready&&!gain)continue;
    if(!side&&team.some(p=>!seen.has(p.uid)&&p.uid!==uid&&!p.bs.some(b=>Object.hasOwn(goal[branch],b)||b==='maniShip')))continue;
    if(damageSides.some(id=>count(before,id)>=3&&count(team,id,uid,b)<3))continue;
    const diff=team.filter(p=>!seen.has(p.uid)).length;
    const tied=onBoss?[+retains(before,team),jobs.count(team),jobs.finishers(team),jobs.gold(team)]:[];
    const score=[+important,held&&(side||b==='egirShip')?receiver:0,grade,+carry,+!!q.g,-diff,...tied,team.filter(p=>p.g).length];
    if(!best||higher(score,best.score))best={b,uid,ids:team.map(v=>v.uid),score};
   }
  }
  return best;
 }
 return {before,extra,nearby,viable,count,natural,fits,proposal,jobs,retains};
}
function higher(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i];return false}
// Test an actual substitute under the same production, gold and transfer gates.
export function preferYanBanker(o,c,base){
 if(!(Number(process.env.SP_REV560)>=27)||o.public.round<(o.public.bossRound??14))return base;
 const court=teamWindow(o,c,'duyaoye',base);
 if(!court||court.before.some(q=>q.n==='琳琅诗怀雅'))return base;
 const gold=court.extra.find(q=>q.n==='琳琅诗怀雅'&&q.g&&q.r.zone!=='temp');
 if(!gold)return base;
 for(const [i,q] of court.before.entries()){
  if(!['惊蛰','星熊','角峰','诗怀雅'].includes(q.n))continue;
  // A conversion orb without a second item grants no alliance. It can
  // remain on a benched unit, but must not force it onto the field.
  const gear=q.r.items??[];
  if(gear.length&&!(gear.length===1&&c.items[gear[0].id]?.canGiveBond))continue;
  const next=court.before.with(i,gold);
  if(court.viable(next)&&court.natural(next)>=court.natural(court.before)&&
     damageSides.every(b=>court.count(court.before,b)<3||court.count(next,b)>=3))return next.map(z=>z.uid);
 }
 return base;
}
// Finish the free seats *after* the actual conversion and gate choices.
 // Use exactly the same roster for liquidation and for the boss comparison.
export function functionalBossSeats(o,c,branch,base){
 if(!goal[branch]||o.public.round<(o.public.bossRound??14))return base;
 const w=teamWindow(o,c,branch,base);if(!w)return base;
 let team=w.before;
 const bench=w.extra.filter(q=>q.r.zone!=='temp');
 const has=n=>team.some(x=>x.n===n);
 const legal=next=>w.viable(next)&&damageSides.every(b=>w.count(w.before,b)<3||w.count(next,b)>=3);
 const promote=(q,spares)=>{
  if(!q)return;
  for(const old of spares){
   const next=team.with(team.indexOf(old),q);
   if(legal(next)){team=next;return;}
  }
 };
 if(branch==='duyaoye'&&has('赤刃明霄陈')&&has('琳琅诗怀雅')){
  // A normal projection only promotes on the next round. Do not spend a
  // front-line seat on a fifth elite when the main carry cannot benefit.
  const weak=()=>team.filter(x=>['锡人','刺玫','惊蛰','星熊','角峰','诗怀雅','古米'].includes(x.n))
   .sort((a,b)=>+a.g-+b.g||a.tier-b.tier);
  for(const n of ['烛煌','录武官']){
   if(has(n))continue;
   const hero=bench.filter(x=>x.n===n).sort((a,b)=>+b.g-+a.g)[0];
   const gold=team.some(x=>x.n==='赤刃明霄陈'&&x.g);
   promote(hero,weak().filter(x=>!gold||!x.g||hero?.g||w.natural(team)===0));
  }
 }else if(branch==='jessica'||branch==='pith'){
  const native=x=>x.bs.includes('egirShip');
  const attack=x=>c.chess[x.r.id]?.stats?.atk??0;
  const core=x=>['克莱门莎','浊心斯卡蒂'].includes(x.n);
  const hasCarry=team.some(x=>x.n==='克莱门莎');
  const guard=x=>core(x)||x.bs.includes('maniShip')||
    (branch==='jessica'&&x.n==='白面鸮'&&!has('浊心斯卡蒂'));
  const spare=x=>!guard(x)&&!native(x)&&!x.bs.includes(branch==='pith'?'raidShip':'skillfulShip');
  const extra=bench.filter(native).sort((a,b)=>Number(core(b))-Number(core(a))||attack(b)-attack(a));
  for(const q of extra){
   const free=team.filter(spare).sort((a,b)=>attack(a)-attack(b));
   // When the terminal is missing a native with high base ATK can be
   // worth more than a weak fifth member. Keep the actual damage anchors.
   if(!hasCarry)free.push(...team.filter(x=>native(x)&&!guard(x)&&x.n!=='深巡'&&
     attack(q)>attack(x)).sort((a,b)=>attack(a)-attack(b)));
   promote(q,free.filter(x=>!hasCarry||!x.g||q.g||!w.natural(team)));
  }
 }
 team=preferBattleJobs(w,team);
 return team===w.before?base:team.map(q=>q.uid);
}
export function useWornTransfers(o,c,branch,base){
 if(branch==='duyaoye')base=preferYanBanker(o,c,base);
 if(!(Number(process.env.SP_REV560)>=2)||o.public.round<(o.public.bossRound??14))return base;
 const units=assets(o).filter(q=>q.kind==='chess'&&q.ownerUid==null);
 const relevant=[...damageSides,...squeezeBonds(branch)];
 if(!units.some(p=>p.items?.some(x=>c.items[x.id]?.canGiveBond)&&p.items.some(x=>relevant.includes(c.items[x.id]?.giveBondId))))return base;
 const court=teamWindow(o,c,branch,base,units);if(!court)return base;
 for(const b of damageSides)if(units.some(p=>pieceBonds(p,c).includes(b))){
  const win=court.proposal(b);if(win)return branch==='duyaoye'?preferYanBanker(o,c,win.ids):win.ids;
 }
 const ids=court.proposal(null)?.ids??base;
 return branch==='duyaoye'?preferYanBanker(o,c,ids):ids;
}

export function settledBossRoster(o,c,branch,base){
 return functionalBossSeats(o,c,branch,useWornTransfers(o,c,branch,base));
}
