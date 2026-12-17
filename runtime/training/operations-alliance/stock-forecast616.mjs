// Stock-only projection. No battle queries, replay access or change to the final lineup.
// Keep formation obligations separate from discretionary seats.
import {assets,combatBondDisabled} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {inventoryNeeds,indomComplete} from './inventory-needs558.mjs';
import {yanPrimary} from './yan-primary.mjs';
import {estimate588} from '../shop510/opening544/cover588.mjs';
import {siracusaGateOrder} from './k1-core-roster.mjs';

const routes={
 emperor:['kazimierzShip',6,'indomShip','raidShip'],
 duyaoye:['yanShip',6,'arcaneShip','skillfulShip'],
 chiave:['siracusaShip',6],
 pith:['egirShip',5,'raidShip'],
 jessica:['egirShip',5,'skillfulShip']
};
export function previewMode(o,options){
 const mode=process.env.SP_PREVIEW616;
 return (mode==='rule'||mode==='student')&&options.inventoryBaseline&&routes[options.branch]&&
  process.env.STRONGHOLD_NEEDS558==='1'&&o.public.round>3?mode:null;
}
const distinct=(xs,key)=>new Set(xs.map(key)).size;
const name=x=>x.name;
const siracusaRank=new Map(siracusaGateOrder.map((n,i)=>[n,siracusaGateOrder.length-i]));
const order=(a,b)=>b.gold-a.gold||b.gear-a.gear||b.tier-a.tier||a.uid-b.uid;

