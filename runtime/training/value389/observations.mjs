import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {bondPrice,lossCost,kazLayerGoals} from './value.mjs';
import {layerGainRoom} from '../operations-cover/layer-cap.mjs';

export const dir=path.dirname(fileURLToPath(import.meta.url));
export const routeNames={yan:'炎',sargon:'萨尔贡',aegir:'阿戈尔',siracusa:'叙拉古',kazimierz:'卡西米尔'};
export const modes={mode_single_abyss:'单人绝境',mode_multi_abyss:'车队绝境'};
const family={band_emperor:'kazimierz',band_chiave:'siracusa',band_pith:'aegir',band_pepe:'sargon',band_duyaoy:'yan'};
const major={yanShip:'yan',sargonShip:'sargon',egirShip:'aegir',siracusaShip:'siracusa',kazimierzShip:'kazimierz',
 lateranoShip:'laterano',kjeragShip:'kjerag',victoriaShip:'victoria'};
function boardRoute(panel){
 const counted=Object.keys(major).map(id=>({id,n:panel[id]?.count||0})).sort((a,b)=>b.n-a.n);
 return counted[0].n>=3&&counted[0].n>counted[1].n&&panel[counted[0].id]?.active?major[counted[0].id]:null;
}
export const avg=arr=>arr.length?arr.reduce((s,n)=>s+n,0)/arr.length:null;
export const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
export const lines=f=>fs.existsSync(f)?fs.readFileSync(f,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse):[];
export function layerDelta(route,a,b,t,bans,version){
 const detail={};
 for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
   const x=a[id]||0,d=(b[id]||0)-x;
   const start=d>=0?x:b[id]||0;
   const target=route==='kazimierz'?(kazLayerGoals[id]??Infinity):Infinity;
   const pos=Math.sign(d)*Math.min(Math.abs(d),layerGainRoom(id,start),Math.max(0,target-start));
   if(pos)detail[id]=pos*bondPrice(route,id,route==='kazimierz'?start:x,t,bans,version);
 }
 return detail;
}
export function entryScores(rows,route,version){
 const out=[];let before={},hp=rows[0]?.lp,total=0,growth=0,hpPrice=0;
 for(const row of rows){
   const r=row.round;if(r!==out.length+1)break;
   const parts=layerDelta(route,before,row.layers,r,row.disabledBonds||[],version);
   const layer=Object.values(parts).reduce((s,v)=>s+v,0),loss=lossCost(hp,Math.max(0,hp-row.lp));
   growth+=layer;hpPrice+=loss;total+=layer-loss;
   out.push({r,layer,loss,score:layer-loss,total,growth,hpPrice,lp:row.lp,parts});
   before=row.layers;hp=row.lp;
 }
 return out;
}
// Entry snapshots end before the lethal combat. Count that combat, but never
// credit the artificial keepalive preparation which may follow it.
export function terminalBattleScore(game,turns,route,seat,version){
 if(game.firstDeath==null||game.firstDeath>=14)return null;
 const charge=game.charges.find(v=>v.round===game.firstDeath&&v.seat===seat);
 const settlement=game.settlements.find(v=>v.round===game.firstDeath)?.seats.find(v=>v.seat===seat);
 const start=turns.find(v=>v.round===game.firstDeath);
 assert(charge&&settlement&&start,'Missing natural terminal accounting');
 const after={...start.layers};
 for(const [b,n] of Object.entries(settlement.layerGains||{}))after[b]=(after[b]||0)+n;
 const gains=layerDelta(route,start.layers,after,game.firstDeath,start.disabledBonds||[],version);
 const growth=Object.values(gains).reduce((n,v)=>n+v,0),cost=lossCost(charge.shadowBefore,charge.charge);
 return {round:game.firstDeath,growth,cost,net:growth-cost,lp:charge.shadowAfter,
  scope:'Actual lethal-round combat gains and native HP charge. No protected next-prep income, purchases or layers credited.'};
}
export function humanReference(realized=false){
 const root=path.resolve(dir,'../../recordings/human-battles'), seats=new Map();
 const stats={files:0,eligible:0,duplicates:0,unmapped:0,incomplete:0,negativeLayerSteps:0,latest:null};
 for(const file of fs.readdirSync(root,{recursive:true}).filter(x=>/r\d+-s\d+-(normal|boss|hidden)\.json$/.test(x)).sort()){
   const {audit:a,player:p,battle:b}=read(path.join(root,file));stats.files++;
   if(!modes[b.modeId]||!p.connected||a.source!=='human-live-server'||a.controller!=='human'||a.automatedSinceMatchStart!==false||a.capturePoint!=='after-prep-end-before-battle-start-effects')continue;
   const route=family[p.bandId]??null;if(!route&&!realized){stats.unmapped++;continue;}
   const day=file.slice(0,10);if(!stats.latest||day>stats.latest)stats.latest=day;
   const k=[a.matchId,p.seat].join('/');
   if(!seats.has(k))seats.set(k,{room:a.matchId,seat:p.seat,route,mode:b.modeId,at:new Map()});
   const s=seats.get(k);assert.equal(s.route,route);assert.equal(s.mode,b.modeId);
   const row={round:b.round,lp:p.lp,layers:p.layers,disabledBonds:b.disabledBonds,observedRoute:boardRoute(p.bonds)};
   if(s.at.has(b.round)){assert.deepEqual(row,s.at.get(b.round),'conflicting duplicate');stats.duplicates++;continue;}
   stats.eligible++;s.at.set(b.round,row);
 }
 const buckets=new Map(),pairs=new Map();
 for(const s of seats.values()){
   const ordered=[...s.at.values()].sort((a,b)=>a.round-b.round),scores=entryScores(ordered,s.route);
   const conditional=realized?Object.fromEntries(Object.keys(routeNames).map(route=>[route,entryScores(ordered,route)])):null;
   if(!realized&&scores[13]){
     const k=s.mode+'/'+s.route;if(!pairs.has(k))pairs.set(k,new Map());
     const byRoom=pairs.get(k);if(!byRoom.has(s.room))byRoom.set(s.room,[]);
     byRoom.get(s.room).push(scores[13].total-scores[8].total);
   }
   stats.incomplete+=ordered.length-scores.length;
   for(let i=1;i<scores.length;i++)for(const [id,n] of Object.entries(ordered[i-1].layers))if((ordered[i].layers[id]||0)<n)stats.negativeLayerSteps++;
   for(let index=0;index<scores.length;index++){
     let sample=scores[index],route=s.route;
     if(realized){
       route=ordered[index].observedRoute;
       if(!routeNames[route]||index===0||ordered[index-1].observedRoute!==route)continue;
       sample=conditional[route][index];
     }
     const k=[s.mode,route,sample.r].join('/');if(!buckets.has(k))buckets.set(k,new Map());
     const rooms=buckets.get(k);if(!rooms.has(s.room))rooms.set(s.room,[]);rooms.get(s.room).push(sample);
   }
 }
 const rows=[];
 for(const [k,rooms] of buckets){
   const [mode,route,t]=k.split('/'),groups=[...rooms.values()];
   const nums=name=>avg(groups.map(g=>avg(g.map(v=>v[name]))));
   rows.push({mode,route,r:Number(t),rooms:groups.length,seats:groups.reduce((n,g)=>n+g.length,0),
    total:nums('total'),period:nums('score'),growth:nums('growth'),hpCost:nums('hpPrice'),hp:nums('lp')});
 }
 const paired=Array.from(pairs,([k,byRoom])=>{const [mode,route]=k.split('/');
   return {mode,route,from:9,to:14,rooms:byRoom.size,delta:avg([...byRoom.values()].map(avg))};});
 return {stats,paired,rows:rows.sort((a,b)=>a.mode.localeCompare(b.mode)||a.route.localeCompare(b.route)||a.r-b.r)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const ref=humanReference();fs.writeFileSync(path.join(dir,'human-means.json'),JSON.stringify(ref,null,1));
 fs.writeFileSync(path.join(dir,'human-realized-means.json'),JSON.stringify(humanReference(true),null,1));
 console.log(ref.stats);
 for(const r of ref.rows.filter(x=>[9,14,15].includes(x.r)))console.log(r.mode,r.route,r.r,r.rooms,r.total.toFixed(1));
}
