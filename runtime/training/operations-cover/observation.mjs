import {digest,pick,frozen,OperationsError} from './common.mjs';
import {verifyLoadout} from './catalog.mjs';
const bond=b=>pick(b,['id','bondId','name','count','tier','active','layers','off','harmony','thresholds','countsHand']);
const piece=p=>p?{...pick(p,['uid','id','kind','golden','tier','count','ownerUid','row','col','dir']),items:(p.items||[]).map(x=>pick(x,['uid','id']))}:null;
const slot=s=>s?pick(s,['kind','id','price','basePrice','sold','frozen']):null;
const mapEntries=m=>Object.fromEntries(Object.entries(m||{}).filter(([id,v])=>typeof id==='string'&&v&&typeof v==='object').map(([id,v])=>[id,pick(v,['skill','module'])]));
const card=x=>pick(x,['idx','id','kind','name','desc','price','tier','soldOut','golden','count','family','effectId','enemyKey','source']);
// The protocol sends hiddenBossId before the GUI reveals the hidden leader.
// Receiving a field is not player knowledge. The current visible enemy preview
// will disclose that leader when reached; no advance hidden ID enters policy.
function publicFrame(p){return{...pick(p,['phase','round','lastRound','stageId','modeId','difficulty','setupRevision','disabledBonds','drawnDisabledBonds','bannedChess','factions','bossId','bossRound','hiddenRound','deadline','paused','combatMode']),
 players:(p.players||[]).map(x=>({...pick(x,['playerId','seat','name','alive','lp','bandId','shopLevel','boardCount','ready','status','fieldId','pendingLp','uniteLeft']),bonds:(x.bonds||[]).map(bond)})),
 draft:p.draft?pick(p.draft,['order','turn','picks','skipsLeft','turnDeadline','untimed']):null,
 sp:p.sp?{...pick(p.sp,['family','name','eventId','order','turn','picks','taken','untimed']),cards:(p.sp.cards||[]).map(card)}:null};}
function threats(xs){const grouped=new Map();for(const x of xs||[]){if(typeof x.enemyKey!=='string')continue;const v=pick(x,['enemyKey','gate','fly','elite','boss','source','tag']),key=digest(v);if(!grouped.has(key))grouped.set(key,{...v,count:0});grouped.get(key).count+=Number.isFinite(x.count)?Math.max(1,x.count):1;}return[...grouped.values()].sort((a,b)=>digest(a).localeCompare(digest(b)));}
function privateFrame(p){return{...pick(p,['playerId','seat','alive','lp','funds','bandId','ready','canReady','deployCap','deployCount','standIns','diyBanned']),
 shop:p.shop?{...pick(p.shop,['level','maxLevel','upgradePrice','refreshPrice','freeRefreshes','frozen']),slots:(p.shop.slots||[]).map(slot),rewardOffer:p.shop.rewardOffer?{...pick(p.shop.rewardOffer,['tier','source','label','queued']),slots:(p.shop.rewardOffer.slots||[]).map(slot)}:null}:null,
 board:(p.board||[]).map(piece),hand:(p.hand||[]).map(piece),temp:(p.temp||[]).map(piece),bonds:(p.bonds||[]).map(bond),
 effects:(p.effects||[]).map(x=>pick(x,['id','name','desc','counter','iconKind','iconId'])),loadout:mapEntries(p.loadout),ops:Object.fromEntries(Object.entries(p.ops||{}).map(([id,x])=>[id,pick(x,['potential','cultivate'])])),
 diy:Object.fromEntries(Object.entries(p.diy||{}).map(([id,x])=>[id,pick(x,['charId','skillIndex','uniEquipId'])])),
 personalChoice:p.personalChoice?{...pick(p.personalChoice,['id','round','sourceItemId']),cards:(p.personalChoice.cards||[]).map(card)}:null,nextEnemies:threats(p.nextEnemies),stats:pick(p.stats||{},['dmgDealt','kills','leaks','gold','refreshes','merges'])};}