// Ask the existing early combat student about adding exactly one candidate to
// the partial formation. Other reserve bodies must not manufacture coverage.
function combat(o,c,chosen,unit){
 const view={...o,own:{...o.own,board:chosen.map(u=>u.p),hand:[],temp:[],
  shop:{...o.own.shop,slots:[{kind:'chess',id:unit.p.id}]}}};
 return estimate588(view,c,0);
}
export function drafts616(o,c,options,mode){
 const {branch}=options,[home,high,...secondary]=routes[branch];
 const units=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null&&c.chess[p.id]);
 const needs=inventoryNeeds(o,c,branch,units),boss=!needs.road;
 const cards=units.map(p=>{
  const r=c.chess[p.id];
  return {uid:p.uid,p,name:r.canonicalFullName,gold:+!!r.isGolden,tier:r.tier,
   gear:p.items?.length??0,bs:pieceBonds(p,c),air:r.canHitFly&&r.dmgType!=='heal'};
 }).sort(order);
 const has=n=>cards.some(x=>x.name===n);
 const enabled=b=>!combatBondDisabled(o,b);
 const mani=enabled('maniShip');
 const pool=cards.filter(x=>!(branch==='emperor'&&has('砾')&&x.name==='琳琅诗怀雅'&&!indomComplete(o))&&
  !(branch==='duyaoye'&&x.name==='伺夜'));
 const limit=Math.min(o.own.deployCap||8,pool.length);
 const fly=o.own.nextEnemies?.some(e=>e.fly);
 const airOnly=fly&&o.own.nextEnemies.every(e=>e.fly);
 const user=mode==='student'&&!boss&&o.public.round<=8&&Array.isArray(o.own.nextEnemies);
 const names=new Map(cards.map(x=>[x.uid,x.name]));
 const wanted=needs.wanted.map(u=>names.get(u));
 const carry=branch==='emperor'?'玛恩纳':branch==='chiave'?(has('荒芜拉普兰德')?'荒芜拉普兰德':'缄默德克萨斯'):
  branch==='duyaoye'?yanPrimary(c.chess):'克莱门莎';
 const production=branch==='duyaoye'?['溯光星源','夕','余','小满','塞雷娅','塞雷娅']:
  branch==='jessica'?['白面鸮','空弦','断崖','歌蕾蒂娅']:
  branch==='pith'?['歌蕾蒂娅','瑕光','史尔特尔']:wanted;
 const mains=branch==='emperor'?['砾','瑕光','耀骑士临光',...(boss?[]:['远牙'])]:
  branch==='chiave'?['荒芜拉普兰德','忍冬','铃兰',...(needs.revealNow?['伊内丝']:[])]:
  branch==='duyaoye'?['溯光星源','夕',...(boss?['琳琅诗怀雅']:['余'])]:
  ['浊心斯卡蒂','克莱门莎',...(!boss?['歌蕾蒂娅']:[])];
 const sides=secondary.filter(b=>enabled(b)&&!(b==='skillfulShip'&&needs.aspirationalSkill));
 const reach=(list,b)=>{
  const n=distinct(list.filter(x=>x.bs.includes(b)),name);
  return n+Number(n>0&&c.bonds[b]?.isCore&&mani&&list.some(x=>x.bs.includes('maniShip')));
 };
 const count=enabled(home)?reach(pool,home):0;
 const build=(fight)=>{
  const field=[],roles=[],advice=[];
  const offer=(card,why)=>{
   if(!card||field.includes(card)||field.length>=limit)return;
   field.push(card); roles.push({uid:card.uid,why});
  };
  const include=(n,why)=>offer(pool.find(x=>x.name===n),why);
  if(boss||fight)include(carry,'terminal');
  for(const n of mains)include(n,'core');
  if(branch==='jessica'&&!boss)for(const n of ['白面鸮','空弦',...(!fight?['断崖']:[])])include(n,'production');
  if(branch==='pith'&&!boss)include(has('瑕光')?'瑕光':'史尔特尔','production');
  if(branch==='duyaoye'&&(has('溯光星源')||has('夕')||has('小满')))include('塞雷娅','copy');
  const highWanted=fight||branch==='chiave'&&(o.public.round>=9||has('荒芜拉普兰德'))||high===5;
  const target=highWanted&&count>=high?high:3;
  const goals=[[home,target],...sides.map(b=>[b,2])].filter(([b,t])=>enabled(b)&&reach(pool,b)>=t);
  const need=()=>goals.filter(([b,t])=>reach(field,b)<t);
  const useful=x=>mains.includes(x.name)||production.includes(x.name)||x.name===carry;
  // Prefer closing two requirements with one card. A second copy of the
  // same name may support production but cannot advance a name threshold.
  while(field.length<limit){
   const pending=need();if(!pending.length)break;
   const rows=pool.filter(x=>!field.includes(x)).map(x=>{
    const adds=pending.filter(([b])=>reach(field.concat(x),b)>reach(field,b));
    return {x,n:adds.length,home:+adds.some(([b])=>b===home)};
   }).filter(v=>v.n);
   if(!rows.length)break;
   const rank=x=>branch==='chiave'&&target===6?siracusaRank.get(x.name)??0:0;
   rows.sort((a,b)=>b.n-a.n||b.home-a.home||rank(b.x)-rank(a.x)||+useful(b.x)-+useful(a.x)||order(a.x,b.x));
   offer(rows[0].x,'threshold');
  }
  const anchor=field.map(x=>x.uid);
  // Count the actual equipment and the additional member on the board.
  // Keep an already reachable damage multiplier ahead of idle gold reserves.
  if(boss)for(const b of ['kjeragShip','victoriaShip']){
   if(!enabled(b)||reach(field,b)>=3||field.length>=limit)continue;
   const bridge=pool.find(x=>!field.includes(x)&&x.bs.includes(b)&&reach(field.concat(x),b)>=3);
   offer(bridge,'side');
  }
  if(!fight&&!boss){
   const seen=new Map();
   for(const n of production){
    const pos=seen.get(n)||0;seen.set(n,pos+1);
    offer(pool.filter(x=>x.name===n)[pos],'producer');
   }
  }
  if(boss&&branch==='duyaoye'&&(has('夕')||has('溯光星源')))
   for(const x of pool.filter(x=>x.name==='塞雷娅').slice(0,2))offer(x,'copy');
  const available=()=>pool.filter(x=>!field.includes(x)&&
    !(x.name==='荒芜拉普兰德'&&field.some(y=>y.name===x.name)));
  while(field.length<limit){
   const left=available();if(!left.length)break;
   const noAir=fly&&!field.some(x=>x.air);
   const shooting=left.filter(x=>x.air);
   const choices=(noAir||airOnly)&&shooting.length?shooting:left;
   const pref=x=>!field.some(y=>x.name===y.name)&&useful(x);
   choices.sort((a,b)=>+pref(b)-+pref(a)||order(a,b));
   let winner=choices[0];
   if(user&&choices.length>1){
    const scores=choices.map(x=>({x,v:combat(o,c,field,x)})).filter(z=>Number.isFinite(z.v)).sort((a,b)=>b.v-a.v);
    if(scores.length){
     advice.push({base:winner.uid,pick:scores[0].x.uid,margin:scores[0].v-(scores[1]?.v??scores[0].v)});
     winner=scores[0].x;
    }
   }
   offer(winner,'flex');
  }
  const obligations=Object.fromEntries(goals.filter(([b,t])=>reach(field,b)>=t));
  return {ids:field.map(x=>x.uid),anchor,roles,advice,goals:obligations,kind:fight?'combat':'production'};
 };
 return [build(false),build(true)];
}

