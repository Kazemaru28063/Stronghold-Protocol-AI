import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {plannerInput} from '../planner-input.mjs';
import {planningObjective} from '../../placement/planning-objective.mjs';
export const here=path.dirname(fileURLToPath(import.meta.url));
export const root=path.resolve(here,'../../..');
export const previous=path.resolve(here,'../results/planner');
export const dest=path.join(here,'results');
fs.mkdirSync(dest,{recursive:true});
export const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export const save=(f,x)=>fs.writeFileSync(path.join(dest,f),JSON.stringify(x,null,2));
export const hash=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
export const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
export const modes=['front','rear','concentrated','split'];
export function demandScale(s,active){const w=planningObjective(s.weights);return w.leak+active.reduce((n,b)=>n+Math.max(0,w.bonds[b]??w.layer),0)||1;}
export function normalizedInput(s,p,bank,baseline){const x=plannerInput(s,p,bank,baseline),w=planningObjective(s.weights);x.global[x.global.length-2]=w.bounty/demandScale(s,p.active);x.version='multiplan-demand-v2';return x;}
// These are descriptors of where capability meets real paths, not risk labels.
export function descriptor(bank,plan,input,routes=[]){
 const flow=input.grid[4].map((x,i)=>Math.expm1(x)+Math.expm1(input.grid[5][i]));
 const progress=flow.map((f,i)=>f>0?Math.expm1(input.grid[9][i])/f:0);
 const strength=flow.map((f,i)=>f*(plan.maps[0][i]+plan.maps[1][i]+plan.maps[2][i]+plan.maps[3][i]+plan.maps[6][i]+plan.maps[7][i]));
 const total=strength.reduce((s,v)=>s+v,0)||1,prob=strength.map(v=>v/total);
 const lanes=[...new Map(routes.map(r=>[r.tiles.join('|'),r.tiles])).values()],key=bank.keyIndex;
 const laneMass=lanes.map(l=>l.filter(t=>lanes.filter(other=>other.includes(t)).length===1).reduce((s,t)=>s+(prob[key.get(t)]||0),0));
 const laneTotal=laneMass.reduce((s,v)=>s+v,0),balance=laneMass.length>1&&laneTotal>0?Math.min(...laneMass)/laneTotal:0;
 return {progress:prob.reduce((s,v,i)=>s+v*progress[i],0),concentration:prob.reduce((s,v)=>s+v*v,0),rowBalance:balance,laneMass};
}
export function modeValue(d,k){return k===0?-d.progress:k===1?d.progress:k===2?d.concentration:d.rowBalance;}
