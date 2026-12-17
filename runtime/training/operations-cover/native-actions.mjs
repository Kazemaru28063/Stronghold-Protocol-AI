import {C2S,validateC2S} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/protocol.js';
import {assets} from './identity.mjs';import {OperationsError,pick} from './common.mjs';
export const OPERATIONS_ACTIONS=new Set(['g.buy','g.sell','g.refresh','g.freeze','g.levelUp','g.reward','g.equip','g.art','g.destroy','g.band','g.bandSkip','g.choice']);
export function cleanAction(a){if(!OPERATIONS_ACTIONS.has(a?.t))throw new OperationsError('ACTION_NOT_OWNED','Placement/ready/room/loadout actions are outside this operations controller.');const keys=Object.keys(C2S[a.t]).filter(k=>!k.startsWith('$'));const out={t:a.t,...pick(a,keys)};const bad=validateC2S(out);if(bad)throw new OperationsError('BAD_MSG',bad);return out;}
export function checkAction(o,raw,c){
 let a;try{a=cleanAction(raw);}catch(e){return{plausible:false,reason:e.code||e.message};}
 const fail=reason=>({plausible:false,reason}),yes=()=>({plausible:true,action:a,authority:'native-server-final',uncertainties:['Hidden availability or effect constraints may still reject this action.']}),ps=o.own,p=o.public,all=assets(o),get=uid=>all.find(x=>x.uid===uid),free=ps.hand.filter(x=>!x).length;
 if(!ps.alive)return fail('ELIMINATED');
 if(a.t==='g.band'||a.t==='g.bandSkip'){
  if(p.phase!=='BAND_DRAFT'||p.draft?.turn!==ps.playerId||p.draft?.picks?.[ps.playerId])return fail('NOT_DRAFT_TURN');
  if(a.t==='g.bandSkip')return p.draft.skipsLeft?.[ps.playerId]>0?yes():fail('NO_SKIPS');
  const b=c.bands[a.bandId];if(!b||Object.values(p.draft.picks||{}).includes(a.bandId))return fail('BAND_UNAVAILABLE');
  if(b.modeTypeList?.length&&!b.modeTypeList.includes(p.modeId?.startsWith('mode_single')?'SINGLE':'MULTI'))return fail('BAND_MODE_MISMATCH');return yes();
 }
 if(a.t==='g.choice'&&a.choiceId===undefined){if(p.phase!=='SP_DRAFT'||p.sp?.turn!==ps.playerId)return fail('NOT_CHOICE_TURN');const v=p.sp.cards.find(x=>x.idx===a.idx);return v&&!v.soldOut&&p.sp.taken?.[a.idx]==null?yes():fail('CHOICE_UNAVAILABLE');}
 if(p.phase!=='PREP'||ps.ready)return fail('WRONG_PHASE');
 if(a.t==='g.choice')return ps.personalChoice?.id===a.choiceId&&ps.personalChoice.cards[a.idx]?yes():fail('STALE_CHOICE');
 if(a.t==='g.buy'||a.t==='g.reward'){
  const s=a.t==='g.buy'?ps.shop?.slots?.[a.slot]:ps.shop?.rewardOffer?.slots?.[a.idx];if(!s||s.sold)return fail('SLOT_UNAVAILABLE');if(!Number.isFinite(s.price)||s.price<0)return fail('UNKNOWN_QUOTE');if(s.price>ps.funds)return fail('NO_FUNDS');if(!free)return fail('HAND_FULL');if(a.t==='g.buy'&&s.kind==='chess'&&o.stockEstimate?.kind==='exact-public'&&o.stockEstimate.remainingById[c.chess[s.id]?.baseId]===0)return fail('PUBLIC_POOL_SOLD_OUT');return yes();
 }
 if(a.t==='g.refresh')return Number.isFinite(ps.shop.refreshPrice)&&ps.shop.refreshPrice<=ps.funds?yes():fail('NO_FUNDS_OR_QUOTE');
 // Native freeze is a PREP toggle, including an empty shop. Whether freezing
 // is useful is a policy question, not an invented protocol restriction.
 if(a.t==='g.freeze')return yes();
 if(a.t==='g.levelUp')return ps.shop.level<ps.shop.maxLevel&&Number.isFinite(ps.shop.upgradePrice)&&ps.shop.upgradePrice<=ps.funds?yes():fail('LEVEL_OR_FUNDS');
 if(a.t==='g.sell'){const v=get(a.uid);if(v?.kind!=='chess')return fail('SELL_CHESS_ONLY');const freedTokens=all.filter(x=>['hand','temp'].includes(x.zone)&&x.kind==='token'&&x.ownerUid===v.uid).length;const space=free+ps.temp.filter(x=>!x).length+freedTokens+(v.zone==='hand'||v.zone==='temp'?1:0);return(v.items?.length||0)<=space?yes():fail('EQUIPMENT_RETURN_SPACE');}
 if(a.t==='g.destroy'){const v=get(a.uid);return v?.kind==='item'&&['hand','temp'].includes(v.zone)?yes():fail('DESTROY_LOOSE_ITEM_ONLY');}
 if(a.t==='g.equip'){const it=get(a.itemUid),t=get(a.targetUid),r=c.items[it?.id];if(it?.kind!=='item'||!['hand','temp'].includes(it.zone)||t?.kind!=='chess'||r?.itemType!=='EQUIP')return fail('EQUIP_TARGET');if(a.replaceUid!=null&&!t.items.some(x=>x.uid===a.replaceUid))return fail('REPLACE_TARGET');return yes();}
 if(a.t==='g.art'){const it=get(a.itemUid),r=c.items[it?.id];if(it?.kind!=='item'||!['hand','temp'].includes(it.zone)||r?.id!=='chess_item_6_02_m')return fail('UNAUDITED_ART');if(!ps.board.some(x=>x?.kind==='chess'&&x.row===a.row&&x.col===a.col))return fail('COPY_REQUIRES_OBSERVED_TARGET');return yes();}
 return fail('UNSUPPORTED');
}
