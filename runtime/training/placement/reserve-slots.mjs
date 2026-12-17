// Replay the real hand and temporary reserve before evaluating a deployment.
// Summons generated while rebuilding operators can legally wait in TEMP.
export function placeInTemp(ps,piece){
  const slot=ps.temp.findIndex(p=>!p);
  if(slot<0)throw Error('Temporary reserve capacity exceeded during replay');
  ps.temp[slot]=piece;
}

export function makeRoomForReserve(e){
  if(!e.scenario?.humanState)return;
  const needed=e.bench.reduce((n,u)=>n+(u.reserveArea!=='temp'),0);
  let empty=e.ps.hand.filter(x=>!x).length;
  for(let i=0;i<e.ps.hand.length&&empty<needed;i++){
    if(e.ps.hand[i]?.kind!=='token')continue;
    placeInTemp(e.ps,e.ps.hand[i]);e.ps.hand[i]=null;empty++;
  }
}
