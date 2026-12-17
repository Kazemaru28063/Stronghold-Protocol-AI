import {raidCover} from './routes-v82i.mjs';
// Shared visible-state intent for acquisitions, search, retention and field selection.
// This is an explicit rule prior, not measured win probability or a neural loss.
import {role} from '../operations-cover/needs.mjs';
import {chessFinance} from '../operations-cover/economy-rules.mjs';
import {assets} from './identity.mjs';
import {kazContract} from './mechanisms-v21.mjs';
import {pieceBonds} from './membership.mjs';
import {routeName,routeSpec} from './routes-v82i.mjs';
export function routeOfferIntent(o,c,r,options={}){
 const k=options.tempoK??0,route=k===0?'mixed':routeName(o,options),spec=routeSpec(o,k===0?{...options,route:'mixed'}:options),all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),same=all.filter(p=>c.chess[p.id].canonicalFullName===r.canonicalFullName),names=new Set(all.filter(p=>pieceBonds(p,c).includes(spec.home)).map(p=>c.chess[p.id].canonicalFullName)),scale=.4+.6*k;
 const key=spec.keys.find(x=>x.name===r.canonicalFullName),newHome=!!spec.home&&r.bonds.includes(spec.home)&&!names.has(r.canonicalFullName),next=(c.bonds[spec.home]?.thresholds||[]).find(t=>t>names.size);
 let value=0,group='route:none',reason='无新增主路线机会';
 if(key&&!same.length){value=key.value*.6*scale;group='key:'+key.name;reason='可见主路线关键牌；低K允许临时补强但不忽略发动牌';}
 if(newHome&&next){const v=(next-names.size<=1?8:next-names.size<=2?5:2.5)*scale;if(v>value){value=v;group='members:'+next;reason='不同名本家推进'+next+'人门槛，购买／冻结／刷新使用同一意图';}}
 if(route==='yan'&&newHome&&names.size>=3&&names.size<6){value=Math.max(value,(3+(names.size-3)*1.5)*scale);group='members:6';reason='炎从三人向六人过渡；不要求一次买齐才能有价值';}
 if(route==='kazimierz'&&['砾','瑕光'].includes(r.canonicalFullName)&&!same.length){value=18;group='route:engine';reason='卡西米尔发动牌，独立于通用坚守助力身份';}
 if(route==='kazimierz'&&['砾','瑕光'].includes(r.canonicalFullName)&&same.length&&same.length<(r.canonicalFullName==='砾'?3:2)){value=Math.max(value,4*scale);group='repeat:'+r.canonicalFullName;reason='独立死亡／技能叠层实例，仍比较场位和合成收益';}
 if(route==='kazimierz'&&k>0){const phase=kazContract(o,c);if(!same.length&&phase.missing.some(id=>r.bonds.includes(id))&&r.tier<=phase.maxSearchLevel){value=Math.max(value,16);group='route:engine-component';reason='补齐不屈／突袭的第二个不同名组件；购买与冻结一致';}}
 if(route==='yan'&&['空弦','断崖'].includes(r.canonicalFullName)&&names.size<6)value*=.15;
 return{value,group,reason,newHome,owned:same.length,heldHomeCount:names.size,nextThreshold:next??null};
}
export function fieldRouteContract(o,c,ps,counts,options={}){
 const route=routeName(o,options),gravel=ps.filter(p=>c.chess[p.id].canonicalFullName==='砾').length,indom=counts.indomShip,stead=counts.steadShip,terms={};
 if(route==='kazimierz'&&!raidCover(options)&&gravel&&indom?.active){
  if(stead?.active)terms.sacrificeProtectionConflict=stead.count>=3?-(45+8*gravel):-2*gravel;
  // An operational goal, not fabricated layers: expose the remaining milestone and horizon.
  const remaining=Math.max(0,200-(indom.layers||0));
  terms.repeatDeathOpportunity=Math.min(gravel,3)*(remaining>0?Math.max(2,Math.min(4,remaining/40)):4);
  // Price the actual global HP multiplier on the death producer separately
  // from guard identity. Do not condemn healing a different frontline carry.
  if(stead?.active&&remaining>0){const b=c.bonds.steadShip.bb,hp=(b.base_max_hp||0)+(b.max_hp_per_stack||0)*(stead.layers||0);terms.deathCycleHpDelay=-Math.min(12,12*hp)*Math.min(gravel,3);}
 }
 if(route==='kazimierz'&&!raidCover(options)&&!terms.sacrificeProtectionConflict&&stead?.active&&stead.count>=3)terms.incompatibleTransition=-3;
 if(route==='yan'&&(counts.yanShip?.count||0)>=6)terms.sixYanTransition=3;
 return{value:Object.values(terms).reduce((n,x)=>n+x,0),terms,indomTarget:route==='kazimierz'?200:null,indomRemaining:route==='kazimierz'?Math.max(0,200-(indom?.layers||0)):null,scope:'Route mechanism compatibility; no guarantee of survival or 200 layers'};
}
export function adjustRouteCandidates(xs,o,c,{best,plan,options}){
 const phase=plan.route==='kazimierz'?kazContract(o,c):null,bootstrap=phase&&(!phase.gravel||!phase.indom),acute=new Set(best.unmetNeeds.map(x=>x.id));
 for(const x of xs){const offer=x.offer||x.replacementOffer;if(!offer)continue;const r=c.chess[offer.id];if(!r)continue;const intent=routeOfferIntent(o,c,r,options);
  if(intent.value){x.value+=intent.value;x.routeIntent=intent;}
  if(bootstrap&&best.selectedUids.length>=4&&x.action?.t==='g.buy'&&!intent.group.startsWith('route:engine')&&!r.bonds.includes('kazimierzShip')){
   const q=role({id:r.chessId,uid:-1,items:[]},c,o),rescue=acute.has('opening-holder')&&q.tank>.5||acute.has('recovery')&&q.direct+q.regen>.5||acute.has('anti-air')&&q.air>.5||offer.counter?.gain>0;
   const reserveCost=rescue?0:8*Math.max(0,4-(o.own.funds-offer.price))*(offer.promotion?.3:1);x.value-=reserveCost;if(reserveCost)x.transitionOpportunityCost={reserveCost,rescue,reason:'Kaz engine-search reserve after a basic field exists; not a general family detour tax'};
  }
 }
 const visible=Math.max(0,...xs.filter(x=>x.action?.t==='g.buy'&&x.offer).map(x=>x.value));
 for(const x of xs)if(x.action?.t==='g.refresh'){const old=x.tempo?.foregoneVisibleOpportunity||0;x.value+=old-visible;if(x.tempo){x.tempo.risk+=visible-old;x.tempo.foregoneVisibleOpportunity=visible;}x.routeVisibleOptionCost={before:old,after:visible};}
}
