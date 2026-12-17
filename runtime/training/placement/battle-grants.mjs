import {data} from './environment.mjs';
// Mirrors the native pre-deployment ADD_BOND grant targets and per-unit ID
// deduplication. These are granted battle traits, not immediate layer gains.
export function battleGrantRelations(p,layout){
 const owned=p.gs.map(gs=>new Set(gs.filter(g=>g.eventType==='IN_BATTLE').map(g=>g.garrisonId))),out=[];
 const installationOrder=p.recs.map((_,i)=>i).sort((a,b)=>Number(layout[b].key.split(',')[0])-Number(layout[a].key.split(',')[0])||Number(layout[a].key.split(',')[1])-Number(layout[b].key.split(',')[1]));
 for(const i of installationOrder)for(const g of p.gs[i]){
  const child=data.garrisons[g.bbStr?.give_garrison_id];if(g.eventType!=='IN_BATTLE'||g.effectKey!=='ADD_BOND'||child?.eventType!=='IN_BATTLE')continue;
  const need=g.bbStr.check_bond_id,okay=j=>j>=0&&(!need||p.bonds[j].includes(need)),desc=g.desc||'';let targets=[];
  if(desc.includes('所有'))targets=p.recs.map((_,j)=>j).filter(okay);
  else if(desc.includes('同一行最右边')){const row=layout[i].key.split(',')[0],js=layout.flatMap((x,j)=>x.key.split(',')[0]===row?[j]:[]).sort((a,b)=>Number(layout[b].key.split(',')[1])-Number(layout[a].key.split(',')[1]));if(okay(js[0]??-1))targets=[js[0]];}
  else{if(desc.includes('自身和身前')&&okay(i))targets.push(i);const j=p.neighbor(layout,i);if(okay(j))targets.push(j);}
  for(const j of targets){if(owned[j].has(child.garrisonId))continue;owned[j].add(child.garrisonId);out.push({source:i,target:j,type:'battleGrant',event:'IN_BATTLE',valid:true,giverGarrisonId:g.garrisonId,givenGarrisonId:child.garrisonId,front:!desc.includes('所有')&&!desc.includes('同一行最右边')&&j!==i,description:desc,givenDescription:child.desc,cap:child.bb?.max_add_count_per_battle||null});}
 }return out.sort((a,b)=>a.source-b.source||p.gs[a.source].findIndex(g=>g.garrisonId===a.giverGarrisonId)-p.gs[b.source].findIndex(g=>g.garrisonId===b.giverGarrisonId)||(a.description.includes('自身和身前')&&a.target===a.source?-1:a.target)-(b.description.includes('自身和身前')&&b.target===b.source?-1:b.target));
}
export function grantedAmplifierRelations(p,layout,grants=battleGrantRelations(p,layout)){
 const existing=p.summary(layout).relations,out=[];
 const eligible=(g,j)=>g?.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND'&&(g.bbStr?.bond_type==='bond_self'?p.bonds[j].some(b=>p.active.includes(b)):g.bbStr?.bond_type==='bond_actived_maxstack'?p.active.length>0:String(g.bbStr?.bond_id||'').split(',').map(x=>x.trim()).some(b=>p.active.includes(b)));
 for(let i=0;i<p.gs.length;i++)for(const g of p.gs[i].filter(g=>g.effectKey==='act1autochess_gar_event_addition_cnt')){const j=p.neighbor(layout,i);if(j<0||existing.some(e=>e.type==='battleAmplifier'&&e.source===i&&e.target===j))continue;if(grants.some(e=>e.target===j&&eligible(data.garrisons[e.givenGarrisonId],j)))out.push({source:i,target:j,type:'battleAmplifier',event:'IN_BATTLE',extra:g.bb.extra_cnt||1,stackKey:j+':'+g.garrisonId,granted:true,valid:true,detail:g.desc+'；目标持有开战时授予的战斗叠层特质。实际触发时追加层数，不能当作开场直接获得。'});}
 return out;
}
// Event estimates and relationship display use the same native trait IDs.
// Different freeze traits coexist; equal granted IDs do not stack.
export function effectiveBattleTraits(p,layout,{includeAmplifiers=true}={}){
 const grants=battleGrantRelations(p,layout),traits=p.gs.map(gs=>gs.slice());
 for(const edge of grants){const child=data.garrisons[edge.givenGarrisonId];
  if(child&&!traits[edge.target].some(g=>g.garrisonId===child.garrisonId))traits[edge.target].push(child);
 }
 return {traits,grants,amplifiers:includeAmplifiers?grantedAmplifierRelations(p,layout,grants):[]};
}
