// Experimental: second stage only. Never change the mandatory starting roster.
// Use public information only. There is no observer or held-out wave input here.
import {teamWindow,damageSides} from '../operations-alliance/terminal-fit560.mjs';
import {bossSeatScenario} from '../placement/boss-environment.mjs';
import {completeDeployment} from '../placement/deployment.mjs';
import {enforceSiracusaPartner} from '../placement/siracusa-partner.mjs';
import {problem} from '../placement/relations-v127.mjs';
import {relocateMany} from '../placement/strategy-repair.mjs';

const primary='赤刃明霄陈';
const same=a=>a.slice().sort((x,y)=>x-y).join(',');
const body=new Set(['余','琳琅诗怀雅']);
const heal=new Set(['塞雷娅','流明','华法琳','纯烬艾雅法拉','夜莺','白面鸮','闪灵']);
const by=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return b[i]-a[i];return 0;};
export function addRoles(o,c,branch,ids,menu){
 if(branch!=='duyaoye')return;
 const w=teamWindow(o,c,branch,ids,undefined,1);
 if(!w?.before.some(u=>u.n===primary))return;
 const {before,count}=w;
 const cards=[];
 const bodies=t=>t.filter(u=>body.has(u.n)).length;
 const docs=t=>t.filter(u=>heal.has(u.n)).length;
 const saria=t=>t.filter(u=>u.n==='塞雷娅').length;
 for(const t of w.nearby()){
  if(t===before)continue;
  const enter=t.filter(v=>!ids.includes(v.uid));
  if(enter.some(u=>u.r.zone==='temp'||before.some(v=>v.n===u.n&&v.g&&!u.g)))continue;
  const six=count(before,'yanShip')<6&&count(t,'yanShip')>=6;
  const protect=docs(before)===0&&docs(t)>0||bodies(before)===0&&bodies(t)>0;
  const side=damageSides.every(b=>count(before,b)<3||count(t,b)>=3);
  const sameBase=w.viable(t);
  // One competing formation may exchange a secondary damage tier for an
  // activated frontline. It must retain the main, healing and existing producers.
  const shield=protect&&count(before,'steadShip')<2&&count(t,'steadShip')>=2&&
   count(t,'yanShip')>=Math.min(3,count(before,'yanShip'))&&side&&
   count(t,'skillfulShip')>=Math.min(2,count(before,'skillfulShip'))&&
   docs(t)>=docs(before)&&saria(t)>=saria(before);
  if(!(six&&sameBase||protect&&side&&sameBase||shield))continue;
  const role=six?'six':docs(t)>docs(before)?'medic':'front';
  const rank=[+sameBase,+side,+(count(t,'steadShip')>=2),w.natural(t),saria(t),-enter.length,
   enter.reduce((v,u)=>v+u.tier+Number(u.g),0)];
  cards.push({role,rank,seats:t.map(u=>u.uid),mask:enter.map(u=>u.n).join('/'),grade:w.natural(t)});
 }
 const chosen=[],seen=new Set();
 for(const role of ['medic','six','front']){
  const q=cards.filter(q=>q.role===role).sort((a,b)=>by(a.rank,b.rank))[0];
  if(!q||seen.has(same(q.seats)))continue;
  seen.add(same(q.seats));chosen.push(q);
 }
 menu.initialCount=menu.length;
 const all=[...chosen,...menu.filter(u=>!seen.has(same(u.seats)))];
 menu.splice(0,menu.length,...all.slice(0,12));
}
const xy=key=>key.split(',').map(Number);
const dist=(a,b)=>xy(a).reduce((v,x,j)=>v+Math.abs(x-xy(b)[j]),0);
const cover=(p,j,pos,key)=>{
 const rec=p.recs[j];
 if(rec.name==='塞雷娅'){
  const [r,c]=xy(pos.key),[x,y]=xy(key);
  return rec.skill?.rangeGrid?.some(([a,b])=>r+a===x&&c+b===y);
 }
 return rec.attackKind==='heal'&&p.geometry[j].get(pos.key+':'+pos.dir)?.cover.has(key);
};
// The carry, frontline and healers move together. Saria's facing is reserved
// for a producer. Her heal is an area effect independent of facing.
export function* roleStarts(s,dep){
 const sc=bossSeatScenario(s,0),units=sc.roster,base=dep.operators,p=problem(sc,base);
 const order=units.map((_,i)=>i),main=order.find(i=>units[i].name===primary);
 if(main==null)return;
 const tank=order.find(i=>body.has(units[i].name));
 const nurses=order.filter(i=>p.recs[i].attackKind==='heal'||units[i].name==='塞雷娅');
 const keys=p.choices[main].filter(o=>o.dir==='RIGHT').map(o=>o.key);
 const rs=keys.map(k=>xy(k)[0]),cs=keys.map(k=>xy(k)[1]);
 const low=Math.min(...rs),high=Math.max(...rs),mid=Math.floor((low+high)/2);
 const line=Math.max(...cs.filter(c=>cs.filter(x=>x===c).length>=2),Math.min(...cs));
 const preferred=(r,c)=>keys.slice().sort((a,b)=>dist(a,[r,c].join(','))-dist(b,[r,c].join(',')))[0];
 const seen=new Set([JSON.stringify(base)]);
 for(const [r,c,d]of [[low,line,'UP'],[mid,line,'DOWN'],[mid,line-1,'UP'],[high,line,'DOWN'],[mid,line,'LEFT'],[mid+1,line-1,'RIGHT']]){
  const key=preferred(r,c);
  const core=[{unit:main,pos:{key,dir:d}}];
  let layout=relocateMany(p,base,core);
  if(!layout)continue;
  const offer=(i,list)=>{
   for(const pos of list){
    const move={unit:i,pos},test=relocateMany(p,base,[...core,move]);
    if(test){layout=test;core.push(move);return;}
   }
  };
  if(tank!=null){
   const good=p.choices[tank].filter(q=>q.dir==='RIGHT'&&xy(q.key)[1]>=xy(key)[1]&&q.key!==key);
   good.sort((a,b)=>dist(a.key,key)-dist(b.key,key)||dist(a.key,base[tank].key)-dist(b.key,base[tank].key));
   offer(tank,good);
  }
  const doc=nurses.find(i=>p.recs[i].attackKind==='heal'&&units[i].name!=='塞雷娅');
  if(doc!=null){
   const opts=p.choices[doc].filter(o=>cover(p,doc,o,key));
   const grade=o=>[+(tank!=null&&cover(p,doc,o,layout[tank].key)),+(xy(o.key)[1]<xy(key)[1]),-dist(o.key,base[doc].key)];
   opts.sort((a,b)=>by(grade(a),grade(b)));
   offer(doc,opts);
  }
  const raw=completeDeployment(sc,layout,{mode:'repair',previous:dep});
  const deployment=enforceSiracusaPartner(sc,raw,'yan').deployment;
  const op=deployment.operators,id=JSON.stringify(op);
  if(seen.has(id))continue;
  seen.add(id);
  yield {deployment,geometry:['joint',op[main].key,op[main].dir,nurses.filter(j=>cover(p,j,op[j],op[main].key)).length]};
 }
}

