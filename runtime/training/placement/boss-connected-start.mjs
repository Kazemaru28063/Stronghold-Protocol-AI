// Offer legal connected formations to the combat simulator before the full geometric search.
import {signature} from './environment.mjs';
import {leafFirstSeeds} from './leaf-first.mjs';
import {swallowingTree} from './placement-doctrine.mjs';

export function connectedBossStarts(ep,initial,{maxNative=12,deadline=Infinity}={}){
 const members=ep.members;
 if(members.length<3)return [];
 const allowed=ep.p.choices.map(c=>new Set(c.map(v=>v.key+':'+v.dir)));
 const options=new Map(),original=signature(initial);
 function add(layout,origin){
  if(layout.some((v,i)=>!allowed[i].has(v.key+':'+v.dir))||new Set(layout.map(v=>v.key)).size!==layout.length)return;
  const key=signature(layout);
  if(key===original||options.has(key)||!ep.admissible(layout))return;
  options.set(key,{layout,origin,score:ep.score(layout)});
 }
 const graph=swallowingTree(initial,members),linked=new Set(graph.nodes);
 for(let a=0;a<members.length;a++)for(let b=0;b<a;b++){
  const i=members[a],j=members[b],next=initial.slice();[next[i],next[j]]=[next[j],next[i]];add(next,'swap');
 }
 // Translate the tree with its facings intact; remaining units can occupy a vacated legal tile.
 for(const dr of [0,-1,1,-2,2,-3,3])for(const dc of [0,1,-1,2,-2,3,-3]){
  if((!dr&&!dc)||performance.now()>deadline)continue;
  const next=initial.map((v,i)=>{
   if(!linked.has(i))return v;const [r,c]=v.key.split(',').map(Number);return {...v,key:(r+dr)+','+(c+dc)};
  });
  if([...linked].some(i=>!allowed[i].has(next[i].key+':'+next[i].dir)))continue;
  const taken=new Set([...linked].map(i=>next[i].key));
  const occupied=new Set(initial.filter((_,i)=>!linked.has(i)&&!taken.has(initial[i].key)).map(v=>v.key));
  let ok=true;
  for(let i=0;i<next.length;i++)if(!linked.has(i)&&taken.has(next[i].key)){
   const free=[...linked].map(j=>initial[j].key).find(k=>!taken.has(k)&&!occupied.has(k)&&allowed[i].has(k+':'+next[i].dir));
   if(!free){ok=false;break;}next[i]={...next[i],key:free};occupied.add(free);
  }
  if(ok)add(next,'move');
 }
 if(performance.now()<deadline){
  for(const layout of leafFirstSeeds(ep,initial,5,{maxGenerated:18,wide:true,shouldStop:()=>performance.now()>deadline}))add(layout,'rebuild');
 }
 const ranked=[...options.values()].sort((a,b)=>b.score-a.score);
 const diverse=[];
 for(const type of ['rebuild','move','swap']){
  const entry=ranked.find(v=>v.origin===type);if(entry)diverse.push(entry);
 }
 return [...new Set([...diverse,...ranked])].slice(0,maxNative).map(x=>x.layout);
}

