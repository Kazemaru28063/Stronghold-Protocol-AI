import {ROUTES} from './config.mjs';
import {layerDelta} from '../training/value389/observations.mjs';
import {valueDemand,calibratedRevision} from '../training/value389/value.mjs';

export function factor(bias=3){
 if(!Number.isInteger(bias)||bias<0||bias>6)throw Error('无效布阵档位');
 return bias/3;
}
// Overlapping covenants are priced once. Use their strongest preset, never add prices.
const presets=['yan','kazimierz','siracusa','aegir','jessica','sargon'];
export function combinedDelta(scene,after){
 const d={};
 for(const r of presets){
   const part=layerDelta(r,scene.layers,after,scene.round,scene.disabledBonds,calibratedRevision);
   for(const [k,v] of Object.entries(part))if(Math.abs(v)>Math.abs(d[k]??0))d[k]=v;
 }
 return d;
}
export function humanProfile(p){
 const bonds=p.bonds||[];
 const ranked=Object.values(ROUTES).map(r=>{
  const id=({aegir:'egir',kazimierz:'kazimierz',siracusa:'siracusa',yan:'yan'})[r.route]+'Ship';
  const bond=bonds.find(b=>(b.id||b.bondId)===id);
  return [r,Number(bond?.count||0)*10+Math.log1p(p.layers?.[id]||0)+
   (r.band===p.bandId?5:0)+(r.branch==='jessica'&&(p.layers?.skillfulShip||0)>(p.layers?.raidShip||0)?1:0)];
 });
 return ranked.sort((a,b)=>b[1]-a[1])[0][0];
}
export function combinedDemand(o,profile,bias){
 const counts=Object.fromEntries((o.own.bonds||[]).map(b=>[b.id??b.bondId,b]));
 const d=valueDemand(o,counts,{...profile,valueRevision:calibratedRevision,responsibilityInterval:{start:1,end:15}});
 const layers={...o.own.layers}, next={...layers};
 for(const id of new Set([...Object.keys(counts),...Object.keys(layers),'yanShip','kazimierzShip','indomShip','siracusaShip','egirShip','skillfulShip','arcaneShip','swiftShip','visiShip','sargonShip','preciShip','raidShip']))next[id]=(layers[id]??0)+1;
 d.weights.bonds=combinedDelta({round:o.public.round,disabledBonds:o.public.disabledBonds,layers},next);
 d.weights.bondGainCaps={indomShip:Math.max(0,200-(layers.indomShip??0))};
 return {...d,combined:true,healthFactor:factor(bias)};
}
