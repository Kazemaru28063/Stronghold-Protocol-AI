import assert from 'node:assert/strict';

export function exchangeBossUnits(team,drops,adds){
 assert.equal(drops.length,adds.length);
 for(let k=0;k<drops.length;k++){
  const i=team.roster.findIndex(x=>x.uid===drops[k].uid),j=team.bench.findIndex(x=>x.uid===adds[k].uid);
  assert(i>=0&&j>=0);
  const reserveArea=team.bench[j].reserveArea;
  [team.roster[i],team.bench[j]]=[team.bench[j],team.roster[i]];
  delete team.roster[i].reserveArea;
  if(reserveArea)team.bench[j].reserveArea=reserveArea;
 }
}
