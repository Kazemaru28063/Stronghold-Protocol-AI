import {bossSeatScenario,prepareBossTeam} from './boss-environment.mjs';
import {legalChoices} from './environment.mjs';
import {completeDeployment} from './deployment.mjs';

// Compact boss components. A failed fit adds no proposal. The caller keeps
// the untuned incumbent and judges legal alternatives on matched forecasts.
export function supportStarts(s,base,links){
 const team=s.team[0],roster=team.roster,op=base.operators;
 const ids=roster.map((_,i)=>i),find=n=>ids.find(i=>roster[i].name===n);
 const sk=find('浊心斯卡蒂'),fire=find('赤刃明霄陈'),heal=find('录武官');
 const front=find('琳琅诗怀雅'),burn=find('烛煌');
 const yan=team.route==='yan'&&[fire,heal,front].every(i=>i!=null);
 const native=ids.filter(i=>links?.includes(roster[i].uid));
 const main=['克莱门莎','深巡','斯卡蒂','归溟幽灵鲨'].map(find).find(i=>native.includes(i));
 const aegir=team.route==='aegir'&&native.includes(sk)&&native.length>=5&&main!=null;
 if(!yan&&!aegir)return [];
 const e=prepareBossTeam(s);
 let legal,attack;
 try{
  legal=ids.map(i=>new Set(legalChoices(e.own[0],i)));
  attack=roster.map(v=>e.m.gd.chess(v.id)?.stats?.atk??0);
 }finally{e.dispose()}
 const sign=team.bossSide==='R'?-1:1,dir=h=>sign>0?h:({LEFT:'RIGHT',RIGHT:'LEFT'}[h]??h);
 const xy=k=>k.split(',').map(Number);
 const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
 const out=[],scene=bossSeatScenario(s,0);
 function fit(anchor,pattern,order){
  const fixed=new Map(pattern.filter(([i])=>i!=null).map(([i,...p])=>[i,p]));
  for(const [r,c]of order){
   const used=new Set(),next=op.map(p=>({...p}));
   for(const [i,[dr,dc,heading]]of fixed){
    const key=[r+dr,c+dc*sign].join(',');
    if(!legal[i]?.has(key)||used.has(key))break;
    used.add(key);next[i]={key,dir:dir(heading)};
   }
   if(used.size!==fixed.size)continue;
   const rest=ids.filter(i=>!fixed.has(i)).sort((i,j)=>Number(used.has(op[i].key))-Number(used.has(op[j].key))||legal[i].size-legal[j].size);
   for(const i of rest){
    const home=xy(op[i].key);
    const k=[...legal[i]].filter(k=>!used.has(k)).sort((a,b)=>distance(xy(a),home)-distance(xy(b),home))[0];
    if(!k)break;
    used.add(k);next[i].key=k;
   }
   if(used.size!==op.length)continue;
   const deployment=completeDeployment(scene,next,{mode:'repair',previous:base});
   if(!deployment.operators.every((p,i)=>p.key===next[i].key&&p.dir===next[i].dir))continue;
   out.push({deployment,anchor:next[anchor].key});return;
  }
 }
 const anchor=yan?fire:main;
 const cells=[...legal[anchor]].map(xy);
 const centre=[0,1].map(i=>Math.round(cells.reduce((s,c)=>s+c[i],0)/cells.length));
 const close=p=>[...cells].sort((a,b)=>distance(a,p)-distance(b,p));
 if(yan){
  // Keep the fire lane, leave a protected rear tile and cover the blocker.
  for(const up of [1,-1]){
   const target=xy(op[fire].key);
   fit(fire,[[fire,0,0,'RIGHT'],[heal,0,-1,'RIGHT'],[front,up,1,'RIGHT'],
    [burn,0,2,'RIGHT'],[find('深靛'),up,2,up>0?'DOWN':'UP']],close(target));
  }
 }else{
  // The bard takes the longest chain. Keep the primary on the attack
  // lane and reserve the high base ATK, slow swingers for the tail.
  const tail=native.filter(i=>i!==sk&&i!==main);
  const priority=i=>['归溟幽灵鲨','歌蕾蒂娅','幽灵鲨'].indexOf(roster[i].name);
  tail.sort((a,b)=>(priority(a)<0?9:priority(a))-(priority(b)<0?9:priority(b))||attack[a]-attack[b]);
  const tip=ids.filter(i=>!native.includes(i)).sort((a,b)=>attack[b]-attack[a])[0];
  const line=[main,...tail,...(tip==null?[]:[tip])];
  for(const up of [1,-1]){
   const u=up===1?'UP':'DOWN',d=up===1?'DOWN':'UP';
   const strip=[[0,0,'RIGHT'],[0,1,'RIGHT'],[0,2,d],[-up,2,'LEFT'],[-up,1,d],[-2*up,1,u],[-2*up,2,u]];
   // A terminal must never point back into an already consumed component.
   if(line.length>6)strip[5][2]='RIGHT';
   if(tip==null&&line.length<=6)strip[line.length-1][2]=d;
   if(line.length>strip.length)continue;
   const cols=cells.map(p=>p[1]),rows=cells.map(p=>p[0]);
   const near=[up>0?Math.max(...rows)-1:Math.min(...rows)+1,sign>0?Math.max(...cols)-2:Math.min(...cols)+2];
   const pattern=[[sk,-up,0,u],...line.map((idx,i)=>[idx,...strip[i]])];
   const spare=ids.find(i=>!native.includes(i)&&i!==tip);
   if(spare!=null)pattern.push([spare,up,1,'RIGHT']);
   fit(main,pattern,close(near));
  }
 }
 return out;
}

