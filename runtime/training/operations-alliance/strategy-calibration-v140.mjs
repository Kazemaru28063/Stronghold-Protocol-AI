import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from './membership.mjs';
import {phoneOutcomes} from '../operations-shared-v77e/phone-value.mjs';

// Runs inside the existing strategy inference, after its numeric access goal
// changes. No model callback, native action or additional contract field.
export function calibrateStrategy140(o,c,ctx,options){
 if(!options.calibration140||!options.tempoK||!['yan','sargon'].includes(options.route))return;
 const d=ctx.demand,p=ctx.profile,all=assets(o).filter(x=>x.kind==='chess');
 let outcomes=phoneOutcomes(o,c,p);
 if(options.route==='yan'){
  const ready=(p.readiness?.homeCapacity??new Set(all.filter(x=>pieceBonds(x,c).includes(p.homeId)).map(x=>c.chess[x.id].canonicalFullName)).size)>=6;
  if(!ready&&d.search.tier>=5){
   // The missing fifth-tier unit is still the commitment. Cheap repeats and
   // incidental small-covenant identities must not masquerade as that key.
   outcomes=outcomes.filter(x=>c.chess[x.id]?.bonds.includes(p.homeId)).map(x=>x.reason==='effective-repeat'?{...x,value:Math.min(.3,x.value)}:x);
  }
 }
 d.phoneOutcomes=outcomes;
}
