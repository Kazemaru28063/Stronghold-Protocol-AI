import {relocateMany} from './strategy-repair.mjs';
// Generate small, legal coverage edits after a public native rehearsal leaked.
export function contactEdits(c,root,trace,limit=4){
 if(!trace?.leaks||!root.length)return [];
 const weights=[new Float64Array(c.bank.T),new Float64Array(c.bank.T)];
 for(const lane of c.p.model.routes){
  const k=lane.fly?1:0,weight=lane.share??1;
  for(const [j,tile]of lane.tiles.entries()){
   const ix=c.bank.keyIndex.get(tile);
   if(ix!==undefined)weights[k][ix]+=weight*(.5+j/Math.max(1,lane.tiles.length-1));
  }
 }
 const ranked=[];
 for(let unit=0;unit<root.length;unit++){
  const stats=trace.units[unit];if(!stats||stats.heal>0)continue;
  const choices=c.bank.choices[unit],orig=choices.findIndex(x=>x.key===root[unit].key&&x.dir===root[unit].dir);
  if(orig<0)continue;
  const vals=choices.map((p,j)=>{
   const [off,on,airOff,airOn]=c.bank.response[unit][j],up=c.bank.attributes[unit][j][11];
   let sum=0;for(let k=0;k<c.bank.T;k++)sum+=weights[0][k]*(off[k]*(1-up)+on[k]*up)+weights[1][k]*(airOff[k]*(1-up)+airOn[k]*up);
   return sum;
  });
  const [r,col]=root[unit].key.split(',').map(Number);
  for(const [j,pos]of choices.entries()){
   const [r1,c1]=pos.key.split(',').map(Number),distance=Math.abs(r1-r)+Math.abs(c1-col);
   if(distance>2||j===orig||vals[j]<=vals[orig]+1e-6)continue;
   ranked.push({unit,pos,improvement:(vals[j]-vals[orig])/(1+distance*.45)/(1+Math.log1p(stats.attacks)*.45)});
  }
 }
 ranked.sort((a,b)=>b.improvement-a.improvement||a.unit-b.unit);
 const out=[],perUnit=new Map();
 for(const v of ranked){
  if((perUnit.get(v.unit)??0)>=2)continue;
  const ops=relocateMany(c.p,root,[{unit:v.unit,pos:v.pos}]);
  if(!ops||!c.ep.admissible(ops)||!c.contract.valid(ops))continue;
  out.push(ops);perUnit.set(v.unit,(perUnit.get(v.unit)??0)+1);if(out.length===limit)break;
 }
 return out;
}
