import {unavailableOnField} from './identity.mjs';
import {roleGold558} from './inventory-needs558.mjs';
import {assets} from '../operations-cover/identity.mjs';
import {memberCounts,pieceBonds} from './membership.mjs';
import {k1Roster,k1RosterCommitments} from './k1-core-roster.mjs';
import {ordinaryKazBossLineup,preferKazFieldProducers} from './kaz-boss-lineup.mjs';
import {jessicaRoster} from '../operations-shared-v199/jessica-construction.mjs';

const routeBonds={
 emperor:['kazimierzShip','indomShip','raidShip'],duyaoye:['yanShip','arcaneShip','skillfulShip'],
 pepe:['sargonShip','preciShip','swiftShip'],chiave:['siracusaShip','swiftShip'],
 pith:['egirShip','raidShip'],jessica:['egirShip','skillfulShip']
};

function choose(rows,n,visit,start=0,chosen=[]){
 if(!n)return visit(chosen);
 for(let i=start;i<=rows.length-n;i++){
  chosen.push(rows[i]);
  if(choose(rows,n-1,visit,i+1,chosen))return true;
  chosen.pop();
 }
 return false;
}

export function finalGoldSeats(o,c,ids,branch){
 if(!ids.length||!routeBonds[branch])return ids;
 const field=new Set(ids),held=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const rows=held.map(p=>({uid:p.uid,name:c.chess[p.id].canonicalFullName,gold:!!c.chess[p.id].isGolden,
  tier:c.chess[p.id].tier,bonds:pieceBonds(p,c),items:p.items?.length??0}));
 const byUid=new Map(rows.map(r=>[r.uid,r])),before=ids.map(id=>byUid.get(id));
 if(before.some(r=>!r))return ids;
 const counts=memberCounts(o,c,ids);
 const gates=routeBonds[branch].flatMap(b=>{
  const actual=counts[b],threshold=c.bonds[b]?.thresholds?.[actual?.tier-1];
  if(branch==='chiave'&&b==='swiftShip'&&(process.env.STRONGHOLD_OPS553==='1'||(actual?.layers??0)<100))return [];
  return threshold&&!actual.disabled?[[b,threshold]]:[];
 });
 const lockedUids=new Set(k1RosterCommitments(o,c,ids,branch));
 const locks=new Map();
 for(const r of before){
  if(!lockedUids.has(r.uid)&&!['玛恩纳','克莱门莎','烛煌','异客','荒芜拉普兰德','缄默德克萨斯'].includes(r.name))continue;
  const prior=locks.get(r.name);
  if(!prior||Number(r.gold)>Number(prior.gold)||r.gold===prior.gold&&r.items>prior.items)locks.set(r.name,r);
 }
 // Name locks alone collapse productive duplicate bodies. Preserve both
 // copy slots, while gold and membership thresholds still count distinct names.
 const twoCopies=branch==='duyaoye'&&before.filter(r=>lockedUids.has(r.uid)&&r.name==='塞雷娅').length===2;
 const preserves=team=>{
  if(twoCopies&&team.filter(r=>r.name==='塞雷娅').length<2)return false;
  for(const old of locks.values()){
   if(!team.some(r=>r.name===old.name&&Number(r.gold)>=Number(old.gold)&&
    (r.uid===old.uid||r.items>=old.items||r.gold&&!old.gold)))return false;
  }
  const harmony=!counts.maniShip?.disabled&&team.some(r=>r.bonds.includes('maniShip'));
  return gates.every(([b,n])=>{
   const k=new Set(team.filter(r=>r.bonds.includes(b)).map(r=>r.name)).size;
   return k+Number(k>0&&harmony&&c.bonds[b].isCore)>=n;
  });
 };
 const ranked=rows.slice().sort((a,b)=>Number(b.gold)-Number(a.gold)||Number(field.has(b.uid))-Number(field.has(a.uid))||
  b.items-a.items||b.tier-a.tier||a.uid-b.uid);
 let lineup=before.slice();
 for(let i=0;i<lineup.length;i++){
  const here=lineup[i];
  const same=ranked.find(r=>r.name===here.name&&r.gold&&!here.gold&&!lineup.includes(r));
  if(same){const next=lineup.with(i,same);if(preserves(next))lineup=next;}
  const copies=lineup.filter(r=>r.name===lineup[i].name);
  if(copies.length>1){
   const keeper=ranked.find(r=>copies.includes(r));
   const drop=lineup.findIndex(r=>r.name===keeper.name&&r!==keeper);
   const spare=ranked.find(r=>!lineup.some(x=>x.name===r.name)&&
    (!roleGold558()||r.bonds.some(b=>routeBonds[branch].includes(b)))&&preserves(lineup.with(drop,r)));
   if(spare)lineup[drop]=spare;
  }
 }
 const need=5-lineup.filter(r=>r.gold).length;
 if(!roleGold558()&&need>0&&!counts.suntShip?.disabled){
  const incoming=ranked.filter(r=>r.gold&&!lineup.includes(r));
  const outgoing=lineup.map((r,i)=>({r,i})).reverse().filter(x=>!x.r.gold);
  if(incoming.length>=need&&outgoing.length>=need)
   choose(outgoing,need,out=>choose(incoming,need,into=>{
    const next=lineup.slice();out.forEach(({i},j)=>{next[i]=into[j];});
    if(new Set(next.map(r=>r.name)).size<new Set(lineup.map(r=>r.name)).size||!preserves(next))return false;
    // A five-gold plan must fit the actual final team. Do not add duplicate gold to reach five.
    if(new Set(next.filter(r=>r.gold).map(r=>r.name)).size<5)return false;
    lineup=next;return true;
   }));
 }
 return lineup.every((r,i)=>r.uid===ids[i])?ids:lineup.map(r=>r.uid);
}

