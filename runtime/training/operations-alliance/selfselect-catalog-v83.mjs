import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {diyRecord,checkDiyPick} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/diy.js';
import {resolveLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
import {loadoutRecord,resolveRecordLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/loadoutRecord.js';
export const squad=JSON.parse(fs.readFileSync(new URL('../../research/self-select-squad-2026-12-11.json',import.meta.url))).entries;
export const fixedSelfSelect=Object.fromEntries(squad.map(x=>[`chess_char_${x.shopTier}_diy${x.slot}_a`,{charId:x.charId,skillIndex:x.skillIndex,uniEquipId:x.moduleId}]));
// Own optional slot records are composed using the native shared resolver.
// This is catalogue input, never an engine rule / stock probability change.
export function withSelfSelect(base,data,picks=fixedSelfSelect){
 const chess={...base.chess},entries={...base.loadout.checkedEntries},ops={...base.loadout.source.ops};
 for(const [id,pick] of Object.entries(picks)){
  assert(checkDiyPick(id,pick,data).ok,'Invalid fixed self-select '+id);
  const setting=squad.find(x=>x.charId===pick.charId);
  // These picks use the native absent-entry default: potential 6, E2 level 60.
  // Native ops.cultivate is an enum, not a phase/level object.
  if(setting && (setting.potential!==6 || setting.phase!==2 || setting.level!==60))throw Error("Non-default self-select cultivation requires native enum mapping");
  for(const elite of [false,true]){
   const raw=diyRecord(id,pick,{data,elite});assert(raw?.skill,'No native self-select skill '+id);
   const selection=resolveLoadout(entries,raw,k=>chess[k]);
   const r=loadoutRecord(raw,resolveRecordLoadout(raw,selection));
   chess[r.chessId]={...r,selection,canonicalFullName:setting?.name||raw.name};
  }
 }
 const fingerprint=createHash('sha256').update(base.versionFingerprint+JSON.stringify(picks)).digest('hex');
 return {...base,chess,loadout:{...base.loadout,id:base.loadout.id,source:{...base.loadout.source,ops},checkedEntries:entries},versionFingerprint:fingerprint,selfSelect:picks};
}
