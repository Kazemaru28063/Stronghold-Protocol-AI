// Public strategy grants are legal owned assets even when not shop-visible.
import fs from 'node:fs';
import {resolveLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
import {loadoutRecord,resolveRecordLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/loadoutRecord.js';
const cache=new WeakMap();
export function routeCatalog(base){
 if(cache.has(base))return cache.get(base);
 const raw=JSON.parse(fs.readFileSync(new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/data/chess.json',import.meta.url),'utf8'));
 const chess={...base.chess};
 for(const id of ['chess_char_1_15_a','chess_char_1_15_b']){
  const r=raw[id];if(!r||chess[id])continue;
  const selection=resolveLoadout(base.loadout.checkedEntries,r,k=>raw[k]);
  chess[id]={...loadoutRecord(r,resolveRecordLoadout(r,selection)),selection,canonicalFullName:raw[r.baseId]?.name||r.name};
 }
 const out={...base,chess};cache.set(base,out);return out;
}
