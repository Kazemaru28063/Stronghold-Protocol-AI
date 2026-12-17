import {assets} from '../identity.mjs';
import {teamPreferences} from '../team-preferences.mjs';

// A preference over the proposed field roster, not a certification of combat
// strength. Bench bodies never satisfy these goals. Pick a single offensive
// branch before comparing purchases, so alternatives share the same objective.
export function compositionPlan(o,c,profile={}){
 if(profile.composition)return profile.composition;
 const owned=assets(o).filter(p=>p.kind==='chess'),prefs=teamPreferences(o,c);
 const live=id=>!o.public.disabledBonds?.includes(id);
 const possible=id=>new Set(Object.values(c.chess).filter(r=>!r.isGolden&&r.visible!==false&&r.bonds?.includes(id)&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)).map(r=>r.canonicalFullName)).size;
 const choices=['preciShip','arcaneShip'].map(id=>{
  const names=new Map();for(const p of owned){const r=c.chess[p.id];if(r?.bonds?.includes(id))names.set(r.canonicalFullName,Math.max(names.get(r.canonicalFullName)||0,r.isGolden?1.7:1));}
  const competition=prefs.reduce((n,p)=>n+(p.core[id]||p.accessory[id]||0),0);
  const enemies=o.own.nextEnemies||[],total=enemies.reduce((s,e)=>s+e.count,0)||1;
  const air=enemies.reduce((s,e)=>s+(e.fly?e.count:0),0)/total;
  const armor=enemies.reduce((s,e)=>s+e.count*Math.min(1,(c.enemies[e.enemyKey]?.stats?.def||0)/700),0)/total;
  const current=o.own.bonds.find(b=>(b.bondId||b.id)===id),layers=current?.layers||0;
  const committed=current?.count>=2&&layers>=2;
  return{id,available:live(id)&&possible(id)>=2,ownedNames:[...names.keys()],ownedQuality:[...names.values()].reduce((a,b)=>a+b,0),competition,committed,layers,environment:id==='preciShip'?air:armor};
 });
 for(const x of choices)x.value=x.available?x.ownedQuality*1.5-x.competition*3+x.environment+(x.committed?5+Math.min(6,x.layers*.1):0): -1e6;
 choices.sort((a,b)=>b.value-a.value);
 const offense=choices[0].available?choices[0].id:null,pressure=!!profile.repairSearch;
 return{offense,mode:pressure?'repair':'develop',targets:{steadShip:live('steadShip')?Math.min(3,possible('steadShip')):0,deputShip:live('deputShip')?Math.min(pressure?2:3,possible('deputShip')):0,...(offense?{[offense]:pressure?3:2}:{})},alternatives:choices,
  reason:pressure?'上战漏怪，保住已开的盟约；比较三坚守和所选输出升级，第三坚守留作变阵':'场上至少开二坚守二助力；三坚守高优先，能承压则比较三助力发育',evidence:'visible-preference-not-guaranteed-zero-leak'};
}

export function ownedGuardNames(o,c){return new Set(assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.bonds.includes('steadShip')).map(p=>c.chess[p.id].canonicalFullName));}
export function preservesGuardOption(before,after,c){
 if(before.public.disabledBonds?.includes('steadShip'))return true;
 return ownedGuardNames(after,c).size>=Math.min(3,ownedGuardNames(before,c).size);
}
export function preservesPlannedActivations(before,after,c,plan){
 for(const [id,target] of Object.entries(plan?.targets||{})){
  if(!target||before.public.disabledBonds?.includes(id))continue;
  const count=o=>new Set(assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]?.bonds.includes(id)).map(p=>c.chess[p.id].canonicalFullName)).size;
  if(count(before)>=2&&count(after)<2)return false;
 }
 return true;
}
// Always retain the third distinct guard once obtained, even before the rest
// of the roster is complete. Other options wait for an established backbone.
export function reserveOptions(o,c,a){
 const selected=new Set(a.selectedUids),field=assets(o).filter(p=>selected.has(p.uid));
 const chosen=a.composition.offense,groups=new Map(),count=id=>a.counts[id]?.count||0;
 const flexible=count('steadShip')>=2&&count('deputShip')>=2&&(!chosen||count(chosen)>=2)&&a.roles.length>=7&&!a.unmetNeeds.some(x=>!x.id.startsWith('bond:'));
 for(const p of assets(o)){
  const r=c.chess[p.id];if(p.kind!=='chess'||!r||selected.has(p.uid))continue;
  if(field.some(q=>c.chess[q.id]?.canonicalFullName===r.canonicalFullName))continue;
  const thirdGuard=a.composition.targets.steadShip&&count('steadShip')===2&&r.bonds.includes('steadShip');
  const kind=thirdGuard?'guard-third':flexible&&r.bonds.includes('deputShip')?'helper-alternative':flexible&&chosen&&r.bonds.includes(chosen)?'offense-alternative':null;
  if(!kind)continue;
  const rank=(r.isGolden?4:0)+r.tier*.5+(r.dmgType==='heal'?1:0);
  if(!groups.has(kind)||rank>groups.get(kind).rank)groups.set(kind,{uid:p.uid,name:r.canonicalFullName,kind,rank,reason:thirdGuard?'三坚守变阵底线：未上场也保留第三个不同名成员':'保留同一路线的第三人或同职替换；当前不计上场战力'});
 }
 return[...groups.values()];
}

export function compositionScore(counts,plan){
 const n=id=>counts[id]?.disabled?0:counts[id]?.count||0;
 const take=(id,values)=>plan.targets[id]?values[Math.min(values.length-1,n(id))]:0;
 return take('steadShip',[0,1.8,4.2,12])+take('deputShip',plan.mode==='repair'?[0,1.8,5,5.7]:[0,1.8,5,8])+(plan.offense?take(plan.offense,plan.mechanicalBonds?[0,.4,1.5,1.5]:plan.mode==='repair'?[0,.8,3.8,8.5]:[0,.8,3.8,5]):0);
}

export function compositionReadiness(a){
 const count=id=>a.counts?.[id]?.disabled?0:a.counts?.[id]?.count||0;
 const p=a.composition,guard=p?.targets.steadShip||0,offense=p?.offense;
 const backbone=(guard===0||count('steadShip')>=Math.min(2,guard))&&(p?.targets.deputShip===0||count('deputShip')>=2);
 const guardOption=guard<3||count('steadShip')>=3||a.reserveOptions?.some(x=>x.kind==='guard-third');
 const output=!offense||count(offense)>=2;
 const rolesReady=!(a.unmetNeeds||[]).some(n=>!n.id.startsWith('bond:'));
 const complete=backbone&&guardOption&&output&&rolesReady&&a.roles.length>=7;
 return{backbone,output,rolesReady,complete,allElite:complete&&a.roles.every(r=>r.elite),status:'field-roster-structure-only-not-combat-proof'};
}
