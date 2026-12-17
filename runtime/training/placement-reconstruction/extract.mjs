import {extraDamage} from '../placement/selfselect-kits.mjs';
// Offline inverse experiment. The supplied plan is an oracle derived from a
// placement, NOT a prediction available to an online operating agent.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {problem} from '../placement/relations.mjs';
import {engagementProblem} from '../placement/engagement.mjs';
import {rng, bondIds} from '../placement/environment.mjs';

export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const out=path.join(root,'training/placement-reconstruction/results');
export const channels=['off-ground-capability','on-ground-capability','off-air-capability','on-air-capability','targeted-heal-potential','regen-potential','control-potential','ground-block-location','engagement','hold','control-residence','stack-opportunity'];
export const relationTypes=['front','copy','other-stack','heal','regen','inspire','ammo-donor','devour'];
const dirs=['UP','RIGHT','DOWN','LEFT'];
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const ops=x=>x?.operators||x;
const sig=x=>JSON.stringify(x);
const num=x=>Number.isFinite(x)?x:0;
const sum=x=>x.reduce((a,b)=>a+b,0);
const idx=(p,x)=>p.choices.map((cc,i)=>cc.findIndex(y=>y.key===x[i]?.key&&y.dir===x[i]?.dir));
export function legal(p,x){return x?.length===p.choices.length&&new Set(x.map(y=>y.key)).size===x.length&&idx(p,x).every(i=>i>=0);}
export function makeProblem(s){const p=problem(s);return {p,ep:engagementProblem(p,{doctrine:true,burstAudit:true,nativeSplashAudit:true})};}

export function buildBank(p,ep){
 const coords=[...p.choices.flat().map(x=>x.key),...p.model.routes.flatMap(x=>x.tiles)].map(k=>k.split(',').map(Number));
 const r0=Math.min(...coords.map(x=>x[0])),r1=Math.max(...coords.map(x=>x[0]));
 const c0=Math.min(...coords.map(x=>x[1])),c1=Math.max(...coords.map(x=>x[1]));
 const keys=[];for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)keys.push(`${r},${c}`);
 const keyIndex=new Map(keys.map((k,i)=>[k,i])),T=keys.length,N=p.choices.length,P=Math.max(...p.choices.map(x=>x.length));
 const response=Array.from({length:N},()=>Array.from({length:P},()=>Array.from({length:8},()=>Array(T).fill(0))));
 const masks=Array.from({length:N},()=>Array.from({length:P},()=>Array.from({length:4},()=>Array(T).fill(0))));
 const attributes=Array.from({length:N},()=>Array(P).fill(null));
 const write=(a,grid,v)=>{for(const k of grid||[]){const t=keyIndex.get(k);if(t!==undefined)a[t]+=num(v);}};
 p.choices.forEach((cc,i)=>cc.forEach((pos,j)=>{
  // Independent default layout is used only to extract kit metadata. Do not use
  // a target layout to initialize p or fp; otherwise a spatial buff leaks labels.
  const z=ep.fp.profile(i,pos,false),f=response[i][j],m=masks[i][j],[r,c]=pos.key.split(',').map(Number);
  write(f[0],z.initial,z.offDps/1000);write(f[1],z.active,z.onDps/1000);
  if(z.baseAir)write(f[2],z.initial,z.offDps/1000);if(z.skillAir)write(f[3],z.active,z.onDps/1000);
  for(const [phase,k] of [['extraOff',0],['extraOn',1]])for(const fly of [false,true])for(const [key,v] of z[phase]?.[fly?'air':'ground']||[]){write(f[k+(fly?2:0)],[key],v/1000);write(m[k],[key],Math.min(1,v/Math.max(1,z.dps)));}
  for(const h of z.healPhases){const g=h.global?keys:h.grid;write(f[h.kind==='regen'?5:4],g,h.rate*h.weight/200);write(m[2],g,1);}
  write(f[6],z.selfSelect?(z.callbackControlRange||z.active):z.active,Math.max(num(z.control),(z.selfSelect?num(z.slowField?.on)*z.uptime:0)));
  // This channel intentionally preserves the nominal location of a blocker.
  // It is richer than actual enemy-contact intensity; report the ablation.
  if(p.model.ground.has(pos.key))write(f[7],[pos.key],z.block/3);
  write(m[0],z.initial,1);write(m[1],z.active,1);write(m[3],z.supportCover||[],1);
  m.forEach(a=>a.forEach((v,k)=>a[k]=Math.min(1,v)));
  const st=z.stats,pr=ep.fp.sources[i].pr;
  attributes[i][j]=[z.offDps/1000,z.onDps/1000,st.maxHp/5000,st.def/1000,st.res/100,z.block/3,z.skillBlock/3,+z.noHeal,+z.baseAir,+z.skillAir,Math.min(600,z.firstReady)/60,z.uptime,Math.min(600,z.duration)/60,Math.min(600,z.cooldown)/60,z.healer/200,z.regen/200,z.selfHps/200,num(z.control),(z.selfSelect?num(z.slowField?.on)*z.uptime:0),+!!z.alternateForm,+!!pr.allInRange,+!!pr.hitAllBlocked,+!!z.fortress,z.ammo?1:0,(r-r0)/Math.max(1,r1-r0),(c-c0)/Math.max(1,c1-c0),...dirs.map(d=>+(pos.dir===d)),+p.model.ground.has(pos.key),num(z.terrainDamage)/200];
 }));
 return {N,P,T,keys,response,masks,attributes,choices:p.choices,keyIndex};
}