export function observeVisible({public:pub,private:own,scouts=[],publicStock=null},catalog,{playerId=own?.playerId}={}){
 if(!pub||!own||!playerId||own.playerId!==playerId)throw new OperationsError('INCOMPLETE_OBSERVATION','Need public frame and authenticated own private frame.');
 if(typeof pub.phase!=='string'||!Number.isInteger(pub.round)||!Number.isFinite(own.funds)||own.funds<0||!Array.isArray(own.board)||!Array.isArray(own.hand)||!Array.isArray(own.temp)||!own.shop||!Number.isInteger(own.shop.level))throw new OperationsError('INVALID_VISIBLE_STATE','Native observation lacks required visible phase/assets/funds/shop fields.');
 const pieces=[...own.board,...own.hand,...own.temp].filter(Boolean),uids=pieces.map(x=>x.uid);if(uids.some(x=>!Number.isInteger(x)||x<=0)||new Set(uids).size!==uids.length)throw new OperationsError('INVALID_ASSET_IDENTITIES');
 const p=publicFrame(pub),q=privateFrame(own),peers=new Set(p.players.filter(x=>x.playerId!==playerId).map(x=>x.playerId));
 const boards=scouts.filter(x=>x.prep===true&&x.round===p.round&&x.stageId===p.stageId).map(f=>({playerId:f.playerId,round:f.round,units:(f.units||[]).filter(u=>u.kind==='op'&&u.area==='board'&&peers.has(u.ownerId)&&u.ownerId===f.playerId).map(u=>pick(u,['uid','defId','ownerId','golden','tier','name']))})).filter(f=>peers.has(f.playerId));
 const out={kind:'stronghold.operations.observation',v:1,informationMode:'online-visible',versionFingerprint:catalog.versionFingerprint,loadout:verifyLoadout(q,catalog),public:p,own:q,scoutedBoards:boards,
  stockEstimate:publicStock?.kind==='exact-public'?{kind:'exact-public',remainingById:Object.fromEntries(Object.entries(publicStock.remainingById||{}).filter(([id,n])=>catalog.chess[id]&&Number.isFinite(n)&&n>=0)),source:'user-authorized-complete-public-card-pool',reason:'Complete remaining pool is public under the user\u2019s explicit rule; supplied by the authorized observation adapter.'}:{kind:'unknown',reason:'No complete public card-pool ledger was supplied to this observation adapter.'},
  visibilityProvenance:{public:'m.public',own:'authenticated m.private',scouts:'actually received PREP m.field board units only',threats:'m.private.nextEnemies aggregated; times and full wave deliberately excluded'},
  capabilities:{exactLegalActions:false,exactSaleQuotes:false,pendingFunds:false,fullWave:false,placementFeedback:false,publicRemainingPool:publicStock?.kind==='exact-public',publicTeammates:Math.min(3,peers.size)},
  uncertainties:['Opponent timeline and extra unite pressure are not proven by composition preview.','Native pool/price effects can reject locally plausible actions.']};
 out.observationId=digest(out);return frozen(out);
}
// Streaming frames are NEVER retained whole. Phase boundaries invalidate cached
// private/scout views; formal sync must deliver public followed by own private.
export function createVisibleStore(catalog,{playerId=null}={}){let pub=null,own=null,scouts=new Map(),serial=0,lastPublic=0,lastPrivate=0,context=null;
 return{setPlayerId(id){if(playerId&&id!==playerId)throw new OperationsError('IDENTITY_CHANGED');playerId=id;},
 ingest(m){serial++;if(m.t==='m.public'){const next=publicFrame(m),scope=digest(pick(next,['phase','round','stageId','setupRevision']));if(scope!==context){own=null;scouts.clear();context=scope;}pub=next;lastPublic=serial;}
 else if(m.t==='m.private'&&m.playerId===playerId){own=privateFrame(m);lastPrivate=serial;}
 else if(m.t==='m.field'&&m.prep===true&&pub?.phase==='PREP'){const owner=m.units?.find(u=>u.ownerId)?.ownerId;if(owner)scouts.set(owner,{prep:true,round:pub.round,stageId:m.stageId,playerId:owner,units:(m.units||[]).filter(u=>u.area==='board'&&u.kind==='op').map(u=>pick(u,['uid','defId','ownerId','golden','tier','name','kind','area']))});}},
 get serial(){return serial;},get lastPublic(){return lastPublic;},get lastPrivate(){return lastPrivate;},
 observation(){if(!pub||!own)throw new OperationsError('SYNC_REQUIRED','A coherent native public/private refresh is required.');return observeVisible({public:pub,private:own,scouts:[...scouts.values()]},catalog,{playerId});}};
}
