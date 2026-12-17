// Production cold pass: no settlement, no trial combat. Caller supplies only the public view and frozen starts.
import {read} from '../common.mjs';
import {skeleton}from'../skeleton.mjs';
import {bossPlacement}from'../../placement/boss-placement.mjs';
import {signature}from'../../placement/environment.mjs';
import {guard}from'../parts600/guard.mjs';
import {pack}from'../parts600/pack.mjs';
import {contextFor}from'../local596/local.mjs';
import {predict}from'../local596/decide.mjs';
import {candidates}from'../blind598/intent.mjs';
import {choose,ratings}from'../blind598/decision.mjs';
import {fileURLToPath}from'node:url';
export const json=x=>read(fileURLToPath(new URL(x,import.meta.url)));
const prior=json('../blind598/frozen.json').learner,bossPrior=json('../blind598/global-frozen.json').model;
export function baseRoad(m,sk,net,ready){
 const out=ready||candidates(m,sk,net),scores=ratings(out,prior,m.q.t),initial=choose(out,prior,m.q.t),idx=out.starts.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]);
 const starts=out.starts,base=starts[initial].d,old=[base,starts[0].d,starts[out.anchor]?.d,...idx.map(i=>starts[i].d)].filter(Boolean);
 const option=pack(m,sk,base,guard);
 return {root:option.ext.d,info:option.detail.components,options:[
  {d:option.ext.d,name:'protected'},{d:base,name:'prior'},{d:starts[0].d,name:'network'},{d:sk.anchor.d,name:'rule'},
  {d:option.rich,name:'production'},{d:option.combat,name:'guard'},{d:option.only,name:'turn'},{d:option.d,name:'moving'},
  ...idx.map(i=>({d:starts[i].d,name:starts[i].name}))],old}
}
const stop={};
export function baseBoss(m,sk,net){
 const ctx=contextFor(m,{neutralHaste:true}),seen=new Set(),pool=[];
 function add(d,name){
  if(!d)return;
  const v=sk.accepts(d.operators)?d:sk.project(d);
  if(!v||!sk.accepts(v.operators)||!ctx.ep.admissible(v.operators)||seen.has(signature(v)))return;
  const z=ctx.features(v.operators);seen.add(signature(v));
  pool.push({name,d:v,v:predict(bossPrior,z.f)});
 }
 // Abort at public geometry enumeration. The native trial/search path is never entered.
 try{bossPlacement(m.boss,{budget:'quick',lightProposals:true,neutralHaste:true,onSeatCandidates:(seat,ds)=>{if(seat!==(m.boss.focusSeat??0))return;for(const d of ds)add(d,'physics');throw stop}})}
 catch(e){if(e!==stop)throw e}
 const first=pool[0];
 for(const [i,v]of net.starts.entries())add(v.d,'network'+i);
 for(const v of sk.valid)add(v.d,'relation');
 add(sk.anchor.d,'rule');
 if(!pool.length)throw Error('no admissible boss geometry');
 pool.sort((a,b)=>b.v-a.v);
 const root=pool[0].d;
 const options=[{d:root,name:'prior'},first,...pool].filter(Boolean);
 return {root,options,old:options.map(x=>x.d),ctx};
}
export function unique(a,ok=()=>true){
 const seen=new Set();return a.filter(x=>{if(!x?.d||!ok(x))return false;const k=signature(x.d);if(seen.has(k))return false;seen.add(k);return true});
}
export function foundation(m,net,ready,sk=skeleton(m)){
 const b=m.boss?baseBoss(m,sk,net):baseRoad(m,sk,net,ready);
 return {...b,options:unique(b.options,x=>sk.accepts(x.d.operators)),sk}
}