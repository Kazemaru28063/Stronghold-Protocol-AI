import fs from 'node:fs';
import {assets}from'../../operations-cover/identity.mjs';
import {openingFighterBenefit}from'../opening538/nominate.mjs';

export const active588=()=>['learn','combined','open','mid','final','pilot'].includes(process.env.SUPPLEMENT588);
const sum=a=>a.reduce((x,y)=>x+y,0);
const clip=(n,min=0,max=1)=>Math.max(min,Math.min(n,max));
const stats=r=>r.stats??{};
function screen(c,held,enemy){
 const shooting=r=>r.dmgType!=='heal'&&r.profession!=='MEDIC';
 const rate=r=>(stats(r).atk||0)*((stats(r).aspd||100)/100)/Math.max(.4,stats(r).bat||1)/400;
 const dps=r=>shooting(r)?rate(r):0;
 const value=f=>sum(held.map(f));
 return {dps:value(dps),magic:value(r=>r.dmgType==='arts'?dps(r):0),heal:value(r=>shooting(r)?0:rate(r)),fly:value(r=>r.canHitFly?dps(r):0),
 block:value(r=>r.position==='MELEE'?stats(r).blockCnt||0:0),
 armor:value(r=>r.position==='MELEE'?Math.min(2,(stats(r).maxHp||0)/1400)*clip(1+(stats(r).def-enemy)/400,.1,1.4):0),
 range:value(r=>r.position==='RANGED'?dps(r):0)};
}
// Every input is computed on a real public purchase page, before resolving a slot.
export function features588(o,c,slot){
 const u=o.own,w=u.nextEnemies,z=u.shop.slots[slot],r=c.chess[z.id],t=o.public.round;
 const held=assets(o).filter(p=>p.kind==='chess'&&p.ownerUid==null).map(p=>c.chess[p.id]).filter(Boolean);
 const names=held.map(p=>p.canonicalFullName),n=held.length;
 const num=sum(w.map(q=>q.count))||1;
 const avg=f=>sum(w.map(q=>q.count*f(q,c.enemies?.[q.enemyKey]?.stats??{})))/num;
 const air=avg(q=>+!!q.fly),def=avg((q,s)=>s.def||0),hp=avg((q,s)=>s.maxHp||0),atk=avg((q,s)=>s.atk||0);
 const elite=avg(q=>+!!q.elite),rush=avg((q,s)=>s.moveSpeed??.8);
 const pressure=clip(Math.log(1+num*hp/18000)/1.5,.25,2);
 const base=screen(c,held,atk),card=screen(c,[r],atk);
 const f={add:1,stage:(t-3)/3,low:clip((18-u.lp)/15),bounty:+w.some(q=>q.source==='bounty'),pressure,fly:air,elite,
   rushed:rush*pressure,def:clip(def/500),atk:clip(atk/650),few:clip((5-n)/3,-1,1),empty:clip((u.deployCap-n)/4),
   weak:pressure*3/(1+base.dps),noBlock:(1-air)*2/(1+base.block),noAir:air/(1+base.fly),noHeal:1/(1+base.heal),
   dps:card.dps,arts:card.magic,armor:card.armor,block:card.block/2,heal:card.heal,range:card.range,
   stop:card.armor*(1-air)/(1+base.armor),firstHeal:card.heal/(1+base.heal),
   clear:card.dps*pressure/(1+base.dps),pierce:card.magic*clip(def/350)/(1+base.magic),
   airCoverage:card.fly*air/(1+base.fly),airMiss:air*+!card.fly,tier:r.tier-1,
   duplicate:+names.includes(r.canonicalFullName),prior:clip(openingFighterBenefit(names,r.canonicalFullName),-2,2)};
 for(const b of r.bonds??[]){
  if(o.public.disabledBonds?.includes(b)||c.bonds[b]?.countsHand)continue;
  const owned=new Set(held.filter(x=>x.bonds?.includes(b)).map(x=>x.canonicalFullName));
  const l=owned.size;owned.add(r.canonicalFullName);
  const levels=c.bonds[b]?.thresholds??[];
  const gain=+levels.some(k=>l<k&&owned.size>=k);
  const layers=u.bonds.find(x=>x.bondId===b)?.layers||0;
  if(gain)f.unlock=(f.unlock||0)+1;
  if(levels.some(k=>owned.size>=k))f.buffed=(f.buffed||0)+clip(layers/35);
 }
 f['card/'+r.canonicalFullName]=1;
 return f;
}
let policy;
export function blend588(gain,est){return gain+(est-gain)*policy.blend;}
export function estimate588(o,c,slot){
 policy??=JSON.parse(fs.readFileSync(new URL(process.env.SP_LOCK629?
   '../../placement595/release629/cover.json':'./night588/policy.json',import.meta.url)));
 const f=features588(o,c,slot);
 return sum(Object.keys(f).map(k=>f[k]*(policy.coef[k]??0)));
}
let prev='';
export function log588(o,kind,rec){
 if(!process.env.SUPPLEMENT_LOG588)return;
 const key=JSON.stringify([o.public.round,o.own.funds,o.own.shop.slots.map(s=>s&&!s.sold?s.id:null),kind,rec]);
 if(prev!==key)fs.appendFileSync(process.env.SUPPLEMENT_LOG588,key+'\n');prev=key;
}
export function spare588(o,c,f,inventory,memory){
 if(!active588()||process.env.SUPPLEMENT588==='open')return [];
 const u=o.own,t=o.public.round,s=u.shop;
 if(t<4||t>8||u.funds<2||u.funds>3||s.rewardOffer||s.frozen||u.personalChoice||memory.transitionBuys||u.temp.some(Boolean)||f.purchases.length||!u.hand.includes(null))return [];
 if(f.items.some(x=>x.retain||x.purchaseForLater)||s.freeRefreshes>0)return [];
 const reserve=f.nextKeyTier>s.level&&u.funds>=s.upgradePrice?s.upgradePrice:0;
 const held=inventory.units.filter(p=>c.chess[p.id]);if(held.length>=u.deployCap)return [];
 const seen=new Set(held.map(p=>c.chess[p.id].baseId));
 const a=s.slots.flatMap((z,i)=>{
  if(z?.kind!=='chess'||z.sold||z.price>u.funds-reserve||seen.has(c.chess[z.id]?.baseId)||!c.chess[z.id]?.stats||memory.retiredPurchaseIds?.includes(z.id))return [];
  const value=estimate588(o,c,i),cost=Math.max(1,z.price-(c.chess[z.id].sellPrice||1));
  return [{slot:i,id:z.id,shopRole:'temporary',value,net:value-.28*cost}];
 }).sort((x,y)=>y.net-x.net);
 if(!a.length)return [];
 const threshold=policy.gate*(u.lp<10?.5:1);
 const choose=a[0].net>=threshold;
 log588(o,'mid',[choose,a.map(z=>[z.slot,+z.net.toFixed(3)])]);
 return choose?[{slot:a[0].slot,id:a[0].id,shopRole:'temporary'}]:[];
}
