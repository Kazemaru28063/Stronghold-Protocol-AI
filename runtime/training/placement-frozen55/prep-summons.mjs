// Public prep actions only. Never creates battle tokens or schedules combat actions.
import assert from 'node:assert/strict';
export const placementPolicy='prep-summons-v2';
export const deploymentKind='stronghold.prep-placement';
const directions=['UP','RIGHT','DOWN','LEFT'];
const slotKey=s=>`${s.owner}:${s.tokenId}:${s.slot}`;

export function operatorLayout(layout){
  if(Array.isArray(layout))return layout; // Explicit historical operators-only action.
  assert.ok(layout&&layout.kind===deploymentKind&&layout.v===2,'Unknown placement action');
  assert.ok(Array.isArray(layout.operators)&&Array.isArray(layout.summons),'Missing operators/summons');
  return layout.operators;
}

// Call after all operators are placed. The actual cards granted by the server,
// including stacks and duplicate owners, are the authority for available actions.
export function summonSlots(e){
  const all=[...e.ps.hand,...e.ps.temp,...e.ps.board.values()].filter(p=>p?.kind==='token');
  const slots=[];
  for(let owner=0;owner<e.pieces.length;owner++){
    const piece=e.pieces[owner],counts=new Map();
    for(const t of all.filter(t=>t.ownerUid===piece.uid))counts.set(t.id,(counts.get(t.id)||0)+(t.count||1));
    for(const [tokenId,count] of [...counts].sort(([a],[b])=>a.localeCompare(b))){
      const rec=e.ps.gd.token(tokenId);
      for(let slot=0;slot<count;slot++)slots.push({owner,tokenId,slot,name:rec?.name||tokenId,
        ownerName:e.ps.gd.chess(piece.id)?.name,position:rec?.position,
        ownerRange:!!rec?.ownerRange,ownerRangeOutside:!!rec?.ownerRangeOutside});
    }
  }
  return slots;
}

export function summonCard(e,action){
  const owner=e.pieces[action.owner];
  return owner&&[...e.ps.hand,...e.ps.temp].find(p=>p?.kind==='token'&&p.ownerUid===owner.uid&&p.id===action.tokenId);
}

// Occupancy is conditional on earlier token placements. Owner direction/range is
// resolved by the game's own _legal, including fixed adjacent/outside rules.
export function legalSummonChoices(e,slot){
  const piece=summonCard(e,slot);if(!piece)return [];
  return [...e.ps.deployMap()].flatMap(([key])=>{
    const [row,col]=key.split(',').map(Number);
    return !e.ps.board.has(key)&&e.ps._legal(piece,row,col)?directions.map(dir=>({key,dir})):[];
  });
}

export function placeSummon(e,action){
  assert.ok(action.key===null||typeof action.key==='string','Summon key must be a tile or explicit null');
  assert.ok(directions.includes(action.dir),'Invalid summon facing');
  if(action.key===null)return;
  const piece=summonCard(e,action);assert.ok(piece,'Summon unavailable under locked loadout/count');
  assert.ok(!e.ps.board.has(action.key),'Summon tile occupied');
  const [row,col]=action.key.split(',').map(Number);
  assert.equal(`${row},${col}`,action.key,'Invalid tile key');
  const result=e.ps.move(piece.uid,{area:'board',row,col},action.dir);
  assert.ok(result.ok,JSON.stringify({action,result}));
}

export function applySummons(e,actions){
  const expected=summonSlots(e),byId=new Map(expected.map(x=>[slotKey(x),x]));
  assert.equal(actions.length,expected.length,'Every available summon needs a tile or explicit null');
  const seen=new Set();
  // Validate the manifest before mutating the board. A serialized list's order
  // is not a hidden deploy-order action: execution always uses canonical slots.
  const ordered=new Map();
  for(const a of actions){
    assert.ok(Number.isInteger(a.owner)&&Number.isInteger(a.slot),'Invalid summon identity');
    const id=slotKey(a);assert.ok(byId.has(id)&&!seen.has(id),'Unknown/duplicate summon slot');
    seen.add(id);ordered.set(id,a);
  }
  for(const x of expected)placeSummon(e,ordered.get(slotKey(x)));
  assert.equal(e.ps.deployCount,e.pieces.length,'Summons must not consume operator capacity');
  assert.equal(e.ps.board.size,e.pieces.length+actions.filter(x=>x.key!==null).length);
}

export function deploymentSignature(layout){
  const ops=operatorLayout(layout).map(x=>`${x.key}:${x.dir}`).join('|');
  if(Array.isArray(layout))return ops;
  const tokens=layout.summons.map(s=>[slotKey(s),`${s.key??'reserve'}:${s.dir}`])
    .sort(([a],[b])=>a.localeCompare(b)).map(([id,pos])=>`${id}=${pos}`).join('|');
  return `${placementPolicy};${layout.loadoutPolicy};${ops};${tokens}`;
}
