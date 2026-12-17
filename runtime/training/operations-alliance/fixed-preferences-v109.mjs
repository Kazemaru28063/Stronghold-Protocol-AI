import {fixedPreference as previous,layerAbandonment} from './fixed-preferences-v46.mjs';
import {routeSpec} from './routes-v109.mjs';
import {assets} from './identity.mjs';
export {FIXED_KS,validateK,strategicCounts,cardPurpose,applyFixedActionPreference} from './fixed-preferences-v46.mjs';
export {layerAbandonment};
export function fixedPreference(o,c,options={}){
 const old=previous(o,c,options),route=options.route,k=options.tempoK??0;
 if(k===0||!['sargon','yan','siracusa'].includes(route))return old;
 const spec=routeSpec(o,options),all=assets(o).filter(p=>p.kind==='chess'),has=n=>all.some(p=>c.chess[p.id]?.canonicalFullName===n);
 const side=spec.side.filter(id=>route!=='sargon'||id!=='swiftShip'||k>.3);
 // Yan speed/foresight are realized producers' channels, never opening quotas.
 const preferred=new Set([spec.home,...side]);
 const lowSargon=route==='sargon'&&k<=.3;
 const transition=lowSargon?Math.max(0,Math.min(1,(15-o.public.round)/6))*.9:Math.max(0,Math.min(1,(12-o.public.round)/8))*(1-k);
 return {...old,preferred,transition,bondWeight(id,n){
  if(id==='steadShip')return transition*(n>=3?1:.025);
  if(id==='deputShip')return transition;
  if(!preferred.has(id))return 0;
  if(route==='sargon'&&id==='preciShip'&&!has('缇缇'))return k<=.3?.1:.35;
  if(route==='yan'&&id==='skillfulShip')return has('溯光星源')?1:0;
  if(route==='yan'&&id==='visiShip')return .35;
  return 1;
 }};
}
