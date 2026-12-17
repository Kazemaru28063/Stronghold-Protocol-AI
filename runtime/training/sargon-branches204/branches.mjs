import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from '../operations-alliance/membership.mjs';

// Experimental single-main-line registry. No callback crosses to economics.
export function refineSargon204(o,c,ctx,opt){
 if(!opt.sargonBranches204||opt.route!=='sargon')return;
 const all=assets(o).filter(x=>x.kind==='chess'&&c.chess[x.id]),chosen=new Set(ctx.best.selectedUids);
 const field=all.filter(x=>chosen.has(x.uid)),held=memberCounts(o,c,all.map(x=>x.uid)),on=memberCounts(o,c,field.map(x=>x.uid));
 const d=ctx.demand,round=o.public.round,level=o.own.shop.level;
 const rows=['preciShip','swiftShip','deputShip','steadShip'].map(id=>({id,owned:held[id]?.count||0,field:on[id]?.count||0,active:!!on[id]?.active,
  producers:all.filter(p=>pieceBonds(p,c).includes(id)&&(c.chess[p.id].garrisonIds||[]).some(g=>/ADD_BOND|SAME_EFFECT/.test(c.garrisons[g]?.effectKey||''))).map(p=>p.uid)}));
 const branch=id=>rows.find(x=>x.id===id),assist=branch('deputShip'),stead=branch('steadShip');
 const survivalMissing=ctx.best.unmetNeeds.some(x=>['opening-holder','recovery'].includes(x.id));
 // Existing useful support makes the next body cheaper; it never locks a route.
 const preferAssist=assist.owned>=1&&stead.owned<3||assist.active;
 const nearDuty=round>=(ctx.best.components?.foundation196?.timing?.start||1)-1;
 for(const s of [...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots||[])]){
  if(!s||s.sold||s.kind!=='chess')continue;
  const r=c.chess[s.id];if(!r||o.public.bannedChess?.includes(r.baseId))continue;
  const n=r.canonicalFullName,bs=r.bonds,home=bs.includes('sargonShip'),have=all.filter(p=>c.chess[p.id].baseId===r.baseId);
  const existing=d.cards.find(x=>x.id===r.baseId);
  let priority=null,purpose='side-member';
  if(bs.includes('deputShip')&&!have.length&&assist.owned<2&&round<=9&&(preferAssist||survivalMissing)&&(!stead.active||survivalMissing))priority=preferAssist?96:75;
  if(bs.includes('steadShip')&&!home&&!have.length&&stead.owned<3&&nearDuty&&survivalMissing&&!assist.active)priority=stead.owned>=2?96:65;
  if(bs.includes('preciShip')&&!have.length&&branch('preciShip').owned<3&&(!home)&&round<=10){
   if(n==='莱恩哈特'||n==='蕾缪安'||survivalMissing===false&&level<=3)priority=n==='莱恩哈特'?106:64;
  }
  if(n==='莱恩哈特'&&have.length<3&&level>=4){priority=106;purpose='side-layer';}
  if(n==='华法琳'&&!have.length&&all.some(p=>['莱恩哈特','魔王'].includes(c.chess[p.id].canonicalFullName))){priority=82;purpose='side-layer';}
  if(priority!=null&&(!existing||existing.priority<priority)){
   d.cards=d.cards.filter(x=>x.id!==r.baseId);
   d.cards.push({id:r.baseId,priority,purpose,acquire:have.length?'repeat':'use',urgency:'normal',allowDeferredMerge:true});
  }
 }
 d.explanation.branches204={main:'sargonShip',goal:6,rows,preferAssist,survivalMissing,nearDuty,
  caveat:'prototype: role deficits and marginal usefulness remain existing proxies; simultaneous feasibility is judged by complete-roster selector'};
}
