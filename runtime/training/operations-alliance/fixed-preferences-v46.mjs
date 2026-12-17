import {fixedPreference as previous,layerAbandonment as oldAbandonment} from './fixed-preferences-v25.mjs';
import {raidCover,routeSpec} from './routes-v46.mjs';
export {FIXED_KS,validateK,strategicCounts,cardPurpose,applyFixedActionPreference} from './fixed-preferences-v25.mjs';
export function fixedPreference(o,c,options={}){
 const p=previous(o,c,options);
 if(p.route==='kazimierz'&&raidCover(options)){
  const preferred=new Set(routeSpec(o,options).side.concat('kazimierzShip'));
  const transition=Math.max(0,Math.min(1,(12-o.public.round)/6)); // Round-based opening prior, independent of K.
  return {...p,preferred,transition,branch:'raid-cover',bondWeight(id,n){
   if(id==='indomShip')return 0;
   if(id==='steadShip')return transition*(n>=3?1:.08);
   if(id==='deputShip')return transition;
   return preferred.has(id)?1:0;
  }};
 }
 return p;
}
export function layerAbandonment(o,c,counts,pref,ps,rs){
 const r=oldAbandonment(o,c,counts,pref,ps,rs);
 if(pref.branch==='raid-cover')r.requiredDevelopment=r.requiredDevelopment.filter(x=>x.id!=='indomShip');
 return r;
}
