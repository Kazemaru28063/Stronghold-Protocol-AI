import {layerGainRoom,probabilityLayerCap} from '../operations-cover/layer-cap.mjs';
import {middlePlacementDemand as previous} from './demand-v71.mjs';
export function middlePlacementDemand(o,counts,k,options={}){
 const d=previous(o,counts,k,options);
 d.weights.bondGainCaps={...d.weights.bondGainCaps};
 for(const id of ['swiftShip','indomShip']){
  const room=layerGainRoom(id,counts[id]?.layers||0);d.weights.bondGainCaps[id]=room;
  if(!room)d.weights.bonds[id]=0;
 }
 if(d.route!=='kazimierz')return d;
 d.weights.bonds.skillfulShip=0;
 if(d.kazBranch==='indom-raid'){
  const layers=counts.indomShip?.layers||0;
  d.weights.bonds.indomShip=layers>=probabilityLayerCap('indomShip')?0:(d.weights.bonds.indomShip||0)*(layers<150?1:.15*(probabilityLayerCap('indomShip')-layers)/55);
  d.weights.bondGainCaps.indomShip=layerGainRoom('indomShip',layers);
  d.kazTransferPhase=layers<150?'indom-startup':'raid-and-kaz';
  if(d.battleLayersEnabled&&counts.raidShip?.active){delete d.weights.bondGainCaps.raidShip;d.weights.bonds.raidShip=Math.max(.25*k,d.weights.bonds.raidShip||0);}
 }
 d.kazGrowthScope='Kaz and useful Indom/Raid; no Skillful layer reward; native producers before helper fallback';
 return d;
}
