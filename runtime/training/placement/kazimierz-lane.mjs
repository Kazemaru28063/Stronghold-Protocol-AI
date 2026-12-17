import {relocateMany} from './strategy-repair.mjs';
import {nativeProfileBattle} from './boss-preview.mjs';
import {prepare,data,signature} from './environment.mjs';
import {completeDeployment} from './deployment.mjs';

const keyParts=key=>key.split(',').map(Number);
const landingCache=new WeakMap();
function meleeLanding(c){
 if(c.p.model.meleeLanding)return c.p.model.meleeLanding;
 if(!landingCache.has(c)){
  const env=prepare(c.s);
  try{
   const board=nativeProfileBattle(env);board._spawnStageDevices();
   const keys=new Set(c.p.choices.flatMap(xs=>xs.map(q=>q.key)));
   landingCache.set(c,new Set([...keys].filter(k=>board.grid.canStand(...keyParts(k),{ranged:false}))));
  }finally{env.dispose();}
 }
 return landingCache.get(c);
}

export function wantsGravelLane(s){
 const goal=s.midCoverDemand;
 return s.kind!=='boss'&&s.kind!=='hidden'&&goal?.kind!=='boss'&&goal?.route==='kazimierz'&&
  s.roster.some(p=>p.name==='砾')&&(goal.gravelSacrifice===true||goal.weights?.bonds?.indomShip>0||
   (s.layers?.indomShip>=200&&goal.weights?.bonds?.kazimierzShip>0));
}

