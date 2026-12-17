// Fixed roster. Public geometry only. Battle measurements are downstream.
import {bossProblem}from '../../placement/boss-geometry.mjs';
import {swallowingTree}from '../../placement/placement-doctrine.mjs';
import {skeleton}from '../skeleton.mjs';
import {seed}from '../common.mjs';
const xy=k=>k.split(',').map(Number);
const log=n=>Math.log1p(Math.max(0,n||0));
const key=a=>a.map(x=>x.key+x.dir).join('/');
const sum=a=>a.reduce((x,y)=>x+y,0);
const carry={pith:'克莱门莎',jessica:'克莱门莎',emperor:'玛恩纳',duyaoye:'赤刃明霄陈',chiave:'荒芜拉普兰德'};
// A hero can be important even if unable to hit the leader from the incumbent.
export function contextFor(m,options){
 const ep=bossProblem(m.boss,m.boss.focusSeat??0,null,options),sk=skeleton(m,[{d:m.fallback,source:'fallback'}]);
 const structure=a=>JSON.stringify([swallowingTree(a,m.c.ep.members).edges,swallowingTree(a,ep.members).edges]);
 const rank=ep.analyze(m.fallback.operators).units.map((v,i)=>[+(m.s.roster[i].name===carry[m.q.k]),+!!m.c.p.recs[i].isGolden,Math.max(v.offDps,v.onDps),i]);
 let primary=rank.filter(v=>v[0]).sort((a,b)=>b[1]-a[1]||b[2]-a[2])[0];
 primary=(primary||rank.sort((a,b)=>b[2]-a[2])[0])[3];
 const features=a=>{
  const v=ep.analyze(a),u=v.units,input=u.map(()=>0),risk=u.map(()=>0);
  for(const link of v.healing.links)input[link.target]+=link.amount;
  for(const site of v.bossRisk.sites){
   risk[site.unit]+=site.penalty;
   for(const j of site.victims)risk[j]+=site.penalty/(1+site.victims.length);
  }
  const unit=u[primary],body=v.targets.find(t=>t.boss);
  const danger=risk[primary];
  const hp=i=>Math.max(1,u[i].stats.maxHp);
  const front=i=>u[i].road;
  const [r,c]=xy(a[primary].key);
  const other=sum(u.map((x,i)=>i===primary?0:x.bossDps));
  const contacts=u.filter((x,i)=>i!==primary&&front(i));
  const hit=u.filter(x=>x.bossDps>50);
  const f=[
   log(v.bossDps/5000),log(v.escortFire/5000),log(v.healing.useful/300),v.stranded/2,v.contactRisk/4,v.spacing/20,v.bossRisk.penalty/4,
   log(unit.bossDps/2000),log(other/2000),log(unit.escortValue/1000),+unit.unreachableBoss,log(input[primary]/100),+front(primary),
   log(danger),risk.filter(x=>x>0).length/6,log(sum(input)/300),log(sum(input.map((x,i)=>front(i)?x:0))/100),
   hit.length/6,sum(hit.map(x=>log(x.bossDps/1000)))/10,sum(u.map((x,i)=>log(x.bossDps/1000)*Number(input[i]>50)))/10,
   contacts.length/4,log(sum(contacts.map(x=>x.stats.maxHp))/5000),log(Math.max(0,...contacts.map(x=>x.stats.def))/200),u.filter(x=>x.unreachableBoss).length/5,
   (r-10.5)/2,(c-6.5)/4,Math.hypot(r-body.center[0],c-body.center[1])/6,Math.abs(r-body.center[0])/4,
   sum(u.map((v,i)=>risk[i]*Math.min(2,2500/hp(i))))/10,unit.devour.ancestors.length/6,log(v.static/100),
   sk.r.inspect(a).pairs/2,log(Math.max(...u.map(x=>x.bossDps))/2000),v.value/100,
  ].map(z=>Number.isFinite(z)?z:0);
  return {f,value:v.value};
 };
 return {m,sk,ep,primary,features,structure};
}
export function changes(op,other){return op.map((x,i)=>key([x])!==key([other[i]])?i:-1).filter(i=>i>=0)}
export function neighbors(ctx,d,{stop=()=>false,limit=120}={}){
 const {m,ep,sk,structure,features,primary}=ctx,ops=d.operators;
 const base=features(ops),links=structure(ops),pairs=sk.r.inspect(ops).pairs;
 const candidates=[],seen=new Set([key(ops)]);
 const choices=m.c.p.choices,byCell=new Map(ops.map((v,i)=>[v.key,i]));
 const cell=choices.map(opts=>new Map(opts.map(x=>[key([x]),x])));
 function offer(a,kind){
  const sig=key(a);
  if(seen.has(sig)||!m.valid(a)||structure(a)!==links||!ep.admissible(a)||sk.r.inspect(a).pairs<pairs)return;
  seen.add(sig);candidates.push({a,kind,changed:changes(ops,a)});
 }
 const shift=(p,r,c)=>{const [y,x]=xy(p.key);return {...p,key:(y+r)+','+(x+c)}};
 for(const [dr,dc]of [[0,1],[0,-1],[1,0],[-1,0]]){
  const group=Array.from(new Set(ep.members.concat(m.c.ep.members)));
  for(const g of [group,ops.map((_,i)=>i)]){
   if(g.length<2)continue;
   const a=ops.slice();for(const i of g)a[i]=shift(ops[i],dr,dc);
   offer(a,'translate');
  }
 }
 for(let i=0;i<ops.length;i++){
  if(stop())break;
  const p=ops[i],[r,c]=xy(p.key);
  for(const q of choices[i]){
   const [y,x]=xy(q.key),dist=Math.abs(r-y)+Math.abs(c-x);
   if(!dist&&p.dir===q.dir)continue;
   if(dist>1&&q.dir!==p.dir)continue;
   if(dist>2&&i!==primary)continue;
   const a=ops.slice(),j=byCell.get(q.key);a[i]=q;
   if(dist&&j!==undefined){
    const exchange=cell[j].get(p.key+ops[j].dir);
    if(!exchange)continue;a[j]=exchange;
   }
   offer(a,!dist?'face':j===undefined?'walk':'swap');
  }
 }
 // Round robin over target units to keep late seats reachable.
 const groups=new Map();
 for(const v of candidates){
  const id=v.kind==='translate'?-1:v.changed[0];if(!groups.has(id))groups.set(id,[]);groups.get(id).push(v);
 }
 const buckets=[...groups.entries()].sort((a,b)=>Number(b[0]===primary)-Number(a[0]===primary)).map(([i,g])=>g);
 const rows=[];
 for(let n=0;n<candidates.length&&rows.length<limit&&!stop();n++){
  let any=false;
  for(const group of buckets){
   if(!group[n])continue;
   if(rows.length>=limit||stop())break;
   any=true;
   const v=group[n],{f,value}=features(v.a);
   rows.push({...v,f,value});
  }
  if(!any)break;
 }
 return {base,rows};
}
export function propose(ctx,d,opts={}){
 const {base,rows}=neighbors(ctx,d,opts);
 const retained=[],seen=new Set();
 const take=(row,origin)=>{
  if(!row||seen.has(row))return;
  seen.add(row);retained.push({...row,origin});
 };
 const best=fn=>rows.reduce((x,v)=>!x||fn(v)>fn(x)?v:x,null);
 take(best(x=>x.value),'geometry');
 take(best(x=>x.f[0]),'coverage');
 take(best(x=>x.f[7]+x.f[11]-x.f[13]-x.f[12]),'primary');
 take(best(x=>x.f[8]+x.f[19]-x.f[6]),'team');
 take(best(x=>x.f[16]-x.f[4]-x.f[6]),'protection');
 for(const kind of ['translate','face','swap','walk']){
  const other=rows.filter(x=>x.kind===kind&&!seen.has(x));
  if(other.length)take(other[seed(ctx.m.q,'local-training-'+kind,0)%other.length],kind);
 }
 const remaining=rows.filter(x=>!seen.has(x)).sort((a,b)=>b.value-a.value);
 for(const i of [0,1,Math.floor(remaining.length/2),remaining.length-1])if(retained.length<10)take(remaining[i],'spread');
 return {base,retained:retained.slice(0,10),rows};
}
