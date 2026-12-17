// An orthogonal target/reward dimension. Ordinary enemy threat calculations
// still include these enemies; this does not turn a bounty into another wave type.
import {data} from './environment.mjs';
import {canAttackCell} from './combat-geometry.mjs';
import {trainingEnemyFacts,trainingPower} from './training-types.mjs';
import {phaseAt} from './kit-timing.mjs';
const targetRoutes=new WeakMap();
export function bountyField(p,fp,layout,profiles,roles){
 const cards=p.s.bountyRequirements||(p.s.bountyCards||[]).map(id=>data.choices.cards.bounty.find(c=>c.effectId===(id.effectId||id))).filter(Boolean),targets=[],cells=[];let value=0;
 for(const [ri,rt]of p.model.routes.entries())for(const e of rt.enemies||[]){
  if(!(e.bountyId||e.bounty||e.tag==='bounty'))continue;
  const def=data.enemies[e.key],facts=trainingEnemyFacts(e.key),perfectCards=cards.filter(c=>c.enemyKey===e.key&&c.payout==='perfect'),payout=e.bounty?.coins>0?'kill':perfectCards.length?'perfect':'unknown',coins=payout==='kill'?e.bounty.coins:perfectCards.reduce((n,c)=>n+c.coin,0);
  let one=targetRoutes.get(e);if(!one){one={...rt,enemies:[e],n:e.n,hp:e.hp};targetRoutes.set(e,one);}
  const childKey=def.talents?.bbStr?.['DeadSpawn.enemy_key'],children=childKey?[{key:childKey,name:data.enemies[childKey]?.name||childKey,count:Math.max(1,def.talents.bb['DeadSpawn.cnt']||1),variable:!!def.talents.bb['DeadSpawn.cnt_add'],hitCount:trainingEnemyFacts(childKey).hitCount,inheritsBounty:false,leakCost:'separately native-counted'}]:[];
  let work=0;
  for(const [k,key]of rt.tiles.entries()){
   const at=e.firstSpawn+k*rt.tileTime;let damage=0;
   for(let i=0;i<profiles.length;i++)if(layout[i]&&!roles[i].mobile){const r=profiles[i],on=phaseAt(r,at);damage+=(canAttackCell(r,one,key)?trainingPower(fp.sources[i],r,one,false,{excludeChildren:true})*(1-on):0)+(canAttackCell(r,one,key,{skill:true})?trainingPower(fp.sources[i],r,one,true,{excludeChildren:true})*on:0);}
   work+=damage*rt.tileTime;cells.push({key,route:ri,target:targets.length,damage,air:!!rt.fly});
  }
  const lifecycle=e.nativeKit?.interceptsKnockout?'knockout-intercept':'ordinary-removal',coverageFraction=Math.min(1,work/Math.max(1,e.hp));
  // Coverage is not a kill probability. Multi-form payouts have no one-bar
  // surrogate reward; only native final removal may award their coins.
  const reward=payout==='kill'&&lifecycle==='ordinary-removal'?coins*e.n*coverageFraction:0;value+=reward*(p.s.weights?.bounty??5);
  targets.push({bountyId:e.bountyId,enemy:e.key,name:def.name,route:ri,count:e.n,spawnAt:e.firstSpawn,payout,coins,coverageFraction,lifecycle,
   payoffAt:payout==='perfect'?'zero leaks in own complete battle':'final killed removal of bounty body',children,
   threat:{hp:e.hp,atk:e.atk,damageType:e.stats.dmgType,interval:e.stats.bat,range:e.nativeKit?.rangeRadius??e.stats.rangeRadius,air:e.initialAir,hovering:e.hovering,blockWeight:e.blockWeight,unblockable:e.unblockable,immune:e.immune,statusResistance:e.statusResistance,traits:facts,nativeKit:e.nativeKit},
   rewardCaveat:children.length?'Body kill pays; descendants carry no bounty and may still leak.':lifecycle==='knockout-intercept'?'A knockdown may switch phase without paying. Exact phases and payout are native-engine owned.':payout==='perfect'?'Clearing this target alone does not pay: the whole own battle must be perfect.':null});
 }
 return {cards:cards.map(c=>({id:c.effectId,name:c.name,enemy:c.enemyKey,count:c.count,coins:c.coin,payout:c.payout})),targets,cells,value,
  limitation:'Separate bounty identity, threat and payout contracts. Coverage is rough guidance, not a kill probability; children and intercepted knockdowns are not extra paid kills. Native simulation determines exact rewards, remaining forms and descendant leaks.'};
}