// A route's tiles are ordered from the red gate to the blue gate.
function lowerRoute(c){
 const routes=c.p.model.routes.filter(r=>!r.fly&&r.n>0&&r.start&&r.tiles.length);
 const declared=c.s.wave?.routes?.filter(r=>r.motion!=='FLY'&&r.motionMode!=='FLY'&&!r.fly&&r.start?.length)?.sort((a,b)=>a.start[0]-b.start[0]||a.start[1]-b.start[1]);
 const lowest=declared?.[0];
 const options=routes.filter(r=>!lowest||r.start[0]===lowest.start[0]).sort((a,b)=>a.start[0]-b.start[0]||b.n-a.n);
 if(options.length)return options[0];
 if(!lowest)return null;
 const stage=data.stages[c.s.stageId],key=lowest.start.join(',')+'->'+lowest.end.join(',');
 const template=(stage?.groundPathsWithDevices??stage?.groundPaths)?.[key];if(!template)return null;
 return {start:lowest.start,tiles:template.map(q=>q.join(',')),blockable:meleeLanding(c),n:0};
}
const near=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))<=1;
export function gravelLaneCandidates(c,start){
 if(!wantsGravelLane(c.s))return [];
 const route=lowerRoute(c);if(!route)return [];
 const roster=c.s.roster,raid=c.p.active.includes('raidShip');
 const choices=c.p.choices.map(xs=>new Set(xs.map(p=>p.key)));
 const gearCount=u=>(u.items??[]).reduce((v,id)=>{
  const name=data.items[id.id??id]?.name;
  return v+Number(name==='源石溶剂'||name==='不屈弹射器');
 },0);
 const gravels=roster.map((u,i)=>({u,i})).filter(({u})=>u.name==='砾').sort((a,b)=>
  Number(!!c.p.recs[b.i].isGolden)-Number(!!c.p.recs[a.i].isGolden)||gearCount(b.u)-gearCount(a.u)||
  Number(b.u.items?.some(id=>data.items[id.id??id]?.name==='源石溶剂')??false)-Number(a.u.items?.some(id=>data.items[id.id??id]?.name==='源石溶剂')??false)||a.u.uid-b.u.uid);
 const blems=roster.flatMap((u,i)=>u.name==='瑕光'?[i]:[]);
 const tiles=[...new Set(route.tiles)].filter(k=>!route.blockable||route.blockable.has(k));
 const results=[],seen=new Set(),deferred=new Map();
 const allowedKeys=choices[gravels[0].i];
 const first=tiles.findIndex(k=>allowedKeys.has(k));
 if(first<0)return [];
 const boardEligible=(i,k)=>choices[i].has(k)&&!gravels.some(g=>g.i===i)&&!blems.includes(i)&&!(raid&&c.p.bonds[i].includes('raidShip'));
 const legalAnchors=tiles.flatMap((k,n)=>allowedKeys.has(k)?[n]:[]);
 // On the courtyard map the square nearest the red gate is isolated by two
 // no-deploy tiles. Keep that candidate and the first complete supported
 // chain on the same lower route; a route can turn corners.
 const supported=legalAnchors.find(n=>gravels.every((g,j)=>choices[g.i].has(tiles[n+j]))&&roster.some((_,i)=>boardEligible(i,tiles[n+gravels.length])));
 const current=tiles.indexOf(start[gravels[0].i].key);
 const nearFront=legalAnchors.slice(0,4);
 const anchors=[...new Set([supported,first,...nearFront.slice(1,3),...(nearFront.includes(current)?[current]:[])].filter(Number.isInteger))];
 for (const anchor of anchors) build(anchor);
 const served=new Set(results.map(v=>gravels.map(g=>v.layout[g.i].key).join('|')));
 const missing=[...deferred].filter(([chain])=>!served.has(chain));
 if(missing.length){
  // A legal rear chain can put another blocker ahead of Gravel. Repair each
  // unrepresented anchor with the grant giver while preserving the screen.
  const fixed=gravels.map(g=>g.i),originalSize=results.length;
  const groups=missing.map(([,group])=>group);
  const attempts=[];
  for(let j=0;j<4;j++)for(const group of groups)if(group[j])attempts.push(group[j]);
  for(const {layout,kind,guards,targets} of attempts){
   const repaired=c.contract.repairs(layout,relocateMany,{fixed,limit:6});
   for(const candidate of repaired){
    if(!c.ep.admissible(candidate)||blems.some(i=>candidate[i].dir!=='RIGHT'))continue;
    const safe=guards.every(({k})=>{
     const i=candidate.findIndex(p=>p.key===k);return i>=0&&boardEligible(i,k);
    });
    if(!safe||blems.some(i=>targets.has(candidate[i].key)&&!targets.has(layout[i].key)))continue;
    const sig=signature(candidate);if(seen.has(sig))continue;
    seen.add(sig);results.push({layout:candidate,kind:kind+'-grant',openLandings:[...targets].filter(k=>!candidate.some((p,i)=>p.key===k&&boardEligible(i,k))).length});
    if(results.length>=originalSize+20)return results;
   }
  }
 }
 return results;

 function build(anchor){
 const used=new Set(),chain=[],locked=new Set();
 let layout=start,last=anchor-1;
 function place(base,i,key,dir){
  const op={unit:i,pos:{key,dir}};
  if(base.some((q,j)=>j!==i&&q.key===key&&locked.has(j)))return null;
  const swap=relocateMany(c.p,base,[op]);if(swap)return swap;
  const j=base.findIndex(p=>p.key===key);if(j<0||locked.has(j))return null;
  const empty=c.p.choices[j].filter(q=>q.dir===base[j].dir&&!base.some(p=>p.key===q.key));
  for(const q of empty){const moved=relocateMany(c.p,base,[op,{unit:j,pos:q}]);if(moved)return moved;}
  return null;
 }
 for(const {i} of gravels){
  for(let n=last+1;n<tiles.length;n++){
   const k=tiles[n];if(!choices[i].has(k))continue;
   const m=place(layout,i,k,start[i].dir);if(!m)continue;
   layout=m;last=n;locked.add(i);used.add(k);chain.push(k);break;
  }
 }
 if(!chain.length)return;
 const stable=(i,k)=>!locked.has(i)&&!used.has(k)&&boardEligible(i,k);
 const back=tiles.slice(last+1).find(k=>near(keyParts(chain.at(-1)),keyParts(k))&&roster.some((_,i)=>stable(i,k)&&c.ep.fp.profile(i,{key:k,dir:layout[i].dir},false).block>0));
 const ground=new Set(c.p.model.routes.filter(r=>!r.fly&&r.n>0).flatMap(r=>r.tiles));
 const dangers=new Map();
 if(raid)for(const i of blems)for(const k of choices[i]){
  if(used.has(k)||!meleeLanding(c).has(k))continue;
  const j=chain.findIndex(q=>near(keyParts(q),keyParts(k)));if(j<0)continue;
  const reachable=['RIGHT'].some(dir=>{
   const p=c.ep.fp.profile(i,{key:k,dir},false);
   return [...p.initial].some(x=>ground.has(x));
  });
  if(reachable)dangers.set(k,j);
 }
 const sharks=roster.flatMap((u,i)=>u.name==='归溟幽灵鲨'?[i]:[]);
 const preferShark=back&&sharks.some(i=>stable(i,back)&&c.ep.fp.profile(i,{key:back,dir:layout[i].dir},false).block>0);
 const targets=[...new Set([...dangers.keys(),back].filter(Boolean))];
 targets.sort((a,b)=>(preferShark?Number(b===back)-Number(a===back):0)||(dangers.get(a)??(chain.length-1))-(dangers.get(b)??(chain.length-1))||
   keyParts(b)[1]-keyParts(a)[1]||Number(b===back)-Number(a===back));
 const fars=roster.flatMap((u,i)=>u.name==='远牙'?[i]:[]);
 const openTiles=l=>[...dangers.keys()].filter(k=>!l.some((p,i)=>p.key===k&&boardEligible(i,k)));
 // A granted position can vacate a guard cell. Check the final arrangement.
 function coverOpenTiles(l){
  for(const k of targets){
   if(!openTiles(l).includes(k))continue;
   const before=openTiles(l).length;
   const candidates=roster.map((_,i)=>i).filter(i=>boardEligible(i,k)&&
    !dangers.has(l[i].key)&&l[i].key!==back&&!fars.includes(i));
   for(const i of candidates){
    const moved=relocateMany(c.p,l,[{unit:i,pos:{key:k,dir:l[i].dir}}]);
    if(!moved||!c.contract.valid(moved)||!c.ep.admissible(moved)||openTiles(moved).length>=before)continue;
    if(gravels.some(g=>moved[g.i].key!==l[g.i].key)||blems.some(j=>moved[j].dir!=='RIGHT'))continue;
    if(fars.some(j=>grantsFront(l,j,gravels[0].i)&&!grantsFront(moved,j,gravels[0].i)))continue;
    l=moved;break;
   }
  }
  return l;
 }
 const add=(l,kind,tryGrant=true)=>{
  if(!l||gravels.some(g=>!chain.includes(l[g.i].key))||!c.ep.admissible(l))return;
  if(tryGrant&&fars.length&&!fars.some(i=>grantsFront(l,i,gravels[0].i))){
   const [row,col]=keyParts(l[gravels[0].i].key);
   for(const giver of fars){
    for(const dest of c.p.choices[giver]){
     const [r,x]=keyParts(dest.key);
     if(r!==row||x>=col||dest.dir!==l[giver].dir)continue;
     const occupant=l.findIndex(q=>q.key===dest.key);
     if(occupant>=0&&(locked.has(occupant)||blems.includes(occupant)))continue;
     const moved=relocateMany(c.p,l,[{unit:giver,pos:dest}]);
     if(moved&&grantsFront(moved,giver,gravels[0].i)&&c.contract.valid(moved)&&c.ep.admissible(moved)){
      add(moved,kind+'-front-grant',false);break;
     }
    }
   }
  }
  if(dangers.size&&c.contract.valid(l))l=coverOpenTiles(l);
  const sig=signature(l),label=kind+(anchor===first?'':'-contiguous');
  if(!c.contract.valid(l)){
   if(!c.contract.enabled||!c.contract.repairs||blems.some(i=>l[i].dir!=='RIGHT'))return;
   const key=chain.join('|'),group=deferred.get(key)??[];
   if(group.length<4&&!group.some(v=>v.sig===sig)){
    group.push({layout:l,kind:label,guards:[...guards],targets:new Set(dangers.keys()),sig});deferred.set(key,group);
   }
   return;
  }
  if(!seen.has(sig)){seen.add(sig);results.push({layout:l,kind:label,openLandings:openTiles(l).length});}
 };
 let guarded=layout;const guards=[];
 for(const k of targets){
  const order=roster.map((_,i)=>i).filter(i=>stable(i,k)&&(k!==back||c.ep.fp.profile(i,{key:k,dir:guarded[i].dir},false).block>0))
   .sort((a,b)=>(k===back?Number(sharks.includes(b))-Number(sharks.includes(a)):0)||(k===back?(c.s.layers?.indomShip>=150?1:-1)*(c.ep.fp.profile(a,{key:k,dir:guarded[a].dir},false).block-c.ep.fp.profile(b,{key:k,dir:guarded[b].dir},false).block):0)||Number(guarded[b].key===k)-Number(guarded[a].key===k)||a-b);
  for(const i of order){
   const m=place(guarded,i,k,guarded[i].dir);if(!m)continue;
   locked.add(i);used.add(k);guarded=m;guards.push({i,k});break;
  }
 }
 const faced=guarded.map((q,i)=>blems.includes(i)?{...q,dir:'RIGHT'}:q);
 const rear=guards.find(x=>x.k===back);
 for(const dir of ['LEFT','RIGHT']){
   if(rear)add(faced.map((q,i)=>i===rear.i?{...q,dir}:q),'gravel-chain-'+dir.toLowerCase());
 }
 add(faced,'gravel-chain-screen');
 // A non-mobile adjacent healer can still cover Gravel before any raid jump.
 // Try a second legal contact for every Blemishine together; retain right-facing.
 let separate=faced;
 const heldBlem=new Set();
 for(const i of blems){
  if(chain.every(k=>!near(keyParts(k),keyParts(separate[i].key)))){heldBlem.add(separate[i].key);continue;}
  const candidates=[...choices[i]].filter(k=>!used.has(k)&&!heldBlem.has(k)&&chain.every(q=>!near(keyParts(q),keyParts(k))));
  const contact=k=>Number(ground.has(k))+Number([...c.ep.fp.profile(i,{key:k,dir:'RIGHT'},false).initial].some(x=>ground.has(x)));
  candidates.sort((a,b)=>contact(b)-contact(a)||Number(separate.some(v=>v.key===a))-Number(separate.some(v=>v.key===b))||keyParts(b)[0]-keyParts(a)[0]);
  for(const k of candidates){const m=place(separate,i,k,'RIGHT');if(m){separate=m;heldBlem.add(k);break;}}
 }
 add(separate,'gravel-separate-healers');
 if(rear){
   // Holding a blocked enemy in front of Gravel and killing it with a
   // strong rear operator are different outcomes. Vary both position and facing.
   const fixed=new Set([ ...chain,...guards.filter(x=>x.i!==rear.i).map(x=>x.k) ]);
   const alternatives=roster.flatMap((u,i)=>{
     if(i===rear.i||!boardEligible(i,back)||fixed.has(separate[i].key)||c.ep.fp.profile(i,{key:back,dir:'LEFT'},false).block<=0)return [];
     const moves=[{unit:i,pos:{key:back,dir:'LEFT'}},{unit:rear.i,pos:{key:separate[i].key,dir:separate[rear.i].dir}}];
     const alt=relocateMany(c.p,separate,moves);if(!alt)return [];
     const p=c.ep.fp.profile(i,alt[i],false);
     const oldBlock=c.ep.fp.profile(rear.i,separate[rear.i],false).block;
     if(c.s.layers?.indomShip>=150?p.block>oldBlock:p.block<oldBlock)return [];
     return [{i,alt,block:p.block,damage:p.dps??0}];
   });
   alternatives.sort((a,b)=>(c.s.layers?.indomShip>=150?1:-1)*(a.block-b.block)||a.damage-b.damage);
   for(const alt of alternatives.slice(0,2))for(const dir of ['LEFT','RIGHT']){
     add(alt.alt.map((q,i)=>i===alt.i?{...q,dir}:q),'gravel-rear-holder-'+dir.toLowerCase());
   }
 }
 // First-contact damage can kill the enemies before Gravel cycles. Rotate
 // free damage or healers away from the first few cells while still covering
 // the downstream lane. Compare this with a real cleanup-facing candidate.
 const close=new Set(tiles.slice(Math.max(0,anchor-1),last+2));
 const downstream=new Set(tiles.slice(last+2));
 for(const withCover of [false,true]){
  const finish=separate.map((q,i)=>{
   if(gravels.some(g=>g.i===i)||blems.includes(i))return q;
   const directions=[q.dir,...['RIGHT','LEFT','UP','DOWN'].filter(dir=>dir!==q.dir)];
   const v=dir=>{
    const x=c.ep.fp.profile(i,{...q,dir},false);
    const heal=(x.healPhases??[]).reduce((a,ph)=>a+chain.filter(k=>ph.grid.has(k)).length*(ph.rate??1)*(ph.weight??1),0);
    const early=[...close].reduce((a,k)=>a+(x.coverage.get(k)||0),0);
    const late=[...downstream].reduce((a,k)=>a+(x.coverage.get(k)||0),0);
    return late-(withCover?0:1.5)*early-2*heal;
   };
   directions.sort((a,b)=>v(b)-v(a));return {...q,dir:directions[0]};
  });
  add(finish,withCover?'gravel-cover-rear':'gravel-delay-damage');
 }

 // A fixed healer can frequently turn away without disturbing the screen.
 for(let i=0;i<guarded.length;i++){
  const p=c.ep.fp.profile(i,faced[i],false);
  if(blems.includes(i)||!p.healer||!p.healPhases?.some(ph=>chain.some(k=>ph.grid.has(k))))continue;
  const dirs=['LEFT','RIGHT','UP','DOWN'].sort((a,b)=>count(a)-count(b));
  function count(dir){return (c.ep.fp.profile(i,{...faced[i],dir},false).healPhases??[]).reduce((s,ph)=>s+chain.filter(k=>ph.grid.has(k)).length,0);}
  add(faced.map((q,j)=>i===j?{...q,dir:dirs[0]}:q),'gravel-chain-healer');
 }
 if(!results.length)add(layout.map((q,i)=>blems.includes(i)?{...q,dir:'RIGHT'}:q),'gravel-chain-contact');
 }
}