export function planFor(ep,bank,layout){
 const a=ep.analyze(layout),N=bank.N,T=bank.T,y=idx(ep.p,layout);
 const maps=Array.from({length:12},()=>Array(T).fill(0));
 y.forEach((j,i)=>bank.response[i][j].forEach((c,k)=>c.forEach((v,t)=>maps[k][t]+=v)));
 for(const g of a.grid){const t=bank.keyIndex.get(g.key);if(t!==undefined){maps[8][t]=num(g.intensity)/1000;maps[9][t]=num(g.hold)/3;maps[10][t]=num(g.controlResidence)/10;}}
 for(const g of a.stackingHeat){const t=bank.keyIndex.get(g.key);if(t!==undefined)maps[11][t]=num(g.layerValue)/20;}
 const graph=Array.from({length:8},()=>Array.from({length:N},()=>Array(N).fill(0)));
 const edge=(k,i,j,v=1)=>{if(Number.isInteger(i)&&Number.isInteger(j)&&i!==j&&i>=0&&j>=0&&i<N&&j<N)graph[k][i][j]+=num(v);};
 for(const e of a.relations||[])edge(e.type==='front'?0:e.type==='copy'?1:2,e.source,e.target,Math.min(5,1+Math.abs(num(e.gain))/20));
 for(const e of a.healing?.links||[])edge(e.kind==='regen'?4:3,e.source,e.target,Math.sign(e.valueSign)*Math.min(5,Math.abs(num(e.amount))/200));
 for(const e of a.support?.links||[])edge(5,e.source,e.target,1);
 for(const e of a.ammoRequirements||[])for(const d of e.donorIndices||[])edge(6,d,e.holder,1);
 for(const e of ep.contract(layout).edges||[]){if(Array.isArray(e))edge(7,e[0],e[1]);else edge(7,e.source??e.from,e.target??e.to);}
 // Per-op coordinates, directions, survival arrays and teacher-native outcomes
 // are deliberately absent from the input. They belong only in targets/audits.
 return {maps,graph,y,contract:ep.contract(layout),unknown:a.unknown,calculationVersion:a.calculationVersion};
}

function randomLayout(p,random,base=null,steps=3){
 let l=base?structuredClone(base):[],used=new Set();
 if(!base){for(const cc of p.choices){const a=cc.filter(x=>!used.has(x.key));if(!a.length)return null;const q=a[Math.floor(random()*a.length)];l.push(q);used.add(q.key);}return l;}
 for(let t=0;t<steps;t++){const i=Math.floor(random()*l.length),q=p.choices[i][Math.floor(random()*p.choices[i].length)],j=l.findIndex(x=>x.key===q.key);const old=l[i];l[i]=q;if(j>=0&&j!==i)l[j]={key:old.key,dir:l[j].dir};if(!legal(p,l)){l=structuredClone(base);}}
 return l;
}

