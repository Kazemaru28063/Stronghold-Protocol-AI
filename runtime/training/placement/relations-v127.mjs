import {planningView} from './planning-view.mjs';
// v127 isolated: actual preparation ledgers guide relation proposals.
// Public-state, typed relation proposals. Surrogates generate layouts; only the real
// engine's linear layer-minus-leak score selects battle candidates.
import {prepare,applyLayout,defaultLayout,data,legalChoices,dirs,rng,signature} from './environment.mjs';
import {predictedProductionTrigger,productionEffectKeys,talentTriggerVersion} from './talent-trigger-value.mjs';
import {attachNativeLanes} from './review-web/native-lanes.mjs';
import {nativeRouteGeometry} from './route-contact.mjs';
import {attachTerrain} from './terrain-guidance.mjs';
import {layerGainRoom} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/shared/constants.js';
import {requireActiveOf} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/content/garrisons/meta.js';
const game=new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/',import.meta.url);
const {frontOf}=await import(new URL('server/sim/dir.js',game));
const {pieceBonds}=await import(new URL('server/match/bondsMeta.js',game));
const {planLayout,LAYOUT_PARAMS,REHEARSAL_VARIANTS,rehearse,rangeRec,rangeTiles,fieldModel,effDps}=await import(new URL('server/match/bot.js',game));
export {frontOf};
export function shipped(s,{fullPrep=false}={}){
 const e=prepare(s,68271);try{if(fullPrep)applyLayout(e,defaultLayout(s));e.m.botRehearsal=3;const plans=REHEARSAL_VARIANTS.map(v=>planLayout(e.m,e.ps,e.pieces,{...LAYOUT_PARAMS,...v}));
 const best=rehearse(e.m,e.ps,e.pieces,plans);if(e.logs.length)throw Error(JSON.stringify(e.logs));
 return e.pieces.map(p=>({key:best.get(p.uid),dir:best.dirs.get(p.uid)||'RIGHT'}));}finally{e.dispose();}
}
const split=x=>String(x||'').split(',').filter(Boolean);
const supported=new Set(['SERVER_ADD_BOND','SERVER_ADD_BOND_CHESS_ALL','SERVER_ADD_BOND_IN_HAND','SERVER_ADD_BOND_POSITION','SERVER_ADD_BOND_METHOD','SERVER_ADD_MULTIPLE_BOND','SERVER_ADD_BOND_ROUND_COIN_COST','SERVER_ADD_REFRESH_CNT_MULTIPLIER_BOND_LAYER','SERVER_ADD_BOND_ACTIVATED_MOST_LAYER','SERVER_ADD_ACT_BOND_DIFF_LV_MOST_LAYER','SERVER_FRONT_SAME_EFFECT_PREP_FIN','SERVER_FRONT_SAME_EFFECT_PREP_START']);
for(const key of productionEffectKeys)supported.add(key);
supported.add('SERVER_TRIGGER_ANOTHER');supported.add('SERVER_TRIGGER_FRONT_COUNT');
export function problem(s,base=defaultLayout(s)){
 if(s.planningWave)s=planningView(s);
 const e=prepare(s);try{
 if(!s.wave)s={...s,wave:structuredClone(e.m.wave)};
 const choices=e.pieces.map((_,i)=>legalChoices(e,i).flatMap(key=>dirs.map(dir=>({key,dir}))));
 applyLayout(e,base);
 const recs=e.pieces.map(p=>rangeRec(e.ps,e.ps.gd.chess(p.id))),bonds=e.pieces.map(p=>pieceBonds(e.ps.gd,p));
 const active=new Set(Object.keys(e.ps.bonds).filter(id=>e.ps.bonds[id].active));
 const repeatOnGain=e.m.dispatcher.investRepeat.bind(e.m.dispatcher),investor=e.ps.bonds.investShip;
 const gs=recs.map(c=>c.garrisonIds.map(id=>data.garrisons[id]).filter(g=>!(s.humanState?.skipCapturedPrepEnd&&g.eventType==='SERVER_PREP_FIN')));
 const nativeGeometry=nativeRouteGeometry(e),model=attachTerrain(attachNativeLanes(fieldModel(e.m,e.ps),s.wave,data.enemies,s.planningStage||e.m.stage,nativeGeometry),nativeGeometry),cache=new Map(),stats=s.roundStats||{};
 const benchPieces=e.ps.hand.filter(x=>x?.kind==='chess'),benchBonds=benchPieces.map(x=>pieceBonds(e.ps.gd,x));
 const geometry=choices.map((cc,i)=>new Map(cc.map(p=>{const cover=new Set(rangeTiles(recs[i],...p.key.split(',').map(Number),p.dir));
 return [p.key+':'+p.dir,{cover,dps:effDps(model,recs[i]),block:recs[i].position==='MELEE'?recs[i].stats.blockCnt:0,heal:recs[i].attackKind==='heal',air:!!recs[i].canHitFly}];})));
 const activeB=i=>(bonds[i]||[]).filter(b=>active.has(b));
 const neighbor=(layout,i,k=1)=>{const p=layout[i];if(!p)return -1;const key=frontOf(...p.key.split(',').map(Number),p.dir,k).join(',');return layout.findIndex(p=>p?.key===key);};
 // Explicitly a partial deterministic garrison compiler: unknown and non-layer
 // economic effects are exposed separately, never silently declared zero-value.
 function staticGrowth(layout,{onlyUnit=null,copyTargets=null,onlyEvent=null}={}){
   let gains={},unknown=new Set(),relations=[],production=[],talentTriggers=[];const add=(bb,n,requireActive=true)=>{for(const b of bb)if(data.bonds[b]&&(!requireActive||active.has(b))&&n>0)gains[b]=(gains[b]||0)+layerGainRoom((s.layers[b]||0)+(gains[b]||0),n);};
   const value=(g,i,event,depth=0,copiedFrom=null)=>{
     if(depth>8){unknown.add('copy-cycle');return;}
     const b=g.bb||{},t=g.bbStr||{},k=g.effectKey,ra=requireActiveOf(g);
     if(!supported.has(k)||(productionEffectKeys.has(k)&&k!=='SERVER_POOL_EQUIP'&&s.weights?.talentTriggerVersion!==talentTriggerVersion)){unknown.add(k);return;}
     if(k.startsWith('SERVER_FRONT_SAME_EFFECT_')){
       const j=copyTargets?.[i]??neighbor(layout,i);if(j<0)return;
       let target=j,visited=new Set([i]);
       for(let c=0;c<8;c++){
         if(target<0||visited.has(target))return;visited.add(target);
         const arr=gs[target].filter(x=>x.eventType===event);if(!arr.length)return;
         if(arr.every(x=>x.effectKey===k)){target=neighbor(layout,target);continue;}
         const before=Object.values(gains).reduce((a,b)=>a+b,0);
         for(const x of arr)value(x,i,event,depth+1,target);
         relations.push({source:i,target:j,type:'copy',event,gain:Object.values(gains).reduce((a,b)=>a+b,0)-before});return;
       }return;
     }
     switch(k){
       case 'SERVER_POOL_CHAR':case 'SERVER_MOST_BOND':case 'SERVER_POOL_EQUIP':{const trigger=predictedProductionTrigger({s,recs},layout,g,i,copiedFrom);if(!trigger)break;talentTriggers.push(trigger);production.push({source:i,event,pool:t.pool,count:Math.min(10,b.count||1),golden:/_b$/.test(g.garrisonId||''),certainInventory:false,kind:k==='SERVER_POOL_EQUIP'?'equipment':'operator',garrisonId:g.garrisonId,scope:'Production trigger only; no future item/card identity or currency value.'});break;}
       case 'SERVER_ADD_BOND_IN_HAND':for(const bb of benchBonds)add(bb,b.count);break;
       case 'SERVER_ADD_BOND':add(split(t.bond),b.count,ra);break;
       case 'SERVER_ADD_MULTIPLE_BOND':split(t.bond).forEach((id,j)=>add([id],+split(t.count)[j]||0,ra));break;
       case 'SERVER_ADD_BOND_CHESS_ALL':add(bonds[i],b.count,ra);break;
       case 'SERVER_ADD_BOND_POSITION':{add(activeB(i),b.count);const j=neighbor(layout,i,t.dir==='behind'?-1:1);if(j>=0){add(activeB(j),b.count);relations.push({source:i,target:j,type:t.dir,event,gain:activeB(j).length*b.count});}break;}
       case 'SERVER_ADD_BOND_METHOD':{
         let n=0;switch(t.add_method){case 'round_gain_char':n=stats.gainedChess||0;break;case 'shoplv':n=s.shopLevel??6;break;case 'hand_count':n=benchPieces.length;break;case 'same_row':n=layout.filter(p=>p&&p.key.split(',')[0]===layout[i].key.split(',')[0]).length;break;case 'same_bond_diff_lv':for(const id of split(t.bond)){add([id],new Set(recs.filter((_,j)=>bonds[j].includes(id)).map(c=>c.tier)).size*(b.multi||1),ra);}return;default:unknown.add(k+':'+t.add_method);}
         add(split(t.bond),n*(b.multi||1),ra);break;}
       case 'SERVER_ADD_BOND_ROUND_COIN_COST':add(split(t.bond),Math.floor((stats.spent||0)/Math.max(1,b.count||1))*(b.layer||0),ra);break;
       case 'SERVER_ADD_REFRESH_CNT_MULTIPLIER_BOND_LAYER':add(split(t.bond),Math.min((stats.refreshes||0)*(b.multiplier||0),b.max_layer||Infinity),ra);break;
       case 'SERVER_TRIGGER_ANOTHER':case 'SERVER_TRIGGER_FRONT_COUNT':{
         const childEvent=t.event||'SERVER_GAIN',targets=[];
         if(k==='SERVER_TRIGGER_FRONT_COUNT'||t.scope==='front'){for(let step=1;step<=(k==='SERVER_TRIGGER_FRONT_COUNT'?Math.min(8,b.count||1):1);step++){const j=neighbor(layout,i,step);if(j>=0)targets.push(j);}}
         else{const candidates=layout.flatMap((_,j)=>j!==i&&gs[j].some(g=>g.eventType===childEvent)?[j]:[]).sort((a,b)=>{const x=layout[a].key.split(',').map(Number),y=layout[b].key.split(',').map(Number);return y[0]-x[0]||y[1]-x[1];});if(candidates[0]!==undefined)targets.push(candidates[0]);}
         const multiplier=childEvent==='SERVER_GAIN'?repeatOnGain({bonds:{investShip:investor?{...investor,layers:investor.layers+(gains.investShip||0)}:null}}):1;
         for(const j of targets){const before=Object.values(gains).reduce((a,b)=>a+b,0);for(let repeat=0;repeat<multiplier;repeat++)for(const child of gs[j].filter(g=>g.eventType===childEvent))value(child,j,childEvent,depth+1);relations.push({source:i,target:j,type:'trigger',event,triggerEvent:childEvent,gain:Object.values(gains).reduce((a,b)=>a+b,0)-before});}break;}
       case 'SERVER_ADD_BOND_ACTIVATED_MOST_LAYER':case 'SERVER_ADD_ACT_BOND_DIFF_LV_MOST_LAYER':{
         const id=[...active].sort((a,b)=>(s.layers[b]||0)-(s.layers[a]||0))[0];if(id)add([id],k==='SERVER_ADD_BOND_ACTIVATED_MOST_LAYER'?b.count:new Set(recs.filter((_,j)=>bonds[j].includes(id)).map(c=>c.tier)).size*(b.multi||1));break;}
     }
   };
   for(const event of ['SERVER_PREP_FIN','SERVER_PREP_START'])if(!onlyEvent||onlyEvent===event)for(let i=0;i<recs.length;i++)if(onlyUnit==null||onlyUnit===i)for(const g of gs[i].filter(g=>g.eventType===event))value(g,i,event);
   return {talentTriggers,talentReward:talentTriggers.reduce((n,x)=>n+x.score,0),value:talentTriggers.reduce((n,x)=>n+x.score,0)+Object.entries(gains).reduce((a,[id,n])=>a+n*(s.weights?.bonds?.[id]??s.weights?.layer??1),0),rawValue:Object.values(gains).reduce((a,b)=>a+b,0),gains,relations,production,unknown:[...unknown]};
 }
 const battleTags=gs.map(arr=>arr.filter(g=>g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND'&&split(g.bbStr.bond_id).some(id=>active.has(id))));
 function battleEdges(layout){let value=0,links=[];const applied=new Set();for(let i=0;i<recs.length;i++)for(const g of gs[i])if(g.effectKey==='act1autochess_gar_event_addition_cnt'){
   const j=neighbor(layout,i);if(j>=0&&battleTags[j].length){const extra=g.bb.extra_cnt||1,stackKey=j+':'+g.garrisonId,v=applied.has(stackKey)?0:battleTags[j].length*extra;applied.add(stackKey);value+=v;links.push({source:i,target:j,type:'battleAmplifier',extra,stackKey,proxyValue:v});}
 }return {value,links};}
 // Same style of path-exposure approximation as original bot. It is a proposal
 // heuristic, not a calibrated combat evaluator and not a changed reward.
 function combat(layout){
   const units=layout.map((p,i)=>p?{p,...geometry[i].get(p.key+':'+p.dir)}:null).filter(Boolean);let killed=0;
   for(const rt of model.routes){let exposure=0,blocked=false;for(const k of rt.tiles){let duration=rt.tileTime;const blocker=units.find(u=>u.p.key===k&&u.block>0);
     if(!rt.fly&&blocker){duration+=4*blocker.block*(blocked?.5:1)*(1+.5*Math.min(2,units.filter(u=>u.heal&&u.cover.has(k)).length));blocked=true;}
     exposure+=duration*units.filter(u=>!u.heal&&(!rt.fly||u.air)&&u.cover.has(k)).reduce((a,u)=>a+u.dps,0);
   }killed+=rt.n*(1-Math.exp(-exposure/(1.5*rt.hp)));}return killed;
 }
 function summary(layout){const sig=signature(layout);if(cache.has(sig))return cache.get(sig);const st=staticGrowth(layout),dy=battleEdges(layout),co=combat(layout);
 const x={static:st.value,talentTriggers:st.talentTriggers,talentReward:st.talentReward,combat:co,battleProxy:dy.value,unknown:st.unknown,relations:[...st.relations,...dy.links],gains:st.gains};if(cache.size<100000)cache.set(sig,x);return x;}
 function score(layout,{combatWeight=8,edgeWeight=2}={}){const x=summary(layout);return x.static+combatWeight*x.combat+edgeWeight*x.battleProxy;}
 // Edge candidates are AND/OR proposals, not a one-to-one matching: one target
 // may accept several supporters. Copying positional effects adds a third node.
 const edgeGroups=[];
 for(let i=0;i<recs.length;i++)for(const g of gs[i]){
   let options=[];
   if(g.effectKey==='SERVER_ADD_BOND_POSITION')options=recs.map((_,j)=>({source:i,target:j,k:g.bbStr.dir==='behind'?-1:1,weight:activeB(j).reduce((n,id)=>n+layerGainRoom(s.layers[id]||0,g.bb.count||0)*(s.weights?.bonds?.[id]??s.weights?.layer??1),0),type:'position'})).filter(x=>x.target!==i&&x.weight>0);
   if(g.effectKey.startsWith('SERVER_FRONT_SAME_EFFECT_'))options=recs.flatMap((_,j)=>{if(j===i)return[];const fact=staticGrowth(base,{onlyUnit:i,copyTargets:{[i]:j},onlyEvent:g.eventType}),opportunities=fact.production.filter(x=>x.kind==='equipment').reduce((n,x)=>n+x.count,0),weight=fact.value+Math.min(2,opportunities)*.5;return weight>0?[{source:i,target:j,k:1,weight,type:'copy',event:g.eventType,gains:fact.gains,production:fact.production,executorBonds:bonds[i],ledger:{...stats},scope:'Actual ledger with donor effect and copier identity; random equipment only a bounded proposal priority.'}]:[];});
   if(g.effectKey==='act1autochess_gar_event_addition_cnt')options=recs.map((_,j)=>({source:i,target:j,k:1,weight:battleTags[j].length*2,type:'battle'})).filter(x=>x.target!==i&&x.weight>0);
   if(['SERVER_TRIGGER_ANOTHER','SERVER_TRIGGER_FRONT_COUNT'].includes(g.effectKey)&&(g.bbStr.scope==='front'||g.effectKey==='SERVER_TRIGGER_FRONT_COUNT'))options=recs.flatMap((_,j)=>j===i?[]:Array.from({length:g.effectKey==='SERVER_TRIGGER_FRONT_COUNT'?Math.min(8,g.bb.count||1):1},(_,n)=>({source:i,target:j,k:n+1,weight:gs[j].filter(x=>x.eventType===(g.bbStr.event||'SERVER_GAIN')&&supported.has(x.effectKey)).length*6,type:'trigger'}))).filter(x=>x.weight>0);
   if(options.length)edgeGroups.push(options);
 }
 const prepCorrectionRelevant=gs.flat().some(g=>['SERVER_PREP_FIN','SERVER_PREP_START'].includes(g.eventType)&&(['SERVER_TRIGGER_ANOTHER','SERVER_TRIGGER_FRONT_COUNT'].includes(g.effectKey)||(!requireActiveOf(g)&&(['SERVER_ADD_BOND','SERVER_ADD_MULTIPLE_BOND','SERVER_ADD_BOND_METHOD','SERVER_ADD_BOND_ROUND_COIN_COST','SERVER_ADD_REFRESH_CNT_MULTIPLIER_BOND_LAYER'].includes(g.effectKey)?split(g.bbStr?.bond).some(b=>!active.has(b)):g.effectKey==='SERVER_ADD_BOND_CHESS_ALL'&&bonds.some(bs=>bs.some(b=>!active.has(b)))))));
 return {s,recs,gs,bonds,active:[...active],choices,base,geometry,model,neighbor,staticGrowth,summary,score,edgeGroups,prepModelVersion:127,prepCorrectionRelevant};
 }finally{e.dispose();}
}

export function pairRepair(p,base,random,{sweeps=2,combatWeight=8,edgeWeight=2,randomPairs=false,preserve=()=>true}={}){
 let current=structuredClone(base),v=p.score(current,{combatWeight,edgeWeight});
 const trySet=(candidate)=>{if(!preserve(candidate))return;const nv=p.score(candidate,{combatWeight,edgeWeight});if(nv>v+1e-8){v=nv;current=candidate;}};
 for(let sweep=0;sweep<sweeps;sweep++){
   const order=[...current.keys()]; // Stable identity; rotate start using public search RNG.
   const start=Math.floor(random()*order.length);order.push(...order.splice(0,start));
   for(const i of order){const taken=new Set(current.filter((_,j)=>j!==i).map(x=>x.key));for(const a of p.choices[i])if(!taken.has(a.key)){const next=current.slice();next[i]=a;trySet(next);}}
   const edges=p.edgeGroups.map(g=>g[Math.floor(random()*g.length)]);
   if(randomPairs)for(let z=0;z<Math.min(3,current.length);z++){const i=Math.floor(random()*current.length),j=(i+1+Math.floor(random()*(current.length-1)))%current.length;edges.push({source:i,target:j,k:1});}
   for(const {source:i,target:j,k} of edges){const fixed=new Set(current.filter((_,q)=>q!==i&&q!==j).map(x=>x.key));
     for(const a of p.choices[i]){if(fixed.has(a.key))continue;const key=frontOf(...a.key.split(',').map(Number),a.dir,k).join(',');if(fixed.has(key))continue;
       for(const b of p.choices[j])if(b.key===key){const next=current.slice();next[i]=a;next[j]=b;trySet(next);}}
   }
 }
 return current;
}

export function sampleEdges(p,random,drop=0){return p.edgeGroups.filter(()=>random()>=drop).map(g=>{
 let v=random()*g.reduce((a,b)=>a+b.weight,0);return g.find(x=>(v-=x.weight)<=0)||g.at(-1);
});}
// Bounded CSP embedding with forward constraints and all-different occupancy.
// Failure means search budget exhausted OR infeasible; never claim proof unless exhausted.
export function embed(p,edges,random,{maxNodes=2500,combatWeight=8,anchorTargets=false}={}){
 const n=p.recs.length,out=Array(n).fill(null),used=new Set();let nodes=0,best=null,bestScore=-Infinity,solutions=0;
 const degree=i=>edges.filter(e=>e.source===i||e.target===i).length;
 const priority=i=>edges.filter(e=>e.target===i).reduce((n,e)=>n+(e.weight||1),0);
 const order=[...out.keys()].sort((a,b)=>(anchorTargets?priority(b)-priority(a):0)||degree(b)-degree(a));
 const satisfies=(i,x)=>edges.every(e=>{
   if(e.source!==i&&e.target!==i)return true;const a=e.source===i?x:out[e.source],b=e.target===i?x:out[e.target];
   return !a||!b||frontOf(...a.key.split(',').map(Number),a.dir,e.k).join(',')===b.key;
 });
 function dfs(depth){if(++nodes>maxNodes||solutions>=8)return;if(depth===n){solutions++;const v=p.score(out,{combatWeight});if(v>bestScore){bestScore=v;best=out.slice();}return;}
   const i=order[depth],cs=p.choices[i].filter(x=>!used.has(x.key)&&satisfies(i,x));
   // Preserve useful existing combat geometry, but sample multiple embeddings.
   const keyed=cs.map(x=>({x,v:(x.key===p.base[i].key?2:0)+(x.dir===p.base[i].dir?.1:0)+random()})).sort((a,b)=>b.v-a.v);
   for(const {x} of keyed){out[i]=x;used.add(x.key);dfs(depth+1);used.delete(x.key);out[i]=null;if(nodes>maxNodes||solutions>=8)break;}
 }
 dfs(0);return {layout:best,nodes,solutions,exhausted:nodes<=maxNodes&&solutions<8,edges};
}

export function graphProposals(p,seed,{count=8,drop=.3,maxNodes=2500,preserveEdges=false}={}){
 const random=rng(seed),out=[],attempts=[];
 for(let i=0;i<count;i++){
   const edges=sampleEdges(p,random,i===0?0:drop);const result=embed(p,edges,random,{maxNodes,anchorTargets:preserveEdges});
   attempts.push({edges,nodes:result.nodes,solutions:result.solutions,exhausted:result.exhausted,success:!!result.layout});
   if(result.layout)out.push(pairRepair(p,result.layout,random,{sweeps:1,combatWeight:[2,8,16][i%3],preserve:!preserveEdges?()=>true:l=>edges.every(e=>frontOf(...l[e.source].key.split(',').map(Number),l[e.source].dir,e.k).join(',')===l[e.target].key)}));
 }
 return {layouts:out,attempts};
}