// Observe the native outcomes. Total jumps are diagnostic only. An ordinary
// redeploy onto the operator's home square is not an assault landing.
export function gravelBattleEvents({observeHealing=false}={}){
 const result={jumps:0,near:0,nearOrthogonal:0,blemRaid:0,blemHome:0,gravelIndom:0,timeout:0,blockedAtTimeout:0};
 if(observeHealing)result.healedGravel=0;
 function onBattle(b,e){
  const names=new Map(e.pieces.map((piece,i)=>[piece.uid,e.scenario.roster[i].name]));
  const name=u=>u?.side==='ally'&&u?.kind==='op'?names.get(u.uid):undefined;
  if(observeHealing){
   const prev=b._contributionAudit,noop=()=>{};
   b._contributionAudit={gauge:noop,burst:noop,damage:noop,reset:noop,...prev,heal(src,target,hp,...args){
    if(name(src)==='瑕光'&&name(target)==='砾')result.healedGravel+=hp;
    return prev?.heal?.(src,target,hp,...args);
   }};
  }
  const redeploy=b.redeploy;
  b.redeploy=function(u,opts){
   const raid=name(u)==='瑕光'&&u.removeReason==='raid'&&opts?.tile;
   const r=u.tileR,col=u.tileC,ok=redeploy.call(this,u,opts);
   if(raid&&ok&&(u.tileR!==r||u.tileC!==col)){
    result.jumps++;
    const gravel=b.allies(u.ownerId).filter(g=>name(g)==='砾');
    if(gravel.some(g=>Math.max(Math.abs(g.tileR-u.tileR),Math.abs(g.tileC-u.tileC))<=1))result.near++;
    if(gravel.some(g=>Math.abs(g.tileR-u.tileR)+Math.abs(g.tileC-u.tileC)<=1))result.nearOrthogonal++;
   }
   return ok;
  };
  const add=b.addLayers;
  b.addLayers=function(id,bond,n,reason,opts){
   const gain=add.call(this,id,bond,n,reason,opts),actor=name(opts?.source);
   if(actor==='瑕光'&&bond==='raidShip')result.blemRaid+=gain;
   if(actor==='瑕光'&&bond==='kazimierzShip')result.blemHome+=gain;
   if(actor==='砾'&&bond==='indomShip')result.gravelIndom+=gain;
   return gain;
  };
  b.on('battleEnd',()=>{result.timeout+=Number(b.reason==='timeout');});
  const timeout=b._timeout;
  b._timeout=function(...args){
   result.blockedAtTimeout+=b.enemies.filter(u=>u.alive&&u.blockedBy).length;
   return timeout.apply(this,args);
  };
 }
 return {result,onBattle};
}

