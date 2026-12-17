// Public road geometry only. A second Merchant shares the team's DP, so
// do not assume both will hold a lane for the entire fight.
import {signature} from '../../placement/environment.mjs';
import {traits} from '../night601/mechanics.mjs';
const point=k=>k.split(',').map(Number);
const swire=v=>v.id==='chess_char_3_04_a'||v.id==='chess_char_3_04_b';
// The merchant drain is installed when units are built in boardOrder,
// before Battle.start deploys by column. Only ties use the left column.
const order=(a,b)=>b[0]-a[0]||a[1]-b[1];
export function variants(m,sk,d){
 const ids=m.s.roster.flatMap((x,i)=>swire(x)?[i]:[]);
 if(m.boss||ids.length<2)return [];
 const traffic=new Map();
 for(const {f,r,n} of traits(m).path){
  if(!f.walk)continue;
  for(const k of new Set(r.tiles))traffic.set(k,(traffic.get(k)||0)+n*f.walk);
 }
 if(!traffic.size)return [];
 const op=d.operators,at=op.map(o=>point(o.key)),cover=k=>traffic.get(k)||0;
 const first=ids.slice().sort((a,b)=>order(at[a],at[b]))[0];
 const isGold=i=>Number(m.s.roster[i].id.endsWith('_b'));
 const bestCover=Math.max(...traffic.values());
 // Try minimal changes first. If both are off the main path the same
 // one-move neighbourhood can also move the lead merchant onto a lane.
 if(cover(op[first].key)===bestCover&&ids.every(h=>h===first||at[h][1]>at[first][1]))return [];
 const candidates=new Map();
 for(const i of ids)for(const tile of new Set(m.c.p.choices[i].map(o=>o.key))){
  if(tile===op[i].key)continue;
  const j=op.findIndex(o=>o.key===tile);
  if(j>=0&&ids.includes(j)&&isGold(i)===isGold(j))continue;
  const now=op.map(o=>({...o}));
  if(j>=0)now[j].key=op[i].key;
  now[i].key=tile;
  const xy=now.map(o=>point(o.key));
  const lead=ids.slice().sort((a,b)=>order(xy[a],xy[b]))[0];
  const flow=cover(now[lead].key);
  if(!flow||flow<cover(op[first].key))continue;
  const separate=ids.every(h=>h===lead||xy[h][1]>xy[lead][1]);
  if(flow<bestCover&&flow<=cover(op[first].key))continue;
  if(flow===cover(op[first].key)&&!separate&&isGold(lead)<=isGold(first))continue;
  if(!m.valid(now)||!sk.accepts(now))continue;
  const dist=Math.abs(xy[i][0]-at[i][0])+Math.abs(xy[i][1]-at[i][1]);
  const value=[flow/bestCover,+separate,isGold(lead),+(now[lead].key===op[lead].key),+(cover(tile)>0),-dist,+(j<0)];
  const kind=now[lead].key===op[lead].key?'delay':'anchor';
  const prior=candidates.get(kind);
  const diff=prior&&value.map((x,h)=>x-prior.value[h]).find(x=>x!==0);
  if(!prior||diff>0)candidates.set(kind,{now,value,kind});
 }
 return [...candidates.values()].sort((a,b)=>b.value[0]-a.value[0]||b.value[1]-a.value[1]||b.value[2]-a.value[2]||b.value[3]-a.value[3])
 .map(x=>({name:'merchant-'+x.kind,d:m.make(x.now,d)}));
}
export function offerMerchants(z){
 const {m,base,pool}=z;
 if(m.boss||m.s.roster.filter(swire).length<2||z.elapsed()>=z.limit*.72)return;
 const options=variants(m,base.sk,pool.choose);
 if(!options.length)return;
 const prev=pool.queue, seen=new Set();
 // Single-budget challenge: the no-trial result remains the original
 // proposal. A geometry heuristic alone cannot remove it from the race.
 pool.queue=[prev[0],...options,...prev.slice(1)].filter(x=>{
  const key=signature(x.d);
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 });
 for(const [k,v]of Object.entries(pool.picks)){
  if(v>=0)pool.picks[k]=pool.queue.findIndex(x=>signature(x.d)===signature(prev[v].d));
 }
 z.ms=z.elapsed();
}
