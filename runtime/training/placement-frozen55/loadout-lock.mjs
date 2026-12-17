// A run-level human choice, never part of the placement search action space.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {checkLoadout,loadoutOptions,resolveLoadout} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
const configUrl=new URL('../config/default-loadout.json',import.meta.url);
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

// Used explicitly when adopting the user's export. Loading an experiment never rewrites this manifest.
export function buildLoadoutLock(data,sourceOverride=null){
 const source=sourceOverride||JSON.parse(readFileSync(configUrl,'utf8'));
 assert.equal(source.kind,'stronghold.loadout');assert.equal(source.v,1);
 assert.equal(Object.keys(source.entries).length,source.count);
 assert.deepEqual(source.ops,{},'This adopted export has no cultivation overrides; review new exports explicitly.');
 const get=id=>data.chess[id],checked=checkLoadout(source.entries,get);
 assert.ok(checked.ok,JSON.stringify(checked));
 const choices={};
 for(const base of Object.values(data.chess).filter(c=>c.visible&&!c.isGolden&&!c.isDiy&&!c.isHidden&&c.chessId===c.baseId).sort((a,b)=>a.chessId.localeCompare(b.chessId))){
  const elite=get(base.goldenId),opt=loadoutOptions(base,elite),n=resolveLoadout(checked.loadout,base,get),g=elite?resolveLoadout(checked.loadout,elite,get):null;
  choices[base.chessId]={name:base.name,skill:n.skillIndex,module:g?.moduleId??opt.defaultModule,
   skillName:base.skills?.find(s=>s.index===n.skillIndex)?.name??base.skill?.name,
   normal:n,elite:g,custom:Object.hasOwn(source.entries,base.chessId)};
 }
 assert.ok(Object.keys(choices).length>=source.count);
 const dataSha256=sha(data.chess),exportSha256=sha(source),fingerprint=sha({dataSha256,exportSha256,choices});
 return {id:`user-${fingerprint.slice(0,12)}`,fingerprint,dataSha256,exportSha256,source,
  checkedEntries:checked.loadout,choices,scope:'Fixed pre-match skills/modules/cultivation; placement changes position and facing only. Omitted entries retain this pinned game version defaults.'};
}
let active;
export function loadLockedLoadout(data,id=null){
 active??=freeze(buildLoadoutLock(data));
 if(id!=null)assert.equal(active.id,id,'Unknown loadout policy');
 return active;
}
export function assertScenarioLoadout(s,lock){
 if(s.loadoutPolicy!==undefined)assert.equal(s.loadoutPolicy,lock.id,'Scenario belongs to another loadout experiment.');
 if(s.ops!==undefined)assert.deepEqual(s.ops,lock.source.ops,'Cultivation is locked before the match.');
 if(s.loadout!==undefined){
  assert.ok(s.loadout&&typeof s.loadout==='object'&&!Array.isArray(s.loadout),'Loadout must be an entries map.');
  for(const [id,entry] of Object.entries(s.loadout)){
   const fixed=lock.choices[id];assert.ok(fixed,`Unsupported loadout override ${id}`);
   assert.ok(entry&&typeof entry==='object'&&!Array.isArray(entry));
   for(const [field,value] of Object.entries(entry)){
    assert.ok(field==='skill'||field==='module',`Unsupported loadout field ${field}`);
    assert.equal(value,fixed[field],`Locked loadout conflict: ${fixed.name} ${field}`);
   }
  }
 }
}
export function lockPlayerLoadout(ps,lock){
 assert.deepEqual(ps.loadout,lock.checkedEntries,'The server did not accept the complete user loadout.');
 assert.deepEqual(ps.ops,lock.source.ops);
 Object.defineProperties(ps,{
  loadout:{value:ps.loadout,writable:false,configurable:false},
  ops:{value:ps.ops,writable:false,configurable:false},
  setLoadout:{value:()=>{throw Error('Skills/modules are fixed before this placement task.');},writable:false,configurable:false},
 });
}
