// Experiment-local fixed settings from a verified human snapshot. Never adopts
// them as the user's current match loadout and never modifies the live game.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildLoadoutLock} from './loadout-lock.mjs';
import {checkLoadoutOps,cultivationCharIds} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
const cache=new Map(),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
// Optional offline state. Older records lack this field; do not invent a zero
// history for them. New captures explicitly use null for an unused counter.
export function restorePieceRoundHistory(piece,entry){
 if(!Object.hasOwn(entry,'roundHistory'))return;
 const h=entry.roundHistory;
 assert.ok(h===null||(Number.isInteger(h.r)&&h.n&&Object.values(h.n).every(Number.isFinite)),'Invalid recorded piece round history');
 if(h!==null){piece.meta??={};piece.meta.round=structuredClone(h);}
 else if(piece.meta)delete piece.meta.round;
}
export function createSnapshotLoadout(data,source){
 const key=sha(source);if(cache.has(key))return cache.get(key);
 const allowed=cultivationCharIds(data.chess,data.backups);
 const checked=checkLoadoutOps(source.ops,id=>allowed.has(id));assert.ok(checked.ok,JSON.stringify(checked));
 const base=buildLoadoutLock(data,{...source,ops:{}}),normalized={...source,ops:checked.ops};
 const fingerprint=sha({data:base.dataSha256,source:normalized,choices:base.choices});
 const result={...base,id:'snapshot-'+fingerprint.slice(0,12),fingerprint,source:normalized,scope:'Snapshot-owned fixed loadout; position/facing only. Not the current user manifest.'};
 cache.set(key,result);return result;
}
export function applySnapshotState(e,s){
 if(!s.humanState)return;
 const {m,ps}=e;ps.deployCapMin=s.deployCap??8;
 if(s.humanState.effects)ps.effects.push(...structuredClone(s.humanState.effects));
 ps.deviceOverrides=structuredClone(s.humanState.deviceOverrides||{});ps.tileOverrides=structuredClone(s.humanState.tileOverrides||{});ps.invalidateDeployMap();
 // The source was captured AFTER onPrepEnd. Re-running those hooks would
 // double-count old stacking and could sell/consume an already-resolved card.
 if(s.humanState.skipCapturedPrepEnd&&s.kind!=='boss'&&s.kind!=='hidden'){const original=m.endPrep.bind(m);let first=true;m.endPrep=()=>{if(first){first=false;m.setDeadline(0);m.startCombat();}else original();};}
 ps.recompute();
}
