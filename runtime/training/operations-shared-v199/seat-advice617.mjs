// Student can reorder a tie; it cannot create a request or change protection,
// promotion consent, purchase price, refresh, tier or survival thresholds.
import weights from './seat-weights617.mjs';
import {seatFeatures} from './seat-features617.mjs';
function live(o,ctx){
 return process.env.SP_STOCK617==='advice'&&ctx.inventoryPriority?.stock?.road&&
  o.public.round>=4&&o.public.round<=9&&o.own.nextEnemies?.length;
}
function annotate(ctx,kind,a,b,gap){
 (ctx.best.advice617??=[]).push({kind,from:a,to:b,gap:Math.round(1000*gap)/1000});
}
function bestTie(o,c,ctx,options,dir){
 const ignored=new Set(options.map(x=>x.uid).filter(Boolean));
 const all=ctx.inventoryPriority.stock.cards;
 const field=ctx.best.selectedUids.filter(id=>!ignored.has(id)).map(id=>all.find(x=>x.uid===id)?.p)
    .filter(Boolean).slice(0,(o.own.deployCap??8)-1);
 const pred=options.map(card=>{
  const f=seatFeatures(o,c,field,card);
  return Object.keys(f).reduce((n,k)=>n+f[k]*(weights.coef[k]??0),0)*dir;
 });
 const index=pred.indexOf(Math.max(...pred)),gap=pred[index]-pred[0];
 return Number.isFinite(gap)&&gap>=weights.margin&&index?{index,gap}:null;
}
function reorder(o,c,ctx,list,kind,key,dir){
 if(!live(o,ctx)||list.length<2)return;
 const groups=new Map();
 list.forEach((x,i)=>{
  const g=key(x);if(!g)return;
  if(!groups.has(g))groups.set(g,[]);
  groups.get(g).push(i);
 });
 for(const ii of groups.values()){
  if(ii.length<2||new Set(ii.map(i=>list[i].id)).size===1)continue;
  const top=bestTie(o,c,ctx,ii.map(i=>list[i]),dir);
  if(!top)continue;
  const a=ii[0],b=ii[top.index];
  annotate(ctx,kind,list[a].id,list[b].id,top.gap);
  [list[a],list[b]]=[list[b],list[a]];
 }
}
export function adviseSales617(o,c,ctx,rows,rank){
 if(!live(o,ctx))return;
 const s=ctx.inventoryPriority.stock,byUid=new Map(s.cards.map(x=>[x.uid,x]));
 reorder(o,c,ctx,rows,'sale',x=>{
  const v=byUid.get(x.uid);
  if(!v||v.kind==='core'||v.finance||v.pair||v.gear||v.gold||x.spentGold||x.surplusToGold)return;
  return [rank(x),v.kind,v.p.zone, c.chess[x.id].sellPrice??1].join('/');
 },-1);
 rows.forEach((r,i)=>r.order=i);
}
function credentials(c,ip,x){
 const card=c.chess[x.id];
 if(!card||card.isGolden||ip.groups.has(card.canonicalFullName)||card.bonds.includes('investShip'))return;
 return ip.goals.filter(([b])=>card.bonds.includes(b)&&!(b==='skillfulShip'&&ip.needs.aspirationalSkill))
   .map(([b])=>b).join('+');
}
export function adviseRequests617(o,c,ctx,rows){
 if(!live(o,ctx))return;
 reorder(o,c,ctx,rows,'buy',x=>{
  if(x.purpose!=='side-member'||x.acquire!=='use'||x.priority>=180||x.currentCore)return;
  const group=credentials(c,ctx.inventoryPriority,x);
  return group?[group,x.price,x.priority,x.urgency].join('/'):null;
 },1);
 rows.forEach((r,i)=>r.suggestedOrder=i);
}
export function adviseReward617(o,c,ctx,rows,priority,returnValue){
 if(!live(o,ctx)||o.own.shop.rewardOffer?.source!=='merge'||rows.length<2)return;
 const lead=rows[0];
 if(!lead.id||lead.needed||lead.completesKazStarter||priority(lead)>=140)return;
 const key=x=>{
  if(x.needed||x.completesKazStarter||!x.id||priority(x)!==priority(lead))return;
  const group=credentials(c,ctx.inventoryPriority,x);
  if(group==null||priority(x)>0&&!group)return;
  const r=returnValue(o,c,x.id);
  return [group,r.cash,r.refreshes].join('/');
 };
 const k=key(lead);
 if(k)reorder(o,c,ctx,rows,'reward',x=>key(x)===k?k:null,1);
}
