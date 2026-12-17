// Authority is restricted to the standalone inventory contract. A field
// prediction is diagnostic and is never evidence that another copy is needed.
import {pieceBonds} from './membership.mjs';
import {combatBondDisabled} from './identity.mjs';
const arms=new Set(['groups','rule','advice','finance']);
export const stock617=()=>arms.has(process.env.SP_STOCK617);
export const cash617=()=>stock617()&&process.env.SP_STOCK617!=='groups';
const distinct=xs=>new Set(xs.map(x=>x.name)).size;
const bankNames=new Set(['格雷伊','普罗旺斯','德克萨斯','至简','松果','诗怀雅','焰尾','琳琅诗怀雅','锡人']);
const economic=b=>['miraShip','investShip','visiShip'].includes(b);

// Compute the name floor over REAL, settled holdings. A purchase that might
// happen later, a held reward or an over-capacity unit cannot serve as cover.
export function stockPlan617(o,c,branch,ip,core){
 if(!stock617()||!ip.needs||o.public.round<4||branch==='pepe')return null;
 const boss=o.public.bossRound??14,road=o.public.round<boss;
 const cards=ip.units.filter(p=>p.uid>0&&p.zone!=='temp').map(p=>{
  const r=c.chess[p.id],n=ip.name(p);
  return {p,uid:p.uid,id:r.baseId,name:n,bs:pieceBonds(p,c),gold:!!r.isGolden,tier:r.tier,
    core:core.has(n)||ip.needs.protect.has(p.uid),gear:!!p.items?.length};
 });
 const normal=new Map();
 for(const x of cards)if(!x.gold)normal.set(x.id,(normal.get(x.id)||0)+1);
 const enabled=b=>!combatBondDisabled(o,b);
 const active=ip.goals.filter(([b])=>enabled(b)&&!(b==='skillfulShip'&&ip.needs.aspirationalSkill));
 const home=ip.goals[0][0];
 const harmony=enabled('maniShip');
 const count=(xs,b)=>{
  const n=distinct(xs.filter(x=>x.bs.includes(b)));
  return n+Number(n>0&&harmony&&c.bonds[b]?.isCore&&xs.some(x=>x.bs.includes('maniShip')));
 };
 const floor=active.map(([b,k])=>[b,Math.min(k,count(cards,b))]).filter(x=>x[1]>0);
 const covers=xs=>floor.every(([b,k])=>count(xs,b)>=k);
 const has=x=>floor.some(([b])=>x.bs.includes(b)||harmony&&c.bonds[b]?.isCore&&x.bs.includes('maniShip'));
 const roster=new Set(ip.finalRoles.roster??[]);
 const near=o.public.round>=boss-2;
 const gold=cards.filter(x=>roster.has(x.uid)&&x.gold&&ip.finalRoles.names.has(x.name));
 const wantFive=enabled('suntShip')&&near&&distinct(gold)<5;
 const locked=new Set(gold.map(x=>x.uid));
 for(const x of cards){
  x.pair=!x.gold&&normal.get(x.id)>=2;
  x.kind=x.core?'core':has(x)?'member':'flex';
  x.finance=bankNames.has(x.name)||x.bs.some(economic);
 }
 const demand=active.find(([b])=>b===home)?.[1]??0;
 const natives=cards.filter(x=>x.bs.includes(home));
 // A native name filling a real quota can still be a useful paid pair,
 // even before the final-five forecast. No similar right for a projected guest.
 const nativePair=distinct(natives)<=demand?new Set(natives.filter(x=>!x.gold&&
   !natives.some(q=>q.gold&&q.id===x.id)).map(x=>x.id)):new Set();
 // A projected filler can only earn a promotion when the intended final
 // formation actually lacks five golds AND its name carries a real obligation.
 const promotable=new Set();
 if(wantFive)for(const n of ip.finalRoles.promote){
  const x=cards.find(x=>x.name===n&&roster.has(x.uid));
  if(!x||x.kind==='flex'||x.kind==='member'&&covers(cards.filter(y=>y.name!==n)))continue;
  promotable.add(n);
 }
 return {cards,home,floor,covers,normal,road,near,locked,promotable,roster,nativePair};
}

