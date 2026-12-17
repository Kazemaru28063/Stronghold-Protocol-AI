import fs from 'node:fs';
const native=JSON.parse(fs.readFileSync(new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/data/bonds.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
export function probabilityLayerCap(id,bonds=native){
 if(!['swiftShip','indomShip'].includes(id))return Infinity;
 const bb=bonds[id]?.bb;if(!bb||!(bb.prob_per_stack>0))throw Error('Missing probability formula: '+id);
 return Math.max(0,Math.ceil((1-bb.base_prob)/bb.prob_per_stack-1e-9));
}
export function layerGainRoom(id,layers=0,bonds=native){return Math.max(0,probabilityLayerCap(id,bonds)-layers);}
