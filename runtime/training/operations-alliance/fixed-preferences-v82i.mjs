import {fixedPreference as previous,layerAbandonment} from './fixed-preferences-v46.mjs';
import {cardPurpose as previousPurpose} from './fixed-preferences-v25.mjs';
import {routeSpec} from './routes-v82i.mjs';
export {FIXED_KS,validateK,strategicCounts,applyFixedActionPreference} from './fixed-preferences-v25.mjs';
export {layerAbandonment};
export function fixedPreference(o,c,options={}){
 const p=previous(o,c,options);
 if(p.route!=='kazimierz'||!(options.tempoK>0))return p;
 const spec=routeSpec(o,options),preferred=new Set([spec.home,...spec.side]);
 return {...p,preferred,bondWeight(id,n){return preferred.has(id)?p.bondWeight(id,n):0;}};
}
export function cardPurpose(o,c,r,options={}){
 const p=previousPurpose(o,c,r,options);
 if(!(options.tempoK>0)||p.pref.route!=='kazimierz')return p;
 const spec=routeSpec(o,options),side=r.bonds.some(id=>spec.side.includes(id));
 return {...p,side,preferred:p.home||p.key||side,pref:fixedPreference(o,c,options)};
}