// Recheck overlapping roles as one group before publishing a sale order.
// Each release consumes its replacement. A reserve pair cannot cover two names.
export function release616(o,c,options,ctx,sets){
 const {kept,blocked,core,side,spent,ranked}=sets;
 const {needs,finalRoles,miracle,name:pieceName}=ctx.inventoryPriority;
 const forecast=ctx.best.stock616;
 const branch=options.branch;
 if(!forecast||!needs||!routes[branch])return null;
 const [home,high,...sides]=routes[branch];
 const {road}=needs;
 const picks=new Set(forecast.winner.ids),preferred=new Set(forecast.winner.anchor);
 const bossPlan=new Set(finalRoles.roster||[]);
 const bases=ranked.filter(u=>u.uid>0&&u.zone!=='temp');
 const props=bases.map(u=>({uid:u.uid,name:pieceName(u),bs:pieceBonds(u,c),p:u,gold:+!!c.chess[u.id].isGolden,
   tier:c.chess[u.id].tier,gear:u.items?.length??0}));
 const fixed=x=>core.has(x.name)||needs.protect.has(x.uid)||x.gear||blocked.has(x.uid)||side?.has(x.uid)||
   miracle?.pin?.includes(x.uid)||miracle?.visionUids?.includes(x.uid)||x.bs.includes('investShip');
 const roles=new Map(),pin=(x,why)=>roles.set(x.uid,why);
 const gold=props.filter(x=>bossPlan.has(x.uid)&&x.gold);
 // Protect attainable gold on the final roles only, not five random golds.
 const keepFive=!road&&!combatBondDisabled(o,'suntShip')&&distinct(gold,name)>=5;
 const gateNames=new Map(),pins=new Set();
 const sorted=props.slice().sort((a,b)=>Number(!!fixed(b))-Number(!!fixed(a))||
  Number(spent.has(a.uid))-Number(spent.has(b.uid))||
  Number(preferred.has(b.uid))-Number(preferred.has(a.uid))||
  Number(bossPlan.has(b.uid))-Number(bossPlan.has(a.uid))||order(a,b));
 for(const b of [home,...sides]){
  if(combatBondDisabled(o,b)||b==='skillfulShip'&&needs.aspirationalSkill)continue;
  const xs=sorted.filter(x=>x.bs.includes(b)),n=distinct(xs,name);
  // Yan can use a six-person defensive lineup on the road, without locking
  // every low-tier gold just for a hypothetical boss lineup.
  // Six Yan is an optional combat proposal. Do not let a change of the
  // winning proposal halfway through funding revoke an existing sale.
  const goal=b!==home?2:branch==='duyaoye'?3:high;
  const names=new Set();
  for(const x of xs){
   if(names.size>=Math.min(goal,n))break;
   if(names.has(x.name))continue;
   names.add(x.name);pins.add(x.uid);pin(x,b);
  }
  gateNames.set(b,names.size);
 }
 if(keepFive){
  const names=new Set();
  for(const x of sorted.filter(x=>bossPlan.has(x.uid)&&x.gold)){
   if(names.size>=5)break;
   if(names.has(x.name))continue;
   names.add(x.name);pins.add(x.uid);pin(x,'five');
  }
 }
 // The executor may have a specifically authorised terminal cash-out.
 // Preserve it in the last two rounds, including late equipment recovery.
 const freed=[],soft=[],held=[];
 for(const x of props){
  if(pins.has(x.uid)){
   if(road&&!kept.has(x.uid)&&!fixed(x)&&!x.bs.includes('investShip')){
    kept.add(x.uid);spent.delete(x.uid);held.push(x.uid);
   }
   continue;
  }
  if(fixed(x))continue;
  if(road&&picks.has(x.uid)&&(forecast.winner.advice.some(v=>v.pick===x.uid)||
     forecast.winner.roles.some(v=>v.uid===x.uid&&v.why!=='flex')))soft.push(x.uid);
  if(!road||preferred.has(x.uid)||picks.has(x.uid)&&!x.gold)continue;
  const relevant=x.bs.filter(b=>b===home||sides.includes(b));
  if(!relevant.length||!relevant.every(b=>gateNames.has(b)))continue;
  if(x.name==='普罗旺斯'&&props.some(y=>y.name==='铃兰')&&!props.some(y=>y.name==='忍冬'&&y.gold))continue;
  if(x.bs.some(b=>b!=='suntShip'&&!relevant.includes(b)&&o.own.bonds.some(v=>(v.id??v.bondId)===b&&v.active)))continue;
  if(!x.gold&&props.some(y=>x.uid!==y.uid&&y.name===x.name))continue;
  if(kept.delete(x.uid))freed.push(x.uid);
  if(x.gold)spent.add(x.uid);
 }
 return {freed,held,soft,pins:[...pins],roles:[...roles]};
}