export async function extract({limit=Infinity,augment=24}={}){
 fs.mkdirSync(out,{recursive:true});
 const jobs=JSON.parse(fs.readFileSync(path.join(root,'audit/iteration173-jobs.json'))).jobs.filter(j=>j.s.modeId?.endsWith('abyss')&&!j.s.id.includes('stress'));
 const records=[0,1,2].flatMap(n=>JSON.parse(fs.readFileSync(path.join(root,`training/placement/results/pressure-review/iteration174-screen-${n}.json`))).rows);
 const recordMap=new Map(records.map(r=>[r.id,r]));
 // Synthetic scenarios with the same roster/family stay together across maps.
 const group=j=>j.s.id.match(/^human-([^-]+)/)?.[1]||`fixture-${j.s.family}`;
 const groups=[...new Set(jobs.map(group))].sort((a,b)=>hash('inverse-v1:'+a).localeCompare(hash('inverse-v1:'+b)));
 const split=new Map(groups.map((g,i)=>[g,i<Math.floor(groups.length*.6)?'train':i<Math.floor(groups.length*.8)?'val':'test']));
 const manifest={version:1,scope:'offline oracle-plan inversion; ultimate native scenarios; no online claim',channels,relationTypes,seed:18321,splitGroups:Object.fromEntries(split),cases:[],errors:[]};
 const random=rng(18321),started=performance.now();
 for(const j of jobs.slice(0,limit)){
  const start=performance.now(),r=recordMap.get(j.s.id),s=r?.scenario||j.s;
  try{
   const {p,ep}=makeProblem(s),bank=buildBank(p,ep),type=split.get(group(j));
   const examples=[],seen=new Set(),bases=[['teacher',ops(r?.deployment||j.deployment)],['before',ops(r?.beforeDeployment||j.deployment)],['human',ops(r?.humanDeployment||j.humanDeployment)]];
   const add=(kind,l)=>{if(!legal(p,l)||seen.has(sig(l)))return;seen.add(sig(l));const plan=planFor(ep,bank,l);examples.push({kind,...plan});};
   for(const [k,l] of bases)add(k,l);
   if(!examples.length)throw Error('no legal reference layout');
   // Augmentation teaches inversion, not strategy. Random placements are never
   // described as strong labels and never used to compare native strength.
   const base=p.choices.map((cc,i)=>cc[examples[0].y[i]]);
   for(let a=0;a<augment;a++)add('augmentation',randomLayout(p,random,a<augment*.75?base:null,1+a%6));
   const fn=`case-${manifest.cases.length}.json.gz`;
   const {keyIndex,...serial}=bank;
   fs.writeFileSync(path.join(out,fn),gzipSync(JSON.stringify({id:s.id,group:group(j),split:type,scenario:s,bank:serial,examples})));
   const row={id:s.id,file:fn,group:group(j),split:type,stage:s.stageId,round:s.round,roster:s.roster.length,examples:examples.length,referenceKinds:examples.filter(x=>x.kind!=='augmentation').map(x=>x.kind),ms:performance.now()-start};
   manifest.cases.push(row);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));console.log(JSON.stringify(row));
  }catch(e){manifest.errors.push({id:s.id,message:e.stack});console.error(s.id,e.message);}
 }
 manifest.totalMs=performance.now()-started;manifest.sourceHashes=Object.fromEntries(['audit/iteration173-jobs.json',...['0','1','2'].map(n=>`training/placement/results/pressure-review/iteration174-screen-${n}.json`)].map(f=>[f,hash(fs.readFileSync(path.join(root,f)))]));
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));return manifest;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await extract({limit:Number(process.argv.find(x=>x.startsWith('--limit='))?.split('=')[1]||Infinity),augment:Number(process.argv.find(x=>x.startsWith('--augment='))?.split('=')[1]||24)});