// Prefer the actual grant recipient, not just a shared row. Another operator
// to the right of the leading Gravel would take Fartooth's grant instead.
function grantsFront(layout,giver,leader){
 const [row,col]=keyParts(layout[leader].key);
 return keyParts(layout[giver].key)[0]===row&&layout.every(q=>{
  const [r,x]=keyParts(q.key);return r!==row||x<=col;
 });
}

export function nearestGravelCandidates(c,alternatives){
 // Score orientations and guards only after the closest legal leading
 // Gravel has been fixed. A shield ahead of her intercepts the lower lane.
 const route=lowerRoute(c);
 const steps=new Map();
 for(const key of route?.tiles??[])if(!steps.has(key))steps.set(key,steps.size);
 const front=layout=>Math.min(...c.s.roster.flatMap((u,i)=>u.name==='砾'?[steps.get(layout[i].key)??Infinity]:[]));
 const nearest=Math.min(...alternatives.map(q=>front(q.layout)));
 let eligible=alternatives.filter(q=>front(q.layout)===nearest);
 const fars=c.s.roster.flatMap((p,i)=>p.name==='远牙'?[i]:[]);
 const sharks=c.s.roster.flatMap((p,i)=>p.name==='归溟幽灵鲨'?[i]:[]);
 const minOpen=Math.min(...eligible.map(row=>row.openLandings??0));
 eligible=eligible.filter(row=>(row.openLandings??0)===minOpen);
 if(!fars.length&&!sharks.length)return eligible;
 const gravel=c.s.roster.flatMap((p,i)=>p.name==='砾'?[i]:[]);
 const scores=eligible.map(({layout})=>{
  const chain=gravel.map(i=>({i,step:steps.get(layout[i].key)})).filter(p=>p.step!=null).sort((a,b)=>a.step-b.step);
  if(!chain.length)return 0;
  const grant=fars.some(i=>grantsFront(layout,i,chain[0].i));
  const rear=[...steps].find(([k,n])=>n>chain.at(-1).step&&near(keyParts(layout[chain.at(-1).i].key),keyParts(k))&&sharks.some(i=>
   c.p.choices[i].some(q=>q.key===k)&&(!route.blockable||route.blockable.has(k))));
  const screened=rear&&sharks.some(i=>layout[i].key===rear[0]);
  return 2*Number(grant)+Number(!!screened);
 });
 const best=Math.max(...scores);return eligible.filter((_,i)=>scores[i]===best);
}

