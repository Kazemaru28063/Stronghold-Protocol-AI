import {middlePlacementDemand as previous} from './demand-v74.mjs';
import {routeSpec} from './routes-v118.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 const d=previous(o,counts,k,options);
 if(k===0||!['sargon','yan','siracusa'].includes(options.route))return d;
 const spec=routeSpec(o,options),scale=Math.max(.3,k*2);
 for(const [id,b]of Object.entries(counts)){
  let value=id===spec.home?1:spec.side.includes(id)?.65:0;
  if(['steadShip','deputShip'].includes(id))value=k<=.3?Math.max(0,(10-o.public.round)/10)*.25:0;
  if(options.route==='sargon'&&id==='swiftShip'&&k<=.3)value=0;
  if(options.route==='yan'&&id==='visiShip')value=.35;
  if(options.route==='siracusa'&&id==='swiftShip')value*=b.layers>=220?.2:1;
  d.weights.bonds[id]=d.battleLayersEnabled&&b.active&&!b.disabled?scale*value:0;
 }
 d.preferenceRevision='three-routes-v84';
 return d;
}
