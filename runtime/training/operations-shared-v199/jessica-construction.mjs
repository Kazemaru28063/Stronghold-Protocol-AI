import {assets} from '../operations-cover/identity.mjs';
import {memberCounts,pieceBonds} from '../operations-alliance/membership.mjs';

const producers=['空弦','断崖','白面鸮'];
const development=new Set([...producers,'歌蕾蒂娅','克莱门莎']);
const stock=(o,c)=>assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
const investing=o=>o.public.round<=9&&o.own.shop?.level<=3;
function earnsOnBench(o,c,ids){
 const counts=memberCounts(o,c,ids);
 return counts.yanShip?.active||counts.investShip?.active;
}

// Route demand is recomputed on each projected inventory as well as the real one.
// Operations still owns freezes, upgrades, the costs of withdrawals and merges.
export function applyJessicaConstruction(o,c,ctx){
 const {profile:p,demand:d}=ctx;
 const held=stock(o,c), name=u=>c.chess[u.id].canonicalFullName;
 const own=n=>held.filter(u=>name(u)===n);
 const offered=[...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots??[])];
 const requests=new Map(),keep=new Set();
 const skill=new Set(held.filter(u=>pieceBonds(u,c).includes('skillfulShip')).map(name));
 const home=new Set(held.filter(u=>pieceBonds(u,c).includes('egirShip')).map(name));
 const incomeRoster=investing(o)&&own('琳琅诗怀雅').length?jessicaRoster(o,c,[]):[];
 const benchIncome=incomeRoster.length&&earnsOnBench(o,c,incomeRoster);
 for(const u of held){
  const n=name(u);
  if(development.has(n)||n==='蒂比'&&skill.size<=2||home.has(n)&&home.size<=5&&own(n)[0].uid===u.uid)keep.add(u.uid);
  if(n==='琳琅诗怀雅'&&(benchIncome||incomeRoster.includes(u.uid)))keep.add(u.uid);
 }
 for(const s of offered){
  if(s?.kind!=='chess'||s.sold)continue;
  const r=c.chess[s.id],n=r.canonicalFullName,group=own(n);
  const gold=group.some(u=>c.chess[u.id].isGolden);
  const direct=p.targetNames.includes(n);
  let priority=0;
  if(n==='克莱门莎'&&!gold)priority=180;
  else if(n==='琳琅诗怀雅'&&!gold&&investing(o)){
   const unit={kind:'chess',id:s.id,uid:-1,items:[]};
   const q={...o,own:{...o.own,hand:[...o.own.hand,unit]}};
   const fundingSeats=jessicaRoster(q,c,[]);
   if(group.length===2||fundingSeats.includes(unit.uid)||earnsOnBench(q,c,fundingSeats))priority=group.length===2?121:111;
  }
  else if(development.has(n)&&!gold)priority=direct?150:group.length?98:140;
  else if(n==='蒂比'&&!group.length&&skill.size<2)priority=105;
  else if(n==='溯光星源'&&!group.length&&o.own.shop.level>=5)priority=100;
  else if(r.bonds.includes('egirShip')&&!home.has(n)&&home.size<5)priority=90;
  if(priority)requests.set(r.baseId,{id:r.baseId,acquire:group.length?'repeat':'use',purpose:n==='琳琅诗怀雅'?'opening-asset':development.has(n)?'key':'side-member',
   priority,urgency:priority>=140?'now':'normal',allowDeferredMerge:true});
 }
 d.cards=[...requests.values()];d.stageId='aegir:'+p.stage;
 d.search.tier=p.targetTier;d.search.targetIds=p.targets.map(r=>r.baseId);
 const fourTargets=p.stage==='jessica-skillful'?Object.values(c.chess)
   .filter(r=>!r.isGolden&&['歌蕾蒂娅','白面鸮'].includes(r.canonicalFullName)).map(r=>r.baseId):[];
 d.search.rewardTargetIds=[...new Set([...fourTargets,...[...requests.values()].sort((a,b)=>b.priority-a.priority).map(r=>r.id)])];
 d.search.growthIds=d.cards.filter(r=>r.purpose==='key').map(r=>r.id);
 d.economy.protectedStructureUids=[...new Set([...(d.economy.protectedStructureUids??[]),...keep])];
 for(const key of ['disposableUids','coreSaleUids','upgradeSaleUids','releaseToTeamUids','releasePairUids'])
  if(d.economy[key])d.economy[key]=d.economy[key].filter(uid=>!keep.has(uid));
}

// Distinct skillful members enable production. Spare copies provide extra production;
// a pure Aegir receiver and attack food remain useful even with modest native layers.
export function jessicaRoster(o,c,original){
 const held=stock(o,c), cap=Math.min(o.own.deployCap??8,held.length),chosen=[];
 const name=u=>c.chess[u.id].canonicalFullName, hasBond=(u,b)=>pieceBonds(u,c).includes(b);
 const sorted=held.slice().sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden)||
   (b.items?.length??0)-(a.items?.length??0)||a.uid-b.uid);
 const put=u=>{if(u&&chosen.length<cap&&!chosen.includes(u))chosen.push(u);};
 const byName=n=>sorted.find(u=>name(u)===n);
 const road=o.public.round<(o.public.bossRound??14);
 put(byName('克莱门莎'));put(byName('浊心斯卡蒂'));
 if(road)put(byName('歌蕾蒂娅'));
 const pair=['空弦','断崖'].sort((a,b)=>Number(!!c.chess[byName(b)?.id]?.isGolden)-Number(!!c.chess[byName(a)?.id]?.isGolden));
 const order=road||!byName('浊心斯卡蒂')?['白面鸮',...pair]:[...pair,'白面鸮'];
 for(const n of order)if(road||chosen.filter(u=>hasBond(u,'skillfulShip')).length<2)put(byName(n));
 const distinct=b=>new Set(chosen.filter(u=>hasBond(u,b)).map(name));
 const complete=(b,n)=>{for(const u of sorted)if(hasBond(u,b)&&distinct(b).size<n&&!distinct(b).has(name(u)))put(u);};
 complete('skillfulShip',2);
 if(process.env.STRONGHOLD_NEEDS558==='1'&&road){
  const available=new Set(sorted.filter(u=>hasBond(u,'egirShip')).map(name)).size;
  if(available>=3)complete('egirShip',available>=5?5:3);
 }
 if(investing(o)){
  for(const n of ['空弦','断崖'])for(const u of sorted)if(name(u)===n)put(u);
  if(!earnsOnBench(o,c,chosen.map(p=>p.uid)))for(const u of sorted)if(name(u)==='琳琅诗怀雅')put(u);
 }
 complete('egirShip',5);
 if(road)for(const n of ['空弦','断崖','溯光星源','白面鸮'])for(const u of sorted)if(name(u)===n)put(u);
 for(const uid of original)put(sorted.find(u=>u.uid===uid));
 for(const u of sorted)put(u);
 return chosen.map(u=>u.uid);
}