// Armed flyers can hit Gravel without being blocked. Keep ground-contact
// candidates in the same forecast in case a ground bounty dominates the wave.
function flyingSpawn(q){return q.preview?.fly??data.enemies[q.enemyKey]?.isFlyEnemy;}
export function pureGravelAirWave(s){
 const live=(s.wave?.spawns??[]).filter(q=>(q.count??1)>0);
 return live.length>0&&live.every(flyingSpawn);
}
export function gravelAirThreat(s){
 if(!wantsGravelLane(s))return null;
 const spawns=s.wave?.spawns??[];
 let flying=0,total=0,armed=0,splash=false;
 for(const spawn of spawns){
  const n=spawn.count??1,enemy=data.enemies[spawn.enemyKey];total+=n;
  if(!flyingSpawn(spawn))continue;
  flying+=n;if((enemy?.stats?.atk??0)>0){armed+=n;splash||=spawn.enemyKey==='enemy_1112_emppnt'||spawn.enemyKey==='enemy_1112_emppnt_2';}
 }
 return armed&&2*flying>=total?{splash,pure:flying===total}:null;
}

export function wantsGravelFloor(s){
 const stage=data.stages[s.stageId];
 if(!stage||!Object.values(stage.tiles).some(tile=>tile.special==='infection'))return false;
 return pureGravelAirWave(s)||!s.roster.some(u=>u.name==='瑕光');
}