// Reconnect the whole line for a nominated roster. The end can be an outsider,
// the interior consists of confirmed members. Preserve legal reserve positions.
export function relayStarts(s,base,links,anchor=null){
 const people=s.team[0].roster, ai=n=>people.findIndex(p=>p.name===n);
 const sk=ai('浊心斯卡蒂'),deep=ai('深巡');
 const main=anchor??(['克莱门莎','深巡','斯卡蒂','乌尔比安','归溟幽灵鲨','幽灵鲨'].map(ai).find(i=>i>=0&&links?.includes(people[i].uid))??-1);
 if(main<0||!links?.includes(people[main].uid))return [];
 const e=prepareBossTeam(s);
 let legal;
 try{legal=people.map((_,i)=>new Set(legalChoices(e.own[0],i)))}finally{e.dispose()}
 const mem=people.flatMap((p,i)=>links.includes(p.uid)?[i]:[]);
 if(mem.length<3)return [];
 const old=base.operators,xy=x=>x.split(',').map(Number);
 const dist=(a,b)=>{const [x,y]=xy(a),[u,v]=xy(b);return Math.abs(x-u)+Math.abs(y-v)};
 const free=people.flatMap((_,i)=>mem.includes(i)?[]:[i]);
 const tip=free.sort((a,b)=>+(b===ai('宴'))-+(a===ai('宴'))||+(b===ai('瑕光'))-+(a===ai('瑕光')))[0];
 const dirs=[['RIGHT',0,1],['UP',1,0],['LEFT',0,-1],['DOWN',-1,0]];
 const all=[...legal[main]],centre=[0,1].map(i=>Math.round(all.reduce((v,q)=>v+xy(q)[i],0)/all.length)).join(',');
 const mid=all.sort((a,b)=>dist(a,centre)-dist(b,centre));
 // Include a firing lane across the front rather than biasing every
 // candidate towards the same central tile as the incumbent.
 if(!all.length)return [];
 const flank=[...all].sort((a,b)=>xy(a)[0]-xy(b)[0]||xy(b)[1]-xy(a)[1])[0];
 const origins=[...new Set([old[main].key,...mid.slice(0,8),flank,...all.filter(p=>dist(p,flank)===1)])],out=[];
 for(const first of new Set([main,deep,sk])){
  if(!mem.includes(first))continue;
  const path=[...new Set([first,main,...mem.filter(i=>i!==sk),...mem,tip].filter(i=>i!=null))];
  const op=old.map(a=>({...a})),used=new Set(),best=new Map();
  const idx=path.indexOf(main);
  function walk(k,source){
   if(k===path.length){
    const points=op.map(p=>({...p})),taken=new Set(used);
    for(const r of free)if(r!==tip){
     const tile=[...legal[r]].filter(x=>!taken.has(x)).sort((a,b)=>dist(a,old[r].key)-dist(b,old[r].key))[0];
     if(!tile)return;
     points[r].key=tile;taken.add(tile);
    }
    const d=op[main].dir;
    const cost=dist(source,centre)+dist(source,old[main].key)+points.reduce((v,p,i)=>v+.12*dist(p.key,old[i].key),0)
       +(sk>=0?2*Math.max(0,dist(op[sk].key,source)-1):0);
    if(!best.has(d)||cost<best.get(d).cost)best.set(d,{cost,points});
    if(d==='UP'){
     const edge=cost+10*dist(source,flank);
     if(!best.has('CROSS')||edge<best.get('CROSS').cost)best.set('CROSS',{cost:edge,points});
    }
    return;
   }
   const j=path[k],prev=path[k-1];
   if(k===0){
    const seeds=idx===0?[source]:[...legal[j]].filter(p=>dist(p,source)===1);
    for(const v of seeds){
     op[j].key=v;used.add(v);walk(k+1,source);used.delete(v);
    }
    return;
   }
   const [r,c]=xy(op[prev].key);
   for(const [dir,dr,dc]of dirs){
    const pos=(r+dr)+','+(c+dc);
    if(j===main&&pos!==source||used.has(pos)||!legal[j].has(pos))continue;
    op[prev].dir=dir;op[j].key=pos;
    used.add(pos);walk(k+1,source);used.delete(pos);
   }
  }
  for(const tile of origins)walk(0,tile);
  for(const dir of ['RIGHT','CROSS','UP','LEFT','DOWN'])if(best.has(dir)){
   out.push({first,dir,deployment:completeDeployment(bossSeatScenario(s,0),best.get(dir).points,{mode:'repair',previous:base})});
  }
 }
 const order=['RIGHT','CROSS','UP','LEFT','DOWN'];
 const seen=new Set();
 return out.sort((a,b)=>order.indexOf(a.dir)-order.indexOf(b.dir)).filter(x=>{
  const key=JSON.stringify(x.deployment.operators);
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
}
