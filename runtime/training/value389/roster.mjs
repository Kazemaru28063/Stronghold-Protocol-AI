import {createHash} from 'node:crypto';
import {appendFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
const buildTeacherScenario=(match,ps,ids)=>match.preview(ids);
import {publicPlan378,publicFieldFight} from '../placement/public-study378.mjs';
import {lookup as publicCatalog} from '../placement595/visible-lookup.mjs';
import {data,defaultLayout,evaluate} from '../placement/environment.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {legalInitial197} from '../placement/legal-initial197.mjs';
import {withTalentTriggerScoring} from '../placement/talent-trigger-value.mjs';
import {calibratedRevision,coefficients} from './value.mjs';
import {kazOutputLines} from '../operations-alliance/kaz-output.mjs';
import {comparePublicCarry} from './tempo395-screen.mjs';
import {fieldDraw,withFieldEconomy} from '../placement/field-score.mjs';
import {select} from './reteach454/admission.mjs';
import {enforceSiracusaPartner} from '../placement/siracusa-partner.mjs';
import {preservesK1Tiers} from '../operations-alliance/k1-core-roster.mjs';

import {specialty,withoutMerchants,rescueChoice} from '../placement595/solo620/field.mjs';
import {complementaryLine} from './neighbour560.mjs';
import {production556,compareProduction556,chooseProduction556} from './roster556.mjs';

const hash=value=>createHash('sha256').update(value).digest().readUInt32LE(0);
const sortedKey=ids=>ids.slice().sort((a,b)=>a-b).join(',');

// Offline shortlist only. One public-wave probe per legal roster, followed by
// fresh common seeds for the finalists. The probe is never a training label.
export function screenPublicRosters(candidates,build,preview,stageId,round,includeBoards=false,survivalGate=false,outputKeys=null){
  const probe=hash(['roster-screen',stageId,round].join('/'));
  const confirm=Array.from({length:3},(_,i)=>hash(['public389',stageId,round,i].join('/')));
  const finalists=[];
  const ops556=process.env.STRONGHOLD_OPS556==='1';
  let productionFinalist=null,outputFinalist=null,coverFinalist=null;
  let incumbent=null,screened=0;
  // The visible mix, never the actual battle timeline. Keep the same
  // fallback as publicPlan378 when the public data is ambiguous.
  let wave;
  for(const [index,ids] of candidates.entries()){
    const pub=publicPlan378(build(ids),preview);
    if(survivalGate&&wave===undefined)wave=publicCatalog({modeId:pub.modeId,round,preview})||null;
    const scene=survivalGate?withFieldEconomy(wave?publicFieldFight(pub,wave):pub):withTalentTriggerScoring(pub);
    const initial=completeDeployment(scene,defaultLayout(scene));
    let deployment=legalInitial197(scene,initial,{budgetMs:900}).deployment;
    if(!deployment)continue;
    const route=scene.midCoverDemand?.route;
    if(process.env.STRONGHOLD_OPS558==='1'&&['kazimierz','siracusa'].includes(route)&&scene.round<14)
     deployment=enforceSiracusaPartner(scene,deployment,route).deployment;
    if(Number(process.env.SP_REV560)>=6&&route==='yan'&&scene.round<14)
     deployment=enforceSiracusaPartner(scene,deployment,route).deployment;
    const entry={ids,scene,deployment,...(ops556?{production556:production556(scene,data,deployment)}:{})};
    if(ops556&&(!productionFinalist||compareProduction556(entry.production556,productionFinalist.production556)>0))productionFinalist=entry;
    if(outputKeys?.has(sortedKey(ids)))entry.standard622=true;
    if(survivalGate)entry.cover=specialty(scene,preview);
    if(!index){incumbent=entry;continue;}
    entry.probe=evaluate(scene,deployment,probe,{timeoutMs:60000}).score;
    if(ops556&&compareProduction556(entry.production556,productionFinalist.production556)===0&&entry.probe>(productionFinalist.probe??-Infinity))productionFinalist=entry;
    if(entry.cover){
      entry.front=entry.cover==='control'&&scene.roster.some(u=>u.name==='琳琅诗怀雅');
      if(!coverFinalist||entry.front&&!coverFinalist.front||entry.front===coverFinalist.front&&entry.probe>coverFinalist.probe)coverFinalist=entry;
    }
    if(entry.standard622&&(!outputFinalist||entry.probe>outputFinalist.probe))outputFinalist=entry;
    screened++;
    finalists.push(entry);
    finalists.sort((a,b)=>b.probe-a.probe);
    finalists.length=Math.min(incumbent?2:3,finalists.length);
  }
  if(ops556&&productionFinalist&&productionFinalist!==incumbent&&!finalists.includes(productionFinalist))finalists.push(productionFinalist);
  if(outputFinalist&&!finalists.includes(outputFinalist))finalists.push(outputFinalist);
  if(coverFinalist&&!finalists.includes(coverFinalist)&&incumbent?.cover!==coverFinalist.cover)finalists.push(coverFinalist);
  const rows=(incumbent?[incumbent,...finalists]:finalists).map(({ids,scene,deployment,production556,standard622,cover})=>{
    const results=confirm.map(seed=>evaluate(scene,deployment,seed,{timeoutMs:60000}));
    const score=results.reduce((sum,v)=>sum+v.score,0)/results.length;
    return {ids,score,...(survivalGate?{cover,leakCounts:results.map(v=>v.leaks)}:{}),...(standard622?{standard622}:{}),...((survivalGate||ops556)?{draws:results.map(v=>fieldDraw(scene,v))}:{}),...(ops556?{production556}:{}),...(includeBoards?{deployment}:{})};
  });
  let chosen=survivalGate&&rows.length?select(rows.map(r=>r.draws),round,(incumbent??finalists[0]).scene.lp,'new'):null;
  const firstScene=(incumbent??finalists[0])?.scene;
  // Keep the health/score verdict in danger. It already includes real income.
  // An additional banker preference must not reverse that verdict.
  const risk=survivalGate&&firstScene?.midCoverDemand?.route==='kazimierz'&&firstScene.lp<=coefficients.reserve;
  const atRisk=survivalGate&&chosen!=null&&rows[chosen].draws.some(([d])=>d>=firstScene.lp);
  if(ops556&&!risk&&!atRisk)chosen=chooseProduction556(rows,chosen,firstScene?.midCoverDemand?.route);
  if(atRisk)chosen=rescueChoice(rows,chosen,firstScene);
  return {screened,rows,chosen};
}

// The actors still propose rosters. Compare a few legal neighbours on identical public waves.
export function selectValueRoster(match,ps,catalog,preferred,goal,alternatives=[]){
  const members=[...ps.board.values(),...ps.hand,...ps.temp].filter(p=>p?.kind==='chess');
  const seen=new Set(),candidates=[];
  const required=(goal.requiredRosterUids??[]).filter(uid=>preferred.includes(uid));
  function add(ids){
    if(required.some(uid=>!ids.includes(uid)))return;
    if(!preservesK1Tiers(goal.k1TierCommitments,ids))return;
    if(ids.length!==preferred.length||new Set(ids).size!==ids.length||ids.some(id=>!members.some(p=>p.uid===id)))return;
    const key=sortedKey(ids);
    if(!seen.has(key)){seen.add(key);candidates.push(ids);return true;}
  }
  add(preferred);
  for(const a of alternatives)add(a.selectedUids);
  const reserve=members.filter(p=>!preferred.includes(p.uid));
  if(goal.weights.value389.revision===calibratedRevision&&process.env.VALUE389_LEGACY_ADMISSION!=='1'){
    // Initial actor alternatives are eligible even when several swaps are needed.
    for(const extra of reserve)for(const uid of preferred)add(preferred.map(v=>v===uid?extra.uid:v));
    if(Number(process.env.SP_REV560)>=6&&match.round<14&&goal.route==='kazimierz'){
      const extra=complementaryLine(goal,preferred,required,(ps.layers.indomShip??0)>=200);
      if(extra)add(extra);
    }
    let outputKeys=null;
    if(goal.route==='kazimierz'&&match.round<14&&process.env.STRONGHOLD_NEEDS558==='1'){
      const output=kazOutputLines({public:match.publicView(),own:ps.privateView()},catalog,preferred,required);
      outputKeys=new Set(output.map(sortedKey));
      for(const ids of output)add(ids);
      if(match.studyRosterSurvivalGate)withoutMerchants(ps,preferred,members,catalog,add);
    }
    if(candidates.length===1)return preferred;
    const build=ids=>({...buildTeacherScenario(match,ps,ids,catalog),weights:goal.weights,midCoverDemand:goal});
    const carry=process.env.TEMPO395_CARRY_SCREEN==='1',preview=ps.privateView().nextEnemies;
    if(match.studyPublicRosterScreen455){
      const positions=new Map([...ps.board].filter(([,p])=>p.kind==='chess').map(([key,p])=>[p.uid,{key,dir:p.dir}]));
      const checked=match.studyPublicRosterScreen455(candidates,build,preview,match.publicView().factions,positions);
      if(checked){
        if(process.env.VALUE389_ROSTER_LOG)appendFileSync(process.env.VALUE389_ROSTER_LOG,JSON.stringify({round:match.round,seat:ps.seat,admission:'public-template-455',...checked})+'\n');
        return checked.best;
      }
    }
    const diverse=process.env.TEMPO395_DIVERSE_SCREEN==='1'&&match.round>=9&&match.round<=13;
    const archive=Number(process.env.TEMPO395_ARCHIVE_SCREEN_ROUND)===match.round&&process.env.VALUE389_ROSTER_LOG;
    const survivalGate=match.studyRosterSurvivalGate===true&&match.round<14&&ps.lp>0&&!goal.weights.value389.ignoreLife;
    const {screened,rows,chosen}=screenPublicRosters(candidates,build,preview,match.stageId,match.round,carry||diverse||archive,survivalGate,outputKeys);
    if(archive){
      const capture={preferred,preview,stage:match.stageId,round:match.round,rows:rows.map(v=>({...v,scene:build(v.ids)}))};
      writeFileSync(path.join(path.dirname(process.env.VALUE389_ROSTER_LOG),'screen-'+match.round+'-'+ps.seat+'.gz'),gzipSync(JSON.stringify(capture)));
    }
    const oldBest=rows.slice().sort((a,b)=>b.score-a.score)[0]?.ids??preferred;
    if(!survivalGate&&(carry||diverse&&sortedKey(oldBest)!==sortedKey(preferred))){
      const positions=new Map([...ps.board].filter(([,p])=>p.kind==='chess').map(([key,p])=>[p.uid,{key,dir:p.dir}]));
      const replacement=comparePublicCarry(preferred,rows,build,preview,match.stageId,match.round,positions,diverse);
      if(process.env.VALUE389_ROSTER_LOG)appendFileSync(process.env.VALUE389_ROSTER_LOG,JSON.stringify({
        round:match.round,seat:ps.seat,revision:goal.weights.value389.revision,admission:diverse?'public-diverse395':'public-carry395',preferred,best:replacement.best,
        screened,rows:replacement.rows,oldBest})+'\n');
      return replacement.best;
    }
    const best=chosen===null?oldBest:rows[chosen].ids;
    if(process.env.VALUE389_ROSTER_LOG)appendFileSync(process.env.VALUE389_ROSTER_LOG,JSON.stringify({round:match.round,seat:ps.seat,revision:goal.weights.value389.revision,admission:survivalGate?'public-wave-health-gate':'public-wave',preferred,best,screened,rows,...(survivalGate?{oldBest}:{})})+'\n');
    return best;
  }
  const rank=p=>(catalog.chess[p.id]?.bonds||[]).reduce((n,k)=>n+(goal.weights.bonds[k]||0),0);
  const changes=[];
  for(const extra of reserve)for(const uid of preferred){
    const old=members.find(p=>p.uid===uid);
    changes.push({ids:preferred.map(v=>v===uid?extra.uid:v),value:rank(extra)-rank(old),tie:hash([match.round,uid,extra.uid].join('/'))});
  }
  changes.sort((a,b)=>b.value-a.value||a.tie-b.tie);
  for(const c of changes)add(c.ids);
  const admitted=candidates.slice(0,3),rows=[];
  if(admitted.length>1){
    const preview=ps.privateView().nextEnemies;
    for(const ids of admitted){
      const sc=buildTeacherScenario(match,ps,ids,catalog);
      sc.weights=goal.weights;sc.midCoverDemand=goal;
      const scene=withTalentTriggerScoring(publicPlan378(sc,preview));
      const initial=completeDeployment(scene,defaultLayout(scene));
      const legal=legalInitial197(scene,initial,{budgetMs:900});
      if(!legal.deployment)continue;
      const scores=Array.from({length:3},(_,i)=>evaluate(scene,legal.deployment,hash(['public389',match.stageId,match.round,i].join('/')),{timeoutMs:60000}).score);
      rows.push({ids,score:scores.reduce((n,v)=>n+v,0)/scores.length});
    }
  }
  const best=rows.sort((a,b)=>b.score-a.score)[0]?.ids??preferred;
  if(process.env.VALUE389_ROSTER_LOG)appendFileSync(process.env.VALUE389_ROSTER_LOG,JSON.stringify({round:match.round,seat:ps.seat,revision:goal.weights.value389.revision,preferred,best,rows})+'\n');
  return best;
}