function infectionAt(s,key){
 const stage=data.stages[s.stageId],[row,col]=keyParts(key);
 return stage?.tiles[stage.rows[row]?.[col]]?.special==='infection';
}

// Use actual deployable squares. Some maps have no melee square at the
// nominal midpoint between the two air routes.
function spreadGravel(c,start,gravel,sites){
 const assignments=[],taken=new Set();
 for(const [j,g] of gravel.entries()){
  const [row,col]=sites[j%sites.length];
  const spots=c.p.choices[g.i].filter(q=>q.dir===start[g.i].dir&&!taken.has(q.key));
  const dist=q=>{const [r,x]=keyParts(q.key);return 2*Math.abs(r-row)+Math.abs(x-col);};
  spots.sort((a,b)=>dist(a)-dist(b)||Number(b.key===start[g.i].key)-Number(a.key===start[g.i].key));
  if(!spots.length)return null;
  taken.add(spots[0].key);assignments.push({unit:g.i,pos:spots[0]});
 }
 const swap=relocateMany(c.p,start,assignments);
 if(swap)return swap;
 // A displaced high-ground-only unit may need a third, unoccupied square.
 const assigned=new Set(assignments.map(m=>m.unit));
 for(const [unit,q] of start.entries()){
  if(assigned.has(unit)||!taken.has(q.key))continue;
  const pos=c.p.choices[unit].find(p=>p.dir===q.dir&&!taken.has(p.key)&&!start.some(other=>other.key===p.key));
  if(!pos)return null;
  assignments.push({unit,pos});taken.add(pos.key);
 }
 return relocateMany(c.p,start,assignments);
}

