import {layerGainRoom} from '../operations-cover/layer-cap.mjs';
// Route-dependent opportunity priors, not an extra source of native stats.
import {assets} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {routeName,routeSpec} from './routes-v127s.mjs';
export function semanticContext(o,c,options={}){
 const route=routeName(o,options),spec=routeSpec(o,options),all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),names=new Set(all.map(p=>c.chess[p.id].canonicalFullName));
 const homeNames=new Set(all.filter(p=>pieceBonds(p,c).includes(spec.home)).map(p=>c.chess[p.id].canonicalFullName));
 return{route,spec,all,names,homeCount:homeNames.size,k:options.tempoK??0,round:o.public.round};
}
export function routeKeyValue(key,context){
 let value=key.value;const {route,names,homeCount}=context;
 if(route==='yan'&&['空弦','断崖'].includes(key.name))value*=homeCount>=6&&names.has('琳琅诗怀雅')&&names.has('小满')?.5:.15;
 if(route==='laterano'&&key.name==='隐现'&&names.has('圣约送葬人'))value*=.45;
 return value;
}
export function transitionTeaching(o,context,baseWeight){
 if(context.k===0)return baseWeight;
 if(context.route==='kazimierz')return 0;
 // Teaching an opening is distinct from pursuing it for the rest of the game.
 const temporal=Math.max(0,Math.min(1,(6-o.public.round)/3));
 const incompatible=context.route==='kazimierz'?.15:1;
 return baseWeight*temporal*incompatible;
}
export function contextualRole(q,p,c,o,options={}){
 const r=c.chess[p.id],route=routeName(o,options);
 if(r.canonicalFullName!=='砾')return q;
 // Short-lived deployment defence is not a sustained blocker/DPS role.
 // Sacrificial growth is evaluated separately and only in a matching route.
 const intended=route==='kazimierz'||route==='aegir',layers=o.own.bonds?.find(b=>b.bondId==='indomShip')?.layers||0;
 return{...q,tank:q.tank*(intended&&layers>=200?.65:.2),ground:q.ground*(intended?.6:.3),air:0,
  contextualRole:{kind:'short-lived-executor',intendedSacrifice:intended,universalIndomPrior:false}};
}
export function yanBudget(o,c,plan,best){
 if(plan.route!=='yan')return null;
 const rolls=Math.max(0,plan.specialRefreshes||0),free=Math.max(0,o.own.shop.freeRefreshes||0),rollCost=Math.max(0,rolls-free)*(o.own.shop.refreshPrice||1),level=o.own.shop.level;
 const home=Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&r.tier<=level&&r.bonds.includes('yanShip')&&!o.public.bannedChess?.includes(r.baseId));
 const price=level<=2?3:level<=4?3:4,homePurchases=Math.min(2,rolls),reserve=rollCost+homePurchases*price;
 return{rolls,freeRefreshes:free,rollCost,homePurchases,homePriceEstimate:price,reserve,available:o.own.funds,surplus:Math.max(0,o.own.funds-reserve),eligibleHomeCount:home.length,
  scope:'Expected budget for expiring home search and purchases; no future cards assumed and no forced purchase'};
}
export function semanticCandidateAdjustment(candidates,o,c,{best,plan,options}){
 const ctx=semanticContext(o,c,options),budget=yanBudget(o,c,plan,best),deficits=best.unmetNeeds.filter(x=>['opening-holder','recovery','anti-air'].includes(x.id));
 for(const x of candidates){const offer=x.offer||x.replacementOffer;if(!offer||!x.action)continue;const r=c.chess[offer.id];if(!r)continue;
  let cost=0;const reasons=[];
  if(budget&&budget.rolls>0&&!offer.core&&!offer.promotion&&!offer.usefulPair&&!(offer.counter?.gain>0)){
   const spent=Math.min(offer.price,Math.max(0,offer.price-budget.surplus));
   // A meaningful immediate rescue can still beat a future option. A marginal
   // aura/identity or bench option cannot consume the home-search allocation.
   const safety=deficits.length&&offer.currentMargin>2?.35:1;
   cost+=spent*(1.3+ctx.k)*safety;reasons.push('reserve-expiring-home-search');
  }
  if(r.canonicalFullName==='砾'&&!['kazimierz','aegir'].includes(ctx.route)&&!offer.promotion&&!(offer.counter?.gain>0)){
   cost+=1.5+Math.max(0,offer.price-1);reasons.push('no-route-for-sacrificial-growth');
  }
  if(cost){x.value-=cost;x.routeOpportunityCost={cost,reasons,yanBudget:budget,acuteDeficits:deficits.map(x=>x.id),notAHardBan:true};}
 }
 return{budget};
}