// Rank by clears, worst surviving HP, then the remaining boss progress and time.
export function compareJoint(a,b){
 if(a.length!==b.length||!a.length)throw Error('incomplete public panel');
 const rank=t=>{
  const wins=t.filter(r=>r[0]);
  return [wins.length,wins.length?Math.min(...wins.map(r=>r[1])):0,
   Math.min(...t.map(r=>r[3])),t.reduce((n,r)=>n+r[3],0),-wins.reduce((n,r)=>n+r[2],0)];
 };
 return by(rank(a),rank(b));
}
export function jointRace({home,menu,probe,rebind,legalize,publish,trials}){
 const view=home.s;
 const confirm=(q,n)=>{while(q.samples.length<n)q.samples.push(probe(q.s,q.deployment,q.samples.length));};
 confirm(home,3);
 let best=home;
 if(process.env.SP_TRACE594==='1')publish(home,false);
 const entrants=[home];
 for(const [i,row] of menu.entries()){
  const s=rebind(view,row.seats),op=structuredClone(home.deployment.operators);
  const changed=row.seats.flatMap((uid,j)=>uid!==home.seats[j]?[j]:[]);
  if(!legalize(s,op,changed))continue;
  const sc=bossSeatScenario(s,0),raw=completeDeployment(sc,op,{mode:'repair',previous:home.deployment});
  const dep=enforceSiracusaPartner(sc,raw,'yan').deployment;
  entrants.push({chosen:i+1,seats:row.seats,s,deployment:dep,geometry:[row.role??'keep'],samples:[],special:!!row.role});
 }
 const expanded=entrants.filter((row,i)=>!i||row.special||i<=2);
 const iters=expanded.map(q=>roleStarts(q.s,q.deployment));
 function test(q,independent=false){
  confirm(q,1);
  const log=[q.chosen,q.geometry.join(' '),q.samples[0]];trials.push(log);
  // Advance the first geometry for each skeleton even if its first roll fails.
  if(independent||compareJoint(q.samples,best.samples.slice(0,1))<0){
   confirm(q,3);log.push(q.samples.slice(1));
   if(compareJoint(q.samples,best.samples)<0){best=q;publish(best,false);return;}
  }
  if(process.env.SP_TRACE594==='1')publish(best,false);
 }
 function cycle(turn){
  iters.forEach((it,i)=>{
   const row=it.next();
   if(!row.done)test({...expanded[i],...row.value,samples:[]},turn===0);
  });
 }
 cycle(0);
 for(const q of entrants.slice(1))if(q.special)test(q);
 cycle(1);
 for(const q of entrants.slice(1))if(!q.special)test(q);
 for(let k=2;k<6;k++)cycle(k);
 publish(best,true);
}