function infectionGravel(c,start,gravel){
 const cells=[...new Set(c.p.choices[gravel[0].i].map(q=>q.key))].filter(k=>infectionAt(c.s,k));
 if(!cells.length)return null;
 const moves=[];
 for(const g of gravel){
  const key=cells.find(k=>c.p.choices[g.i].some(q=>q.key===k&&q.dir===start[g.i].dir)&&!moves.some(m=>m.pos.key===k));
  if(key)moves.push({unit:g.i,pos:{key,dir:start[g.i].dir}});
 }
 return moves.length?relocateMany(c.p,start,moves):null;
}

function yieldAirContact(c,layout,gravel){
 const front=Math.min(...gravel.map(g=>keyParts(layout[g.i].key)[1]));
 const fixed=new Set(gravel.map(g=>g.i));
 let result=layout;
 for(const [i,pos] of layout.entries()){
  if(fixed.has(i)||keyParts(pos.key)[1]<=front)continue;
  const [row]=keyParts(pos.key);
  const free=c.p.choices[i].filter(q=>q.dir===pos.dir&&keyParts(q.key)[1]<front&&!result.some(v=>v.key===q.key))
   .sort((a,b)=>Math.abs(keyParts(a.key)[0]-row)-Math.abs(keyParts(b.key)[0]-row)||keyParts(a.key)[1]-keyParts(b.key)[1]);
  if(free.length)result=relocateMany(c.p,result,[{unit:i,pos:free[0]}])??result;
 }
 return result;
}

export function gravelAirCandidates(c,start){
 const threat=gravelAirThreat(c.s);if(!threat)return [];
 const {splash}=threat;
 const gates=c.p.model.routes.filter(r=>r.fly&&r.n>0&&r.start).map(r=>r.start);
 if(!gates.length)return [];
 const top=Math.max(...gates.map(g=>g[0])),bottom=Math.min(...gates.map(g=>g[0])),right=Math.max(...gates.map(g=>g[1]));
 const center=Math.round((top+bottom)/2);
 const gravel=c.s.roster.map((u,i)=>({u,i})).filter(g=>g.u.name==='砾')
  .sort((a,b)=>Number(c.p.recs[b.i].isGolden)-Number(c.p.recs[a.i].isGolden)||(b.u.items?.length??0)-(a.u.items?.length??0)||a.u.uid-b.u.uid);
 const blem=c.s.roster.findIndex(u=>u.name==='瑕光'),result=[],seen=new Set();
 const fars=c.s.roster.flatMap((u,i)=>u.name==='远牙'?[i]:[]);
 const add=(layout,kind)=>{
  if(!layout||!c.contract.valid(layout)||!c.ep.admissible(layout))return;
  const key=signature(layout);if(seen.has(key))return;
  seen.add(key);result.push({layout,kind});
 };
 const offer=(layout,label)=>{
  if(!layout)return;
  const cleared=yieldAirContact(c,layout,gravel);
  // Keep her grant on a Gravel while moving her firing arc away from the entrance.
  const giver=fars[0];
  if(giver!=null){
   for(const receiver of gravel){
    const [r,col]=keyParts(cleared[receiver.i].key);
    const seats=c.p.choices[giver].filter(q=>q.dir==='LEFT'&&keyParts(q.key)[0]===r&&keyParts(q.key)[1]<col&&!gravel.some(g=>cleared[g.i].key===q.key))
     .sort((a,b)=>keyParts(a.key)[1]-keyParts(b.key)[1]);
    for(const pos of seats){
     const shifted=relocateMany(c.p,cleared,[{unit:giver,pos}]);
     if(shifted&&c.contract.valid(shifted)&&c.ep.admissible(shifted)){add(shifted,label+'-rear-fire');break;}
    }
   }
   add(relocateMany(c.p,cleared,[{unit:giver,pos:{...cleared[giver],dir:'LEFT'}}]),label+'-face-left');
  }
  add(cleared,label+'-yield');add(layout,label);
 };
 const floor=infectionGravel(c,start,gravel);
 offer(floor,'gravel-air-originium');
 const bands=top===bottom?[[bottom,bottom+1,2]]:[[bottom,top-1,2],[bottom,top,3],[bottom,top,2]];
 for(const [a,b,inset] of bands){
  const sites=gravel.map((_,j)=>[j%2?b:a,right-inset-Math.floor(j/2)]);
  offer(spreadGravel(c,start,gravel,sites),'gravel-air-split');
 }
 offer(start,'gravel-air-incumbent');
 for(const row of [center,center-1,center+1]){
  const moves=gravel.map(({i},j)=>({unit:i,pos:{key:(row+(j%2===1?1:0))+','+(right-2-Math.floor(j/2)),dir:start[i].dir}}));
  const variants=[moves];
  if(splash&&blem>=0)variants.push([...moves,{unit:blem,pos:{key:row+','+(right-3),dir:'RIGHT'}}]);
  for(const v of variants){
   const layout=relocateMany(c.p,start,v);if(!layout||!c.contract.valid(layout)||!c.ep.admissible(layout))continue;
   const key=signature(layout);if(seen.has(key))continue;seen.add(key);
   result.push({layout,kind:v===moves?'gravel-air-contact':'gravel-air-contact-splash'});
  }
 }
 return result;
}

