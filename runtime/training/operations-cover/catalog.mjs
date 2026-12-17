// Public static data only. No Match, pool, RNG, lab, Battle or placement search.
import fs from 'node:fs';
import {resolveLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
import {loadoutRecord,resolveRecordLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/loadoutRecord.js';
import {loadLockedLoadout} from '../placement/loadout-lock.mjs';
import {digest,frozen} from './common.mjs';
const game=new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,game),'utf8').replace(/^\uFEFF/,''));
export function loadCatalog(){
 const chess=read('data/chess.json'),rawItems=read('data/items.json'),items=Object.fromEntries(Object.entries(rawItems).map(([id,r])=>[id,{...r,id}])),bonds=read('data/bonds.json'),bands=read('data/bands.json'),enemies=read('data/enemies.json'),config=read('data/config.json');
 const garrisons=read('data/garrisons.json');
 const lock=loadLockedLoadout({chess});
 const records=Object.fromEntries(Object.values(chess).filter(c=>c.visible!==false&&!c.isHidden&&!c.isDiy).map(c=>{const selection=resolveLoadout(lock.checkedEntries,c,id=>chess[id]),r=loadoutRecord(c,resolveRecordLoadout(c,selection));return[c.chessId,{...r,selection,canonicalFullName:chess[c.baseId]?.name||c.name}];}));
 return frozen({version:'operations-cover-2-public-economy',chess:records,items,bonds,bands,enemies,garrisons,config,loadout:lock,publicDataFingerprints:Object.fromEntries(Object.entries({chess,items:rawItems,bonds,bands,enemies,garrisons,config}).map(([file,data])=>[file+'.json',digest(data)])),versionFingerprint:digest({chess,items,bonds,bands,enemies,garrisons,config,lock:lock.fingerprint}),
  evidence:'Public static metadata, fixed selections and explicit conditional heuristics; no measured strength ranking.'});
}
export function verifyLoadout(own,c){
 const errors=[];for(const r of Object.values(c.chess).filter(x=>!x.isGolden&&x.visible!==false)){const got=resolveLoadout(own.loadout||{},r,id=>c.chess[id]),want=r.selection;if(got.skillIndex!==want.skillIndex||got.moduleId!==want.moduleId)errors.push({id:r.chessId,expected:want,actual:got});}
 // Module equality also checked on elite variants: normal records resolve to null.
 for(const r of Object.values(c.chess).filter(x=>x.isGolden)){const got=resolveLoadout(own.loadout||{},r,id=>c.chess[id]);if(got.skillIndex!==r.selection.skillIndex||got.moduleId!==r.selection.moduleId)errors.push({id:r.chessId,expected:r.selection,actual:got});}
 if(digest(own.ops||{})!==digest(c.loadout.source.ops))errors.push({id:'cultivation',reason:'Current run differs from locked cultivation.'});
 return{matches:!errors.length,policy:c.loadout.id,fingerprint:c.loadout.fingerprint,errors};
}
export function recordFor(piece,c){return piece&&c.chess[piece.id];}
