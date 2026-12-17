// Experimental state -> concept-plan input. No teacher positions or outcomes.
import {bondIds} from '../placement/environment.mjs';
import {planningObjective} from '../placement/planning-objective.mjs';
const log=x=>Math.sign(x)*Math.log1p(Math.abs(x));
const finite=x=>Number.isFinite(x)?x:0;
export const inputVersion='concept-planner-v1';
export const gridNames=['ground','deployable','row','column','ground-flow','air-flow','hp-flow','attack-flow','ranged-exposure','path-progress','mire','water','infection','wind',...Array.from({length:8},(_,i)=>`capability-maximum-${i}`),...Array.from({length:8},(_,i)=>`capability-mean-${i}`),...Array.from({length:12},(_,i)=>`geometry-plan-${i}`)];
export function demandFeatures(s,active){
 const w=planningObjective(s.weights),v=bondIds.map(b=>active.includes(b)?Math.max(0,w.bonds[b]??w.layer):0),den=v.reduce((a,b)=>a+b,0)+w.leak||1;
 return [...v.map(x=>x/den),-w.leak/den,w.leakBudget/10,w.bounty/10,+(w.leakCurve==='native-cap')];
}
export function plannerInput(s,p,bank,baseline){
 const xy=bank.keys.map(k=>k.split(',').map(Number)),rs=xy.map(x=>x[0]),cs=xy.map(x=>x[1]),H=Math.max(...rs)-Math.min(...rs)+1,W=Math.max(...cs)-Math.min(...cs)+1,T=bank.T,N=bank.N;
 const grid=Array.from({length:gridNames.length},()=>Array(T).fill(0)),idx=bank.keyIndex,legal=new Set(bank.choices.flat().map(x=>x.key));
 xy.forEach(([r,c],t)=>{grid[0][t]=+p.model.ground.has(bank.keys[t]);grid[1][t]=+legal.has(bank.keys[t]);grid[2][t]=(r-Math.min(...rs))/Math.max(1,H-1);grid[3][t]=(c-Math.min(...cs))/Math.max(1,W-1);});
 // No precise spawn times/seed/state are serialized. These lane statistics
 // currently come from the offline full-wave proxy: not an online whitelist.
 for(const r of p.model.routes){r.tiles.forEach((k,j)=>{const t=idx.get(k);if(t===undefined)return;grid[r.fly?5:4][t]+=r.n/10;grid[6][t]+=finite(r.hpTotal)/100000;grid[7][t]+=finite(r.attackTotal)/10000;grid[9][t]+=r.n/10*j/Math.max(1,r.tiles.length-1);});
  for(const [t,[rr,cc]] of xy.entries()){let d=Infinity;for(const k of r.tiles){const [a,b]=k.split(',').map(Number);d=Math.min(d,Math.hypot(rr-a,cc-b));}if(d<=finite(r.range))grid[8][t]+=finite(r.rangedCount)/10;}
 }
 for(const tile of p.model.environment?.tiles||[]){const t=idx.get(tile.key);if(t===undefined)continue;const kind=JSON.stringify(tile).toLowerCase();grid[10][t]=+(/mire|swamp/.test(kind));grid[11][t]=+(/water|deepsea/.test(kind));grid[12][t]=+(/infection|originium/.test(kind));}
 for(const [k,v] of p.model.airflow instanceof Map?p.model.airflow:Object.entries(p.model.airflow||{})){const t=idx.get(k);if(t!==undefined)grid[13][t]=typeof v==='number'?v:1;}
 for(let i=0;i<N;i++){const P=bank.choices[i].length;for(let k=0;k<8;k++)for(let t=0;t<T;t++){let mx=0,av=0;for(let j=0;j<P;j++){const v=bank.response[i][j][k][t];mx=Math.max(mx,v);av+=v;}grid[14+k][t]+=mx;grid[22+k][t]+=av/P;}}
 baseline.maps.forEach((a,k)=>{grid[30+k]=a.slice();});
 const unit=bank.attributes.map((rows,i)=>{
  const a=rows.filter(Boolean),mean=Array.from({length:24},(_,k)=>a.reduce((z,v)=>z+v[k],0)/a.length),max=Array.from({length:24},(_,k)=>Math.max(...a.map(v=>v[k]))),gs=p.gs[i]||[];
  const match=re=>gs.filter(g=>re.test(g.effectKey+' '+g.eventType+' '+g.effectType)).length;
  const traits=[match(/SERVER_ADD_BOND_POSITION/),match(/COPY|SAME_EFFECT/),match(/addition_cnt/),match(/TRIGGER_ANOTHER|FRONT_COUNT/),match(/selfdead/),match(/onstart/),match(/kill/),match(/attack|hit/),match(/heal/),match(/skill/),match(/IN_BATTLE/),match(/SERVER_PREP/),gs.reduce((v,g)=>v+finite(g.bb?.count)+finite(g.bb?.bond_add_count),0)/10,p.recs[i].tier/6,+!!p.recs[i].isGolden];
  return [...mean,...max,...bondIds.map(b=>+(p.bonds[i]||[]).includes(b)),...traits].map(log);
 });
 const potential=Array.from({length:4},()=>Array.from({length:N},()=>Array(N).fill(0)));
 for(const e of p.edgeGroups.flat()){const k=['position','copy','battle','trigger'].indexOf(e.type);if(k>=0)potential[k][e.source][e.target]+=log(e.weight/10);}
 const global=[s.round/14,N/8,...bondIds.map(b=>log(p.active.includes(b)?finite(s.layers?.[b])/100:0)),...bondIds.map(b=>+p.active.includes(b)),...demandFeatures(s,p.active)];
 const decisionContext={bandId:s.bandId??null,route:s.midCoverDemand?.route??s.weights?.value389?.route??s.route??null};
 if(Number.isInteger(s.lp)&&Number.isInteger(s.round)){
  decisionContext.preBattleHp=s.lp;
  decisionContext.healthRound=s.round;
 }
 return {version:inputVersion,decisionContext,H,W,grid:grid.map(a=>a.map(log)),unit,global,potential,baselineMaps:baseline.maps,baselineGraph:baseline.graph};
}
