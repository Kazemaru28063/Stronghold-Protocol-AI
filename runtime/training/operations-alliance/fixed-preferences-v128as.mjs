import {fixedPreference as previous} from './fixed-preferences-v109.mjs';
import {routeSpec} from './routes-v128as.mjs';
import {assets} from './identity.mjs';
export {FIXED_KS,validateK,strategicCounts,cardPurpose,applyFixedActionPreference,layerAbandonment} from './fixed-preferences-v109.mjs';
export function fixedPreference(o,c,options={}){
 const old=previous(o,c,options),k=options.tempoK??0,route=options.route;
 if(k===0||!['aegir','siracusa'].includes(route))return old;
 const all=assets(o).filter(p=>p.kind==='chess'),spec=routeSpec(o,options),names=new Set(all.map(p=>c.chess[p.id]?.canonicalFullName));
 const preferred=new Set([spec.home,...spec.side]);
 if(route==='aegir'&&names.has('歌蕾蒂娅')&&names.has('白面鸮'))preferred.add('deputShip');
 return {...old,preferred,transition:0,bondWeight(id){
  if(!preferred.has(id))return 0;
  if(id==='deputShip')return route==='aegir'?(k<.5?1:.55):.8;
  return 1;
 }};
}