// All candidates use the same public forecast seed in each completed panel.
export function compareGravelLane(c,dep,seeds,measure,deadline=Infinity,generate=gravelLaneCandidates){
 const airEnabled=(process.env.KAZ440_LAYOUT??process.env.KAZ440_POLICY)!=='0';
 const threat=airEnabled&&gravelAirThreat(c.s);
 const air=threat?gravelAirCandidates(c,dep.operators):[];
 const pureAir=airEnabled&&wantsGravelLane(c.s)&&pureGravelAirWave(c.s);
 const alternatives=pureAir?[]:generate(c,dep.operators);
 if(!threat&&airEnabled&&wantsGravelLane(c.s)&&wantsGravelFloor(c.s)){
  const gravel=c.s.roster.flatMap((u,i)=>u.name==='砾'?[{i}]:[]).sort((a,b)=>Number(!!c.p.recs[b.i].isGolden)-Number(!!c.p.recs[a.i].isGolden));
  const floor=infectionGravel(c,dep.operators,gravel);
  if(floor&&c.contract.valid(floor)&&c.ep.admissible(floor)){
   air.push({layout:floor,kind:'gravel-originium-contact'});
   if(pureAir&&signature(floor)!==signature(dep.operators))air.push({layout:dep.operators,kind:'incumbent'});
  }
 }
 if(!alternatives.length&&!air.length)return {dep,kind:'incumbent',panels:0,calls:0};
 const ground=alternatives.length?nearestGravelCandidates(c,alternatives):[];
 const trials=[...air,...ground].map(({layout,kind})=>({dep:completeDeployment(c.s,layout,{mode:'repair',previous:dep}),kind,score:0,heal:0}));
 // Prefer a valid chain with protected healers even when the budget expires
 // before the first forecast. Interleave anchors so an early cutoff has variety.
 const safe=trials.find(trial=>trial.kind.startsWith('gravel-separate-healers'))??trials[0];
 const groups=new Map();
 for(const trial of trials){
  const slots=c.s.roster.flatMap((u,i)=>u.name==='砾'?[trial.dep.operators[i].key]:[]).join('|');
  if(!groups.has(slots))groups.set(slots,[]);
  groups.get(slots).push(trial);
 }
 const columns=[...groups.values()], order=[safe];
 for(let i=0;i<Math.max(...columns.map(v=>v.length));i++){
  for(const group of columns)if(group[i]&&group[i]!==safe)order.push(group[i]);
 }
 const rank=(a,b)=>b.score-a.score||(pureAir?0:a.heal-b.heal);
 let active=order,winner=safe,panels=0,calls=0;
 for(const seed of seeds){
  const observed=[];
  for(const trial of active){
   if(performance.now()>=deadline)break;
   observed.push([trial,measure(trial.dep,seed)]);calls++;
  }
  if(observed.length===0)break;
  // For a partial second panel, only compare layouts that have the same
  // observations. The previous winner is always first and stays eligible.
  for(const [trial,v] of observed){trial.score+=v.score;trial.heal+=v.healedGravel??0;}
  const ranked=observed.map(([trial])=>trial).sort(rank);
  winner=ranked[0];if(observed.length<active.length)break;
  panels++;active=ranked.slice(0,Math.min(4,ranked.length));
 }
 return {...winner,panels,calls};
}