export function promotionRelevant(r,q,o,c,options={}){
 const context=semanticContext(o,c,options);
 if(r.canonicalFullName==='砾'&&!['kazimierz','aegir'].includes(context.route))return false;
 if(r.bonds.includes(context.spec.home)||context.spec.keys.some(k=>k.name===r.canonicalFullName&&routeKeyValue(k,context)>=2))return true;
 return (q?.tank||0)>=.5||(q?.direct||0)+(q?.regen||0)>=.6||(q?.ground||0)+.3*(q?.air||0)+(q?.control||0)>=.9;
}

export function skillControlApplicable(r,q,o,c,kind){
 const targets=o.own.nextEnemies||[];if(!targets.length)return true;
 const reviewed=q.controls?.find(x=>x.kind===kind),air=reviewed?.air??(r.canHitFly&&!q.skillGroundOnly);
 return targets.some(e=>{const st=c.enemies[e.enemyKey]?.stats||{};return (!e.fly||air)&&!st.immunities?.[kind]&&!st.otherImmunities?.includes(kind);});
}

export function positionalGrowth(p,g,ps,counts,c,spec){
 const favored=[spec.home,...spec.side].filter(Boolean),active=id=>counts[id]?.active&&!counts[id]?.disabled,relevant=x=>pieceBonds(x,c).filter(id=>favored.includes(id)&&active(id)&&layerGainRoom(id,counts[id]?.layers||0,c.bonds)>0);
 const estimate=ids=>({home:ids.includes(spec.home)?.65:0,side:ids.filter(id=>id!==spec.home).length*.65});
 const startup=spec.home==='kazimierzShip'&&counts.indomShip?.active&&counts.indomShip.layers<200;
 const own=relevant(p),targets=ps.filter(x=>x.uid!==p.uid).map(x=>{const ids=relevant(x),v=estimate(ids);return{uid:x.uid,...v,side:v.side+(startup&&ids.includes('indomShip')?1.3:0)};}).sort((a,b)=>b.home+b.side-a.home-a.side),target=targets[0]||{home:0,side:0,uid:null},scale=(g.bb?.count||3)/3;
 const homeValue=((own.includes(spec.home)?.4:0)+target.home)*scale,sideValue=(own.filter(id=>id!==spec.home).length*.4+target.side)*scale;
 return{value:homeValue+sideValue,homeValue,sideValue,targetUid:target.home+target.side>0?target.uid:null,scope:'One possible distinct front recipient; exact placement and PREP event still required'};
}

export function homeThresholdSeeds(all,c,home,cap,evaluate){
 if(!home)return[];const out=[],potential=all.filter(p=>pieceBonds(p,c).includes(home)||pieceBonds(p,c).includes('maniShip'));
 for(const n of c.bonds[home]?.thresholds||[]){if(n>cap+1)continue;let ids=[];
  while(ids.length<cap){const before=evaluate(ids).counts[home]?.count||0;if(before>=n)break;const names=new Set(ids.map(uid=>c.chess[all.find(p=>p.uid===uid).id].canonicalFullName));
   const choices=potential.filter(p=>!ids.includes(p.uid)&&!names.has(c.chess[p.id].canonicalFullName)).map(p=>({p,s:evaluate([...ids,p.uid])})).filter(x=>(x.s.counts[home]?.count||0)>before).sort((a,b)=>Math.min(n,b.s.counts[home].count)-Math.min(n,a.s.counts[home].count)||b.s.score-a.s.score);if(!choices.length)break;ids=choices[0].s.selectedUids;
  }
  if((evaluate(ids).counts[home]?.count||0)<n)continue;while(ids.length<cap){const next=all.filter(p=>!ids.includes(p.uid)).map(p=>evaluate([...ids,p.uid])).sort((a,b)=>b.score-a.score)[0];if(!next)break;ids=next.selectedUids;}const s=evaluate(ids);out.push({kind:'equipment-aware-home-'+n,threshold:n,ids,score:s.score,count:s.counts[home].count});
 }return out;
}
