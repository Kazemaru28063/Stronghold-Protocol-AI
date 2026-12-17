import {frontOf,problem} from './relations-v127.mjs';
import {completeDeployment} from './deployment.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {data} from './environment.mjs';
import {siracusaPartnerRank} from '../operations-alliance/k1-core-roster.mjs';

const coords=key=>key.split(',').map(Number);
const front=p=>frontOf(...coords(p.key),p.dir).join(',');
const distance=(a,b)=>{const [r,c]=coords(a),[y,x]=coords(b);return Math.abs(r-y)+Math.abs(c-x);};

// Enforce the owned production pair at the final rule deployment. Preserve
// existing positions where possible, including other prep-end interactions.
export function enforceSiracusaPartner(scene,deployment,route='siracusa'){
 if(process.env.STRONGHOLD_OPS558==='1'){
  const result=alignProducers(scene,deployment,route);
  const units=scene.roster,source=units.findIndex(u=>u.name==='凛御银灰');
  if(source<0||scene.disabledBonds?.includes('kjeragShip'))return result;
  const hasIce=u=>u.items?.some(id=>data.items[id]?.canGiveBond)&&u.items.some(id=>data.items[id]?.giveBondId==='kjeragShip');
  const targets=units.map((u,i)=>i).filter(i=>i!==source&&hasIce(units[i]));
  const natural=units.filter(u=>data.chess[u.id]?.bonds?.includes('kjeragShip')||hasIce(u));
  if(!targets.length||new Set(natural.map(u=>u.name)).size+Number(units.some(u=>u.name==='缪尔赛思'))<3)return result;
  const base=result.deployment.operators,p=problem(scene,base);
  // Lock established producers and recipients while assigning SilverAsh.
  const locked=units.flatMap((u,i)=>['塞雷娅','铃兰'].includes(u.name)?
    [i,base.findIndex(v=>v.key===front(base[i]))].filter(j=>j>=0):[]);
  const score=i=>['安洁莉娜','缄默德克萨斯','荒芜拉普兰德','远牙','玛恩纳','夕'].includes(units[i].name)?2:units[i].name==='忍冬'?0:1;
  for(const i of targets.sort((a,b)=>score(b)-score(a))){
   const dirs=p.choices[source].filter(q=>front(q)===base[i].key).sort((a,b)=>distance(a.key,base[source].key)-distance(b.key,base[source].key));
   for(const pos of dirs){
    const rows=relocateMany(p,base,[{unit:source,pos}]);
    if(rows&&rows[i].key===base[i].key&&locked.every(k=>rows[k].key===base[k].key&&rows[k].dir===base[k].dir))
     return {...result,deployment:completeDeployment(scene,rows,{mode:'repair',previous:result.deployment}),iceTarget:units[i].uid};
   }
  }
  return result;
 }
 const people=scene.roster,base=deployment.operators;
 const name=u=>u.name??data.chess[u.id]?.name;
 const gold=u=>!!data.chess[u.id]?.isGolden;
 const indices=people.map((u,i)=>i).sort((a,b)=>Number(gold(people[b]))-Number(gold(people[a]))||people[a].uid-people[b].uid);
 const source=indices.find(i=>name(people[i])==='铃兰');
 const targets=indices.filter(i=>siracusaPartnerRank(name(people[i]),gold(people[i]))>0)
  .sort((a,b)=>siracusaPartnerRank(name(people[b]),gold(people[b]))-siracusaPartnerRank(name(people[a]),gold(people[a])));
 const target=targets[0];
 if(source==null||target==null)return {deployment,status:'missing-pair'};
 if(front(base[source])===base[target].key)return {deployment,status:'already-facing'};
 const p=problem(scene,base);
 let best=null,cost=Infinity,growth=-Infinity;
 for(const pos of p.choices[source]){
  const targetPos={key:front(pos),dir:base[target].dir};
  const proposal=relocateMany(p,base,[{unit:source,pos},{unit:target,pos:targetPos}]);
  if(!proposal)continue;
  const movement=proposal.reduce((total,x,i)=>total+distance(x.key,base[i].key),0);
  if(movement>cost)continue;
  const value=p.staticGrowth(proposal).value;
  if(movement<cost||value>growth){best=proposal;cost=movement;growth=value;}
 }
 if(!best)return {deployment,status:'no-legal-local-repair'};
 return {deployment:completeDeployment(scene,best,{mode:'repair',previous:deployment}),status:'repaired',movement:cost,
  sourceUid:people[source].uid,targetUid:people[target].uid};
}

// Assign the donor and both recipients together. A second independent repair
// could move the first Suzuran away or displace her donor.
function alignProducers(scene,deployment,route){
 const roster=scene.roster,base=deployment.operators;
 const gold=i=>Number(!!data.chess[roster[i].id]?.isGolden);
 const name=i=>roster[i].name??data.chess[roster[i].id]?.name;
 const yan=route==='yan';
 const rank=i=>yan?(name(i)==='溯光星源'?2+2*gold(i):name(i)==='夕'?1+2*gold(i):name(i)==='小满'?.5+gold(i)*.25:0):route==='kazimierz'?(name(i)==='焰尾'?1+gold(i):0):siracusaPartnerRank(name(i),gold(i));
 const order=roster.map((_,i)=>i).sort((a,b)=>gold(b)-gold(a)||roster[a].uid-roster[b].uid);
 const sources=order.filter(i=>name(i)===(yan?'塞雷娅':'铃兰')).slice(0,2);
 const target=order.filter(rank).sort((a,b)=>rank(b)-rank(a))[0];
 if(target==null||!sources.length)return {deployment,status:'missing-pair'};
 if(sources.every(i=>front(base[i])===base[target].key))return {deployment,status:'already-facing',aligned:sources.length};
 const p=problem(scene,base),byDest=sources.map(i=>{
  const map=new Map();
  for(const q of p.choices[i]){
   const key=front(q);
   if(!map.has(key))map.set(key,[]);
   map.get(key).push(q);
  }
  return map;
 });
 const keys=[...new Set(p.choices[target].map(q=>q.key))].sort((a,b)=>distance(a,base[target].key)-distance(b,base[target].key));
 for(let n=sources.length;n>=1;n--){
  let best=null,cost=Infinity;
  for(const key of keys){
   if(distance(key,base[target].key)>cost)break;
   const assign=[{unit:target,pos:{key,dir:base[target].dir}}];
   function visit(i){
    if(i<n){
     for(const pos of byDest[i].get(key)??[]){
      assign.push({unit:sources[i],pos});visit(i+1);assign.pop();
     }
     return;
    }
    const rows=relocateMany(p,base,assign);
    if(!rows)return;
    const loss=rows.reduce((v,q,j)=>v+distance(q.key,base[j].key)+Number(q.dir!==base[j].dir)*.1,0);
    if(loss<cost){cost=loss;best=rows;}
   }
   visit(0);
  }
  if(best)return {deployment:completeDeployment(scene,best,{mode:'repair',previous:deployment}),status:'repaired',aligned:n,
   sourceUids:sources.slice(0,n).map(i=>roster[i].uid),targetUid:roster[target].uid};
 }
 return {deployment,status:'no-legal-local-repair'};
}
