// Use the final published setup and the acting seat's own optional operators.
// Remaining shop copies, future draws and other players' private data are irrelevant.
export function opening(m,p,bands){
  const setup={
    disabledBonds:[...new Set([...m.disabledBonds,...m.gd.modeInactiveBonds])],
    bannedChess:[...m.bannedChess],
    factions:[...m.factions]
  };
  const chess=Object.create(null);
  for(const id of m.gd.visibleChess)chess[id]=p.gd.chess(id);
  for(const id of p.diyStock?.entries.keys()??[])chess[id]=p.gd.chess(id);
  return {setup,catalog:{chess,bands:Object.fromEntries([...bands].map(id=>[id,true]))}};
}

// Keep the original early mixed build: three steadfast and two deputy.
// Minimize board slots while counting each identity once and at most one
// harmony bonus to an already represented core bond.
export function inspectCover(m,{setup,catalog}){
  const gd=m.gd,off=gd.modeInactiveBonds,banned=new Set(setup.bannedChess);
  const goals=['steadShip','deputShip'];
  const states=new Map([['0,0,0',{counts:[0,0],harmony:false,names:[]}]]);
  const seen=new Set();
  for(const c of Object.values(catalog.chess)){
    const id=c.baseId||c.chessId;
    if(c.tier>2 || c.isGolden || c.isHidden || banned.has(id) || seen.has(id))continue;
    seen.add(id);
    const has=b=>!off.has(b) && c.bonds?.includes(b);
    if(!goals.some(has) && !has('maniShip'))continue;
    for(const s of [...states.values()]){
      if(s.names.length>=gd.deployCap)continue;
      const counts=s.counts.map((n,i)=>Math.min(3-i,n+Number(has(goals[i]))));
      const harmony=s.harmony || has('maniShip');
      const key=[...counts,Number(harmony)].join(',');
      if((states.get(key)?.names.length??Infinity)<=s.names.length+1)continue;
      states.set(key,{counts,harmony,names:[...s.names,c.name]});
    }
  }
  const witness=[...states.values()].find(s=>s.counts.every((n,i)=>
    n+Number(s.harmony && n>0 && gd.bond(goals[i])?.isCore)>=3-i
  ));
  return {feasible:!!witness,witness:witness?.names??[],reasons:witness?[]:['二本以内无法组成三坚守、二助力']};
}
