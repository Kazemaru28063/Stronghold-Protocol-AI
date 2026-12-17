// Fixed route prior, shared by roster, actions, retention and placement demand.
// Native effects still run unchanged; these are strategic prices, not combat facts.
import {routeName,routeSpec,ROUTES} from './routes-v21.mjs';
import {assets} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
import {bondTransitionAudit} from './bond-benefits-v21.mjs';
import {chessFinance} from '../operations-cover/economy-rules.mjs';
export const FIXED_KS=Object.freeze([0,.3,.6,1]);
export function validateK(k){if(!FIXED_KS.includes(k))throw Error('Fixed baseline supports K=0,0.3,0.6,1 only');return k;}
const clamp=x=>Math.max(0,Math.min(1,x));
export function fixedPreference(o,c,options={}){
 const raw=options.tempoK??0,k=options.foundation196&&Number.isFinite(raw)&&raw>=0&&raw<=1?raw:validateK(raw),route=k===0?'mixed':routeName(o,options),spec=k===0?ROUTES.mixed:routeSpec(o,options),round=o.public.round;
 const held=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),homeNames=new Set(held.filter(p=>pieceBonds(p,c).includes(spec.home)).map(p=>c.chess[p.id].canonicalFullName));
 const early=options.foundation196?(1-k)*clamp((13-round)/12):k===0?1:k===.3?.75*clamp((11-round)/9):k===.6?.3*clamp((8-round)/6):0;
 const ready=spec.home&&homeNames.size>=6,progress=spec.home?clamp((homeNames.size-2)/4):0;
 const transition=route==='kazimierz'&&k>0?0:early*(ready?.2:1-progress*(.3+.5*k));
 const preferred=new Set([spec.home,...spec.side].filter(Boolean));
 if(k===0){preferred.clear();for(const id of ['steadShip','deputShip','preciShip','arcaneShip'])preferred.add(id);}
 return{k,route,home:spec.home,preferred,transition,ready,heldHomeCount:homeNames.size,
  kind:k===0?'early-cover':k===.3?'ordinary-transition':k===.6?'bank-and-core':'core-first',
  bondWeight(id,count=0){if(preferred.has(id))return 1;if(id==='steadShip')return transition*(count>=3?1:.08);if(id==='deputShip')return transition;return 0;}};
}
export function strategicCounts(counts,pref){return Object.fromEntries(Object.entries(counts).map(([id,b])=>[id,{...b,active:b.active&&pref.bondWeight(id,b.count)>0}]));}
export function layerAbandonment(o,c,counts,pref,ps=[],rs=[]){return bondTransitionAudit(o,c,ps,rs,counts,pref);}
export function cardPurpose(o,c,r,options={}){
 const pref=fixedPreference(o,c,options),spec=pref.k===0?ROUTES.mixed:routeSpec(o,options),home=!!spec.home&&r.bonds.includes(spec.home),key=spec.keys.some(x=>x.name===r.canonicalFullName),side=r.bonds.some(id=>spec.side.includes(id));
 const finance=chessFinance(r.chessId||r.id,c),economic=!!finance&&(finance.freeOnGain>0||finance.freeOnSell>0||finance.nextOnSell>0||finance.gainItems.length>0);
 return{home,key,side,economic,preferred:home||key||side,pref};
}
export function applyFixedActionPreference(xs,o,c,{options,best}){
 if((options.tempoK??0)===0)return;
 for(const x of xs){const offer=x.offer||x.replacementOffer;if(!offer||!c.chess[offer.id]||x.action?.t==='g.reward')continue;
  const purpose=cardPurpose(o,c,c.chess[offer.id],options);if(purpose.preferred)continue;
  const k=purpose.pref.k,counter=(offer.counter?.gain||0)>0,acute=best.unmetNeeds.some(n=>['opening-holder','recovery','anti-air'].includes(n.id))&&(offer.currentMargin||0)>1;
  const scale=counter?1:acute?(k===1?.3:k===.6?.6:1):k===1?0:k===.6?.25:.75;
  const positive=Math.max(0,x.tempo?.current||0),cost=positive*(1-scale);
  x.value-=cost;x.fixedPreference={purpose:'temporary-body-or-bank',scale,cost,acute,counter,profile:purpose.pref.kind,reason:'Unrelated identities receive no route bonus; pay only for justified transition strength or a public counter'};
 }
}
