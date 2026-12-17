// Human-client placement execution. Every real move is one normal g.move;
// target layouts are never installed through a private board setter.
import assert from 'node:assert/strict';
import {shuffle} from '../operations-random/policy.mjs';
import {createHumanPlacementView} from '../operations-random/human-placement-view.mjs';
import {validateC2S} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
const dirs=['UP','RIGHT','DOWN','LEFT'];
const boardChess=ps=>[...ps.board.values()].filter(p=>p.kind==='chess');
const ownedChess=ps=>[...ps.board.values(),...ps.hand,...ps.temp].filter(p=>p?.kind==='chess');
export function createDeploymentController({observeFrames,send,clientData,rng,onAction=()=>{}}){
 const ps=createHumanPlacementView({observeFrames,clientData});
 function move(uid,key,dir='RIGHT') {const to=typeof key==='string'?{area:'board',row:+key.split(',')[0],col:+key.split(',')[1]}:key,proposal=ps.moveIntent(uid,to);assert.ok(proposal.gate.ok&&proposal.intent?.t==='g.move',JSON.stringify({uid,to,clientRefusal:proposal.gate}));const a={t:proposal.intent.t,...proposal.intent.fields,dir};assert.equal(validateC2S(a),null);const r=send(a);ps.refresh();onAction({action:a,result:r});assert.ok(!r?.error,JSON.stringify({a,r}));}
 const legal=p=>[...ps.deployMap().keys()].filter(k=>ps.legalTile(p,...k.split(',').map(Number)));
 function retireSummons(){
  ps.refresh();
  // Old-round summons are removed before any new operator search. Otherwise a
  // range-bound token can make an otherwise legal operator cycle an illegal
  // swap, or supply healing that is absent from intermediate search states.
  for(const [,p]of [...ps.board]){if(p.kind!=='token'||ps.find(p.uid)?.area!=='board')continue;
   const idx=ps.hand.findIndex(x=>!x),stack=[...ps.hand,...ps.temp].find(x=>x?.kind==='token'&&x.id===p.id&&x.ownerUid===p.ownerUid);
   if(idx>=0||stack){move(p.uid,{area:'hand',idx:Math.max(0,idx)});continue;}
   const owner=ps.find(p.ownerUid);assert.ok(owner?.area==='board','Deployed summon without deployed owner');
   const scratch=legal(owner.piece).find(k=>!ps.board.has(k));assert.ok(scratch,'No scratch tile for retiring old summons');move(p.ownerUid,scratch,owner.piece.dir||'RIGHT');
  }
  // With a full bench and no free overflow cell, moving the owner can
  // leave a token in place. A client swap withdraws the owner and its
  // summons without selling a chess or requiring a new storage slot.
  for(const token of [...ps.board.values()]){
   if(token.kind!=='token'||ps.find(token.uid)?.area!=='board')continue;
   const owner=ps.find(token.ownerUid);
   if(owner?.area!=='board')continue;
   const to={area:'board',row:owner.row,col:owner.col};
   const spare=[...ps.hand,...ps.temp].find(p=>p?.kind==='chess'&&ps.moveIntent(p.uid,to).gate.ok);
   if(spare)move(spare.uid,owner.key,owner.piece.dir||'RIGHT');
  }
  assert.ok([...ps.board.values()].every(p=>p.kind!=='token'),'Old summons still occupy the search board');
 }
 function fillBoard(){
  ps.refresh();
  for(const p of shuffle([...ps.hand,...ps.temp].filter(p=>p?.kind==='chess'),rng)){
   if(ps.deployCount>=ps.deployCap)break;
   const k=shuffle(legal(p).filter(k=>!ps.board.has(k)),rng)[0];if(k)move(p.uid,k,dirs[Math.floor(rng()*4)]);
  }
 }
 function releaseBenchSummons({relocate=false}={}){
  ps.refresh();if(ps.hand.some(x=>!x)&&!ps.temp.some(Boolean))return 0;
  let moved=0;
  // Temporary inventory parking, only when storage is actually blocked. Do not
  // invent token dismissal: the native client only permits deployment/withdrawal.
  // Multi-token stacks which cannot clear a slot stay untouched; in particular
  // Wang's one-piece deployment contract is never broken for storage.
  for(const token of [...ps.hand,...ps.temp].filter(p=>p?.kind==='token'&&(p.count||1)===1)){
   if(ps.hand.some(x=>!x))break;
   const owner=ps.find(token.ownerUid);if(owner?.area!=='board')continue;
   if([...ps.board.values()].some(p=>p.kind==='token'&&p.ownerUid===token.ownerUid))continue;
   const key=legal(token).find(k=>!ps.board.has(k)&&ps.moveIntent(token.uid,{area:'board',row:+k.split(',')[0],col:+k.split(',')[1]}).gate.ok);
   if(key){move(token.uid,key,'RIGHT');moved++;continue;}
   if(!relocate||!clientData.tokens[token.id]?.ownerRange)continue;
   // Plan both steps with the client's normal public placement checks.
   // Only commit when both cells are empty and the owner has no deployed summon.
   const frames=observeFrames();
   const to=k=>({area:'board',row:+k.split(',')[0],col:+k.split(',')[1]});
   for(const cell of legal(owner.piece)){
    if(ps.board.has(cell)||!ps.moveIntent(owner.piece.uid,to(cell)).gate.ok)continue;
    const board=frames.private.board.map(p=>p.uid===owner.piece.uid?{...p,row:to(cell).row,col:to(cell).col}:p);
    const view=createHumanPlacementView({clientData,observeFrames:()=>({...frames,private:{...frames.private,board}})});
    const free=[...view.deployMap().keys()].find(k=>!view.board.has(k)&&view.moveIntent(token.uid,to(k)).gate.ok);
    if(!free)continue;
    move(owner.piece.uid,cell,owner.piece.dir||'RIGHT');
    if(ps.moveIntent(token.uid,to(free)).gate.ok){move(token.uid,free,'RIGHT');moved++;}
    break;
   }
  }
  // The regular retireSummons pass still removes these BEFORE stage-1 search;
  // temporary summon healing is never offered as operator-placement safety.
  return moved;
 }
 function selectLineup(preferredUids=null){
  ps.refresh();
  const owned=ownedChess(ps),units=preferredUids===null?shuffle(owned,rng):preferredUids.map(uid=>owned.find(p=>p.uid===uid)).filter(Boolean),assigned=new Map(),pos=new Map();
  function augment(p,seen){for(const k of shuffle(legal(p),rng)){if(seen.has(k))continue;seen.add(k);const old=assigned.get(k);if(!old||augment(old,seen)){assigned.set(k,p);pos.set(p.uid,k);return true;}}return false;}
  const selected=[];for(const p of units){if(selected.length>=ps.deployCap)break;if(augment(p,new Set()))selected.push(p.uid);}
  return{uids:selected,initial:selected.map(uid=>({uid,key:pos.get(uid),dir:'RIGHT'})),owned:units.map(p=>p.uid),cap:ps.deployCap};
 }
 function applyOperators(layout){
  ps.refresh();
  const inventory=()=>({board:boardChess(ps).map(p=>p.uid),hand:ps.hand.map(p=>p&&[p.uid,p.kind]),temp:ps.temp.map(p=>p&&[p.uid,p.kind]),cap:ps.deployCap});
  const trace=process.env.TEMPO395_TRIAL?inventory():null;
  const wanted=new Set(layout.map(x=>x.uid));let steps=0;
  const excess=boardChess(ps).length-wanted.size;
  // Deploying a new operator can immediately grant a summon into the last
  // empty hand slot. Reserve the requested lineup reduction before the swaps.
  let withdrew=0;
  const freeHand=ps.hand.filter(p=>!p).length;
  const possibleGrants=excess>0?layout.reduce((sum,u)=>{
   const loc=ps.find(u.uid);
   return sum+(loc&&loc.area!=='board'?(clientData.chess[loc.piece.id]?.tokens?.length||0):0);
  },0):0;
  if(excess>0&&!ps.temp.some(Boolean)&&freeHand>=excess&&freeHand<excess+possibleGrants){
   for(const p of boardChess(ps)){
    if(withdrew===excess)break;
    if(wanted.has(p.uid))continue;
    const idx=ps.hand.findIndex(x=>!x);if(idx<0)break;
    move(p.uid,{area:'hand',idx});withdrew++;
   }
  }
  // First materialize the randomly selected roster. A hand-to-board swap needs
  // no free hand slot. Move an unwanted occupant to a legal scratch tile only
  // when its old tile cannot receive the incoming operator.
  for(const u of layout){let loc=ps.find(u.uid);if(loc?.area==='board')continue;
   const alternatives=[...ps.board].filter(([,p])=>p.kind==='chess'&&!wanted.has(p.uid)),incomingLegal=legal(loc.piece);
   const outgoing=alternatives.find(([k])=>incomingLegal.includes(k))||alternatives.find(([,p])=>legal(p).some(k=>!ps.board.has(k)&&incomingLegal.includes(k)));
   if(ps.deployCount<ps.deployCap&&(!withdrew||!outgoing)){const k=incomingLegal.find(k=>!ps.board.has(k));assert.ok(k,'No tile for selected operator');move(u.uid,k);continue;}
   assert.ok(outgoing,'No legal outgoing operator for lineup swap');
   let key=outgoing[0];if(!legal(loc.piece).includes(key)){key=legal(outgoing[1]).find(k=>!ps.board.has(k)&&legal(loc.piece).includes(k));assert.ok(key,'Cannot realize lineup exchange legally');move(outgoing[1].uid,key);}
   move(u.uid,key);
  }
  for(const [key,p]of [...ps.board])if(p.kind==='chess'&&!wanted.has(p.uid)){const idx=ps.hand.findIndex(x=>!x);assert.ok(idx>=0,'Bench capacity blocks lineup reduction'+(trace?' '+JSON.stringify({initial:trace,selected:[...wanted],after:inventory()}):''));move(p.uid,{area:'hand',idx});}
  // With the selected roster fixed, resolve empty destinations first. Cycles
  // use a spare legal tile, never a direct private board assignment.
  for(;steps<300;steps++){
   const pending=layout.filter(u=>ps.find(u.uid)?.key!==u.key);if(!pending.length)break;
   const free=pending.find(u=>!ps.board.has(u.key)||ps.board.get(u.key)?.kind==='token');if(free){move(free.uid,free.key,free.dir);continue;}
   const swap=pending.find(u=>{const [row,col]=u.key.split(',').map(Number);const proposal=ps.moveIntent(u.uid,{area:'board',row,col});return proposal.gate.ok&&proposal.gate.action==='swap';});if(swap){move(swap.uid,swap.key,swap.dir);continue;}
   const u=pending[0],loc=ps.find(u.uid),scratch=legal(loc.piece).find(k=>!ps.board.has(k)&&!layout.some(x=>x.key===k));assert.ok(scratch,'No legal scratch tile to resolve placement cycle');move(u.uid,scratch,u.dir);
  }
  assert.ok(steps<300,'Placement move bound reached');
  for(const u of layout)move(u.uid,u.key,u.dir);
  assert.deepEqual(boardChess(ps).map(x=>x.uid).sort((a,b)=>a-b),[...wanted].sort((a,b)=>a-b));
 }
 function applySummons(deployment,uids){
  ps.refresh();
  for(const a of deployment.summons||[]){if(!a.key)continue;const ownerUid=uids[a.owner],p=[...ps.hand,...ps.temp].find(p=>p?.kind==='token'&&p.ownerUid===ownerUid&&p.id===a.tokenId);if(!p)continue;move(p.uid,a.key,a.dir);}
 }
 return{retireSummons,fillBoard,releaseBenchSummons,selectLineup,applyOperators,applySummons,move};
}