// Start with the union of the real commitments. Remove substitutes one at a
// time, recomputing every floor jointly (dual identities and harmony overlap).
// Only the acquired bodies count. Keep the individual pair as an option, not a lock.
export function allocate617(o,c,ctx,sets){
 const ip=ctx.inventoryPriority,plan=ip.stock;
 const {kept,blocked,side,spent,redeem,slotFallback}=sets;
 const {cards,floor,road,near,locked,promotable,covers,home}=plan;
 const {miracle,needs}=ip;
 const special=new Set([...(miracle?.pin??[]),...(miracle?.visionUids??[]),...(ip.side?.protect??[]),...(side??[])]);
 const fixed=x=>blocked.has(x.uid)||needs.protect.has(x.uid)||special.has(x.uid)||
   kept.has(x.uid)&&(x.core||x.gear||x.bs.includes('investShip')||near&&locked.has(x.uid)||
   x.name==='普罗旺斯'&&ip.groups.has('铃兰')&&!ip.gold.has('忍冬'));
 const pins=new Set(),held=[],freed=[],soft=[];
 // The value of cashing an obsolete gold assumes a real ordinary copy.
 // Do not also spend that copy during the very same funding proposal.
 const releasedGold=new Set(cards.filter(x=>x.gold&&(spent.has(x.uid)||redeem.has(x.uid))).map(x=>x.id));
 for(const x of cards)if(!x.gold&&releasedGold.has(x.id)&&kept.has(x.uid))special.add(x.uid);
 const paired=x=>x.pair||promotable.has(x.name);
 const strong=x=>x.bs.filter(b=>floor.some(([k])=>k===b)).length;
 const done=x=>spent.has(x.uid)||redeem.has(x.uid);
 const flexGold=x=>x.gold&&!near&&x.tier<=3;
 const eligible=cards.filter(x=>x.kind==='member'&&!fixed(x));
 const rank=(x,y)=>Number(done(y))-Number(done(x))||Number(paired(x))-Number(paired(y))||
  strong(x)-strong(y)||Number(flexGold(y))-Number(flexGold(x))||
  Number(x.gold)-Number(y.gold)||x.tier-y.tier||y.uid-x.uid;
 let remaining=cards.slice();
 if(road)for(const x of eligible.sort(rank)){
  const trial=remaining.filter(y=>y.uid!==x.uid);
  if(!covers(trial)){pins.add(x.uid);continue;}
  remaining=trial;
  if(kept.delete(x.uid))freed.push(x.uid);
  if(x.gold&&x.tier<=3&&!x.finance&&!x.gear)spent.add(x.uid);
 }
 if(road)for(const x of cards)if(x.kind==='flex'&&x.gold&&x.tier<=3&&!x.gear&&
    !kept.has(x.uid)&&!fixed(x)&&!x.bs.some(economic))spent.add(x.uid);
 for(const x of cards){
  // The authorised conversion may retire Harmony for one specific vendor.
  // Keep it shielded from general funding; do not destroy the conditional
  // offer when independent names already cover every floor without Harmony.
  const convertible=x.bs.includes('maniShip')&&slotFallback.some(v=>v.uid===x.uid&&v.onlyFor)&&
    covers(remaining.filter(y=>y!==x));
  if(road&&fixed(x)&&kept.has(x.uid)&&!convertible)pins.add(x.uid);
  if(!pins.has(x.uid))continue;
  if(!kept.has(x.uid))held.push(x.uid);
  kept.add(x.uid);spent.delete(x.uid);redeem.delete(x.uid);
 }
 const roles=cards.map(x=>[x.uid,x.kind]);
 return {pins:[...pins],held,freed,roles,soft,floor,promote:[...promotable]};
}

// Only regulates initiating a speculative pair. Never veto a named construction
// or visible completion here. An economy transaction uses its own admission.
export function pairConsent617(plan,r,n,shown,requested,merge,level){
 if(!plan||!plan.road||requested||n>=merge-1||n+shown.length>=merge)return true;
 if(r.canonicalFullName==='松果')return false;
 const held=plan.cards.filter(x=>x.id===r.baseId);
 if(r.bonds.includes(plan.home)||held.some(x=>x.core)||plan.promotable.has(r.canonicalFullName)||
    r.bonds.includes('investShip')||bankNames.has(r.canonicalFullName))return true;
 if(!shown.length)return true;
 const price=Math.min(...shown.map(s=>s.price));
 const roles=plan.floor.filter(([b])=>r.bonds.includes(b));
 if(!roles.length)return price<=2&&n===1&&level>=3&&r.tier===1;
 if(n!==1)return false;
 if(price<=2)return true;
 if(price>3)return false;
 return !roles.every(([b])=>plan.cards.some(x=>x.id!==r.baseId&&x.pair&&x.bs.includes(b)));
}
