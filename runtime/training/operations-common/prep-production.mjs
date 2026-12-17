// Strategy-private reward timing. A round's completed purchases/spending/
// refreshes belong to its pending prep settlement, never to later rounds.
// Continued production needs a later resource estimate; no fictitious three
// purchases / twelve coins are inserted here. This is not a combat forecast.
export function pendingCountedProduction(g,{gained=0,spent=0,refreshed=0}={}){
 if(g.eventType!=='SERVER_PREP_FIN')return null;
 const b=g.bb||{},n=(x,d=0)=>Number.isFinite(Number(x))?Number(x):d;
 const integer=x=>Math.max(0,Math.trunc(n(x)));
 if(g.effectKey==='SERVER_ADD_BOND_METHOD'&&g.bbStr?.add_method==='round_gain_char')return integer(gained)*n(b.multi,1);
 if(g.effectKey==='SERVER_ADD_BOND_ROUND_COIN_COST')return Math.floor(integer(spent)/Math.max(1,n(b.count,1)))*n(b.layer);
 if(g.effectKey==='SERVER_ADD_REFRESH_CNT_MULTIPLIER_BOND_LAYER'){
  const amount=integer(refreshed)*n(b.multiplier),cap=n(b.max_layer);
  return cap>0?Math.min(cap,amount):amount;
 }
 return null;
}
