// Input boundary. All callers (offline and live) share the same projection.
// Never accept schedules, RNG states, or previous answers as a preview.
import {context}from'../../placement-iteration133/context.mjs';
import {projectBossSeat}from'../../placement/boss-geometry.mjs';
import {completeDeployment}from'../../placement/deployment.mjs';
import {swallowingTree}from'../../placement/placement-doctrine.mjs';
import {withFieldEconomy}from'../../placement/field-score.mjs';
import {publicFieldFight,publicPlan378,publicBoss378}from'../../placement/public-study378.mjs';
import {visibleWave}from'../../value389/overnight455/visible-wave.mjs';
import {lookup}from'../visible-lookup.mjs';
import assert from'node:assert/strict';
export function strip(preview=[]){
 return preview.map(({enemyKey,count,gate,fly,elite,boss,source,tag})=>({enemyKey,count,gate,fly:!!fly,elite:!!elite,boss:!!boss,source,tag}))
 .sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)))
}
export function template({bossId=null,modeId,round,factions,preview=[]}){
 const args={modeId,round,bossId,factions,preview:strip(preview)};
 return (bossId?null:lookup(args))||visibleWave(args)||null;
}
export function publicInputs({seat,profile,preview,factions}){
 const isBoss=!!seat.team,route=profile.route,branch=profile.branch;
 const seen=strip(preview);
 let view;
 if(isBoss){
  const i=seat.focusSeat??0;view=publicBoss378(seat);view.focusSeat=i;
  view.fixedBoards=seat.fixedBoards;
  view.team[i].route=route;delete view.team[i].retainedOwnDeployment;
 }else view=publicPlan378(withFieldEconomy(seat),seen);
 return {isBoss,view,route,branch,preview:seen,factions:Array.isArray(factions)?[...factions]:null}
}
export function model(args,{visible=true,hp=null}={}){
 const {isBoss,view,preview,factions,route,branch}=args;
 const w=visible?template({modeId:view.modeId,round:view.round,bossId:isBoss?view.bossId:null,factions,preview}):null;
 const q={k:branch,r:route,t:view.round,salt:'public601-'+branch+'-'+view.round+'-'+view.stageId};
 const boss=isBoss?{...view,team:view.team.map((x,i)=>i===view.focusSeat?{...x,lp:hp??x.lp}:x),waves:w?[w]:view.waves}:null;
 const s=boss?projectBossSeat(boss,boss.focusSeat):{...view,lp:hp??view.lp};
 assert(s.lp>0&&s.round===q.t);
 const c=context(s),m={q,s,boss,c,preview};
 if(boss){
  c.contract={...c.contract,enabled:false,valid:()=>true};c.ep.admissible=op=>swallowingTree(op,c.ep.members).valid;
 }else m.fight=publicFieldFight(s,w);
 m.template=!!w&&(boss?true:m.fight.wave===w);
 m.valid=op=>op?.length===c.bank.N&&new Set(op.map(u=>u.key)).size===op.length&&op.every((u,i)=>c.p.choices[i].some(v=>v.key===u.key&&v.dir===u.dir))&&c.ep.admissible(op)&&c.contract.valid(op);
 m.make=(op,previous)=>completeDeployment(s,op,{mode:'repair',previous});
 m.fallback=m.make(c.fallback);
 assert(m.valid(m.fallback.operators));
 return m
}