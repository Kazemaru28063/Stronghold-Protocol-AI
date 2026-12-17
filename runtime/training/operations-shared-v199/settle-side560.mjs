import {unavailableOnField} from '../operations-alliance/identity.mjs';
import {teamWindow,damageSides,squeezeBonds} from '../operations-alliance/terminal-fit560.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
export function planEnd(o,c,branch,units,ids,{orbs,waiting,loose}){
 if(!(Number(process.env.SP_REV560)>=2)||o.public.round<(o.public.bossRound??14)||!ids?.length)return;
 const free=units.filter(u=>u.uid>0&&!u.items?.length),orb=orbs[0];
 const all=[...damageSides,...squeezeBonds(branch)],blocked=b=>unavailableOnField(o,b);
 const name=q=>c.chess[q.id]?.canonicalFullName;
 const mu=units.find(q=>name(q)==='缪尔赛思'&&!blocked('maniShip'));
 const gift={kjeragShip:'耶拉',victoriaShip:'洛洛'};
 const slots=o.own.shop.slots.filter(s=>s&&!s.sold), visible=slots.concat(o.own.shop.rewardOffer?.slots??[]);
 const current=b=>units.filter(p=>pieceBonds(p,c).includes(b));
 const protect=new Set(), ans={protect,offer:null,plan:null};
 const available=orbs.length+waiting.length;
 if(!available&&!mu)return ans;
 const court=teamWindow(o,c,branch,ids,units);
 if(!court)return ans;
 for(const b of all){
  if(blocked(b))continue;
  const isSide=damageSides.includes(b),present=current(b);
  if(isSide&&mu&&present.length&&court.count(court.before,b)<3){
   // Keep a single Harmony only while it has a concrete job or a live receiver.
   const hasJob=present.some(q=>ids.includes(q.uid))&&
      (available>0||new Set(present.map(name)).size>=2);
   if(hasJob)protect.add(mu.uid);
  }
  if(!available)continue;
  const replaceHarmony=isSide&&court.count(court.before,b)>=3;
  if(replaceHarmony&&(!mu||!ids.includes(mu.uid)))continue;
  const material=loose.find(q=>c.items[q.id]?.giveBondId===b);
  const wearing=orb&&units.filter(q=>q.items?.length===1&&c.items[q.items[0].id]?.giveBondId===b);
  const stock=!material&&slots.find(s=>s.kind==='item'&&(s.price<=o.own.funds||o.public.round===(o.public.hiddenRound??15))&&c.items[s.id]?.giveBondId===b);
  const vendor=!material&&!replaceHarmony&&gift[b]&&visible.find(s=>s.kind==='chess'&&name(s)===gift[b]);
  if(!material&&!wearing?.length&&!stock&&!vendor)continue;
  const possible=[...(wearing||[]),...((stock||vendor||material)?[...waiting,...(orb?free:[])]:[])];
  if(!possible.length)continue;
  const plan=court.proposal(b,possible.map(q=>q.uid));if(!plan)continue;
  const host=units.find(q=>q.uid===plan.uid);
  if(!host)continue;
  const use=wearing?.includes(host)?[orb]:material?(waiting.includes(host)?[material]:[material,orb]):[];
  ans.plan={...plan,use};
  if(!use.length)ans.offer=vendor?gift[b]:stock;
  protect.add(plan.uid);
  if(mu&&(replaceHarmony||plan.ids.includes(mu.uid)))protect.add(mu.uid);
  for(const p of present)if(plan.ids.includes(p.uid))protect.add(p.uid);
  break;
 }
 return ans;
}
export function applyEnd(compiled,plan){
 if(!plan?.use.length)return false;
 const {use,uid}=plan,claimed=new Set(use.map(q=>q.uid));
 compiled.reservedSlots=compiled.reservedSlots.filter(q=>q.uid!==uid);
 compiled.assignments=compiled.assignments.filter(a=>a.targetUid!==uid&&!claimed.has(a.itemUid));
 compiled.reservedSlots.push({uid,itemIds:use.map(q=>q.id)});
 compiled.assignments.unshift(...use.map((p,i)=>({itemUid:p.uid,itemId:p.id,targetUid:uid,value:135-i,
  conversion:true,reason:'终局转职，保留当前核心档位并核对实际腾位和增伤'})));
 return true;
}
