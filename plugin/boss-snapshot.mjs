// Own private data + the same public board/skill information exposed by scouting.
// No shop/hand/RNG from another seat and no live hidden boss wave.
const cultivationCache=new WeakMap();
function cultivationIds(data){let ids=cultivationCache.get(data);if(!ids){ids=new Set(Object.values(data.chess).filter(c=>c&&!c.isGolden&&!c.isDiy&&c.visible!==false&&!c.isHidden&&(!c.baseId||c.baseId===c.chessId)).map(c=>c.charId).filter(Boolean));for(const id of data.backups?.diy?.ownedPool||[])ids.add(id);cultivationCache.set(data,ids);}return ids;}
export function bossSnapshot(m,p){
 if(m.phase!=='PREP'||m.round<m.gd.bossRound)throw Error('Not BOSS preparation');
 const pub=m.publicView(),pv=p.privateView(),hidden=m.round>=m.gd.hiddenRound;
 const boss=hidden?Object.values(m.data.bosses).find(b=>b.hidden&&pv.nextEnemies?.some(e=>e.enemyKey===b.enemyKey)):m.data.bosses[pub.bossId];
 if(!boss)throw Error('Current BOSS has not been publicly revealed');
 const group=m.bossGroupOf(p),ids=group?.players||[p.playerId];
 const team=ids.map(id=>{
  const owner=m.players.get(id),view=pub.players.find(x=>x.playerId===id),publicUnits=m._prepBoardUnits(owner),units=publicUnits.filter(u=>u.kind==='op');
  const entries={},ops={},publicDiy={};for(const u of units){const r=owner.gd.chess(u.defId),base=r&&owner.gd.chess(r.baseId||r.chessId);if(r?.charId){if(!r.isDiy&&base?.visible!==false&&!base?.isHidden&&Number.isInteger(u.skillIndex))entries[r.baseId]={...entries[r.baseId],skill:u.skillIndex,...(u.moduleId?{module:u.moduleId}:{})};if(cultivationIds(m.data).has(r.charId))ops[r.charId]={potential:u.potential??6,cultivate:u.cultivate??3};if(u.diy)publicDiy[r.baseId]=u.diy;}}
  const own=id===p.playerId,raw=own?[...pv.board,...pv.hand,...pv.temp].filter(u=>u?.kind==='chess'):[];
  const convert=u=>({uid:u.uid,id:u.id,name:owner.gd.chess(u.id)?.name,items:(u.items||[]).map(x=>x.id)});
  return {id,stageId:m.stageId,modeId:m.modeId,round:m.round,lp:view.lp,bandId:view.bandId,shopLevel:view.shopLevel,deployCap:own?p.deployCap:8,
   layers:own?{...p.layers}:Object.fromEntries((view.bonds||[]).map(b=>[b.id||b.bondId,b.layers||0])),disabledBonds:[...m.disabledBonds],
   roster:own?pv.board.filter(u=>u.kind==='chess').map(convert):units.map(u=>({uid:u.uid,id:u.defId,name:u.name,items:u.items||[]})),
   bench:own?raw.filter(u=>!pv.board.some(b=>b.uid===u.uid)).map(convert):[],
   snapshotLoadout:{kind:'stronghold.loadout',v:1,count:Object.keys(own?p.loadout:entries).length,entries:own?p.loadout:entries,ops:own?p.ops:ops},
   ...(own?{bountyCards:p.bounties.map(b=>b.card.effectId),roundStats:{...p.round},funds:p.funds,humanState:{effects:structuredClone(p.effects),deviceOverrides:structuredClone(p.deviceOverrides||{}),tileOverrides:structuredClone(p.tileOverrides||{}),standIns:p.standIns,diy:p.diy}}:{humanState:{diy:publicDiy}}),
   publicSummons:publicUnits.filter(u=>u.kind==='token'&&u.uid>0).map(u=>({tokenId:u.defId,key:u.y+','+u.x,dir:u.dir||'RIGHT',owner:own?units.findIndex(op=>op.uid===pv.board.find(t=>t.uid===u.uid)?.ownerUid):null})),
   publicDeployment:{kind:'stronghold.prep-placement',v:2,operators:(own?pv.board.filter(u=>u.kind==='chess').map(x=>units.find(u=>u.uid===x.uid)):units).map(u=>({key:u.y+','+u.x,dir:u.dir||'RIGHT'})),summons:[]}};
 });
 return {seat:ids.indexOf(p.playerId),args:{id:`live-boss-${m.roomCode}-${m.round}-${p.playerId}`,bossId:boss.bossId,kind:hidden?'hidden':'boss',modeId:m.modeId,stageId:m.stageId,team,waveSeed:731993},boundary:'Current public BOSS template; public partner board only, partner reserves/hidden effects not modelled.'};
}