export function inventoryBossRoster(o,c,original,options){
 const {route,branch}=options;
 let ids=original;
 if(branch==='jessica')ids=jessicaRoster(o,c,ids);
 else if(branch==='emperor')ids=preferKazFieldProducers(o,c,ordinaryKazBossLineup(o,c,ids));
 else ids=k1Roster(o,c,ids,route);
 return finalGoldSeats(o,c,ids,branch);
}

// Only names that have a job in the projected boss team can justify a paid
// pair. The public inventory is re-evaluated after each transaction, so a
// stronger replacement can take over a membership slot.
export function projectedGoldPlan(o,c,branch,options,goals,terminals){
 const empty=()=>({names:new Set(),members:new Set(),promote:new Set(),gold:0});
 const justRoster=unavailableOnField(o,'suntShip')||o.own.shop.level<4;
 if(!roleGold558()||justRoster&&!(Number(process.env.SP_REV560)>=2&&o.public.round>=(o.public.bossRound??14)))return empty();
 const all=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const byId=new Map(all.map(p=>[p.uid,p]));
 const name=p=>c.chess[p.id].canonicalFullName, gold=p=>!!c.chess[p.id].isGolden;
 const route=options.route??({emperor:'kazimierz',duyaoye:'yan',chiave:'siracusa',pith:'aegir',jessica:'aegir'})[branch];
 const boss={...o,public:{...o.public,round:o.public.bossRound??14}};
 const selected=new Set(options.projectedUids??[]);
 const ids=all.slice().sort((a,b)=>Number(terminals.includes(name(b)))-Number(terminals.includes(name(a)))||
   Number(selected.has(b.uid))-Number(selected.has(a.uid))||
   Number(b.zone==='board')-Number(a.zone==='board')||a.uid-b.uid).slice(0,o.own.deployCap??8).map(p=>p.uid);
 if(!ids.length)return empty();
 const roster=inventoryBossRoster(boss,c,ids,{...options,branch,route});
 if(justRoster)return {...empty(),roster};
 const fixed=new Set(k1RosterCommitments(boss,c,roster,branch));
 const forced=p=>fixed.has(p.uid)||terminals.includes(name(p))||
  (branch==='emperor'&&['耀骑士临光','砾','瑕光'].includes(name(p)));
 const people=roster.map(id=>byId.get(id)).filter(Boolean);
 const floor=memberCounts(boss,c,roster);
 const goalsNow=goals.flatMap(([b,desired])=>{
  if(!floor[b]||floor[b].disabled)return [];
  const n=(c.bonds[b].thresholds??[]).filter(n=>n<=floor[b].count&&n<=desired).at(-1);
  return n?[[b,n]]:[];
 });
 // Remove redundant choices one by one. Two interchangeable members must
 // not both be declared redundant. Preserve equipment and active harmony.
 let keep=people.slice();
 const importance=p=>Number(forced(p))*100+10*(p.items?.length??0)+c.chess[p.id].tier+Number(gold(p));
 for(const p of people.slice().sort((a,b)=>importance(a)-importance(b))){
  if(forced(p))continue;
  const trial=keep.filter(u=>u!==p), counts=memberCounts(boss,c,trial.map(u=>u.uid));
  if(goalsNow.every(([b,n])=>counts[b].count>=n))keep=trial;
 }
 const names=new Set(keep.map(name)),members=new Set(keep.filter(u=>!forced(u)).map(name));
 const goldNames=new Set(keep.filter(gold).map(name));
 const promote=new Set([...members].filter(n=>!goldNames.has(n)&&goldNames.size<5));
 return {names,members,promote,gold:goldNames.size,roster};
}
