import {fixedPreference as previous,layerAbandonment as oldAbandonment} from './fixed-preferences-v25.mjs';
import {raidCover,routeSpec} from './routes-v40.mjs';
export {FIXED_KS,validateK,strategicCounts,cardPurpose,applyFixedActionPreference} from './fixed-preferences-v25.mjs';
export function fixedPreference(o,c,options={}){
 const p=previous(o,c,options);
 if(p.route==='kazimierz'&&raidCover(options)){
  const preferred=new Set(routeSpec(o,options).side.concat('kazimierzShip'));
  return {...p,preferred,branch:'raid-cover',bondWeight(id,n){return id==='indomShip'?.3:preferred.has(id)?1:p.bondWeight(id,n);}};
 }
 return p;
}
export function layerAbandonment(o,c,counts,pref,ps,rs){
 const r=oldAbandonment(o,c,counts,pref,ps,rs);
 if(pref.branch==='raid-cover')r.requiredDevelopment=r.requiredDevelopment.filter(x=>x.id!=='indomShip');
 return r;
}
