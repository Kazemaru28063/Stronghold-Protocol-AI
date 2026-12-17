// An opt-in continuation arm. Give operations one ordinary request only after the public contract has finished its purchases.
import {pieceBonds} from '../operations-alliance/membership.mjs';
export function remainingInvestorRequest(o,c,d,homeId){
 const {round}=o.public,own=o.own;
 if(round>=14||own.shop.rewardOffer||own.personalChoice||d.cards.some(v=>v.acquire!=='pair'&&v.urgency!=='after-search'))return null;
 const bond=id=>own.bonds.find(v=>(v.id??v.bondId)===id);
 const active=bond('investShip');
 if(active?.off||active?.active||active?.count!==2||(bond(homeId)?.tier??0)<2)return null;
 const assets=[...own.board,...own.hand].filter(p=>p?.kind==='chess');
 const names=new Set(assets.filter(p=>pieceBonds(p,c).includes('investShip')).map(p=>c.chess[p.id].canonicalFullName));
 if(names.size!==2)return null;
 const swire=assets.some(p=>c.chess[p.id]?.canonicalFullName==='琳琅诗怀雅');
 const candidates=own.shop.slots.flatMap((s,slot)=>{
  if(!s||s.sold||s.kind!=='chess'||s.price>own.funds-2)return [];
  const unit=c.chess[s.id];
  if(!unit?.bonds.includes('investShip')||names.has(unit.canonicalFullName))return [];
  return [{slot,id:s.id,price:s.price}];
 });
 if(!candidates.length||!swire)return null;
 return candidates.sort((a,b)=>a.price-b.price||a.slot-b.slot)[0];
}
export function requestVisible(d,slot,id,price){
 const request={id,chessId:id,price,slot,acquire:'use',purpose:'side-member',priority:100,urgency:'now',
  strategicUrgency:10,strategicValue:10,funding:'commitment',allowDeferredMerge:false};
 return {...d,cards:[request,...d.cards.filter(c=>c.slot!==slot)],purchaseSequence:[{slot,id,value:10,urgency:10},
  ...(d.purchaseSequence||[]).filter(c=>c.slot!==slot)]};
}
