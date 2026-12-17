import {layerGainRoom} from '../operations-cover/layer-cap.mjs';
import {middlePlacementDemand as previous} from './demand-v74.mjs';
import {routeSpec} from './routes-v109.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 const d=previous(o,counts,k,options);
 if(k===0||!['sargon','yan','siracusa'].includes(options.route))return d;
 const spec=routeSpec(o,options),scale=Math.max(.3,k*2);
 for(const [id,b]of Object.entries(counts)){
  let value=id===spec.home?1:spec.side.includes(id)?.65:0;
  if(['steadShip','deputShip'].includes(id))value=k<=.3?Math.max(0,(10-o.public.round)/10)*.25:0;
  if(options.route==='sargon'&&id==='swiftShip'&&k<=.3){
   // A low-tier cover recipe can already own both halves of a growth engine.
   // Use the established side weight only for an available home + Swift line.
   value=options.realizedGrowth&&counts[spec.home]?.active&&b.active ? .65 : 0;
  }
  if(options.route==='yan'&&id==='visiShip')value=.35;
  if(!layerGainRoom(id,b.layers||0))value=0;
  // A planned gain channel may accumulate without activation (Honeysuckle).
  // Reward actual future gains; this does not grant current combat stats.
  const inactiveGain=options.route==='siracusa'&&id==='swiftShip'&&spec.side.includes(id);
  d.weights.bonds[id]=d.battleLayersEnabled&&(b.active||inactiveGain)&&!b.disabled?scale*value:0;
 }
 d.preferenceRevision='three-routes-v84';
 return d;
}
