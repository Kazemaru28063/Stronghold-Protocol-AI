import {frontOf} from './relations-v127.mjs';
import {relocateMany} from './strategy-repair.mjs';
import {layerGainRoom} from '../operations-cover/layer-cap.mjs';

const xy=key=>key.split(',').map(Number);
const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const legal=(c,l)=>l&&c.contract.valid(l)&&c.ep.admissible(l);

// Compare actual preparation ledgers. A higher-valued edge may not silently
// remove another already-earned, positively priced layer or production trigger.
function ledger(c,l){
 const p=c.p, result=p.staticGrowth(l), gains={};
 for(const [bond,n] of Object.entries(result.gains)){
  const weight=p.s.weights?.bonds?.[bond]??p.s.weights?.layer??1;
  if(weight>0)gains[bond]=weight*Math.min(n,layerGainRoom(bond,p.s.layers?.[bond]??0),p.s.weights?.bondGainCaps?.[bond]??Infinity);
 }
 return {gains,production:result.talentReward,total:Object.values(gains).reduce((a,b)=>a+b,result.talentReward)};
}
function preserves(before,after){
 return after.production>=before.production&&Object.entries(before.gains).every(([id,n])=>(after.gains[id]??0)>=n);
}
export function facePreparation(c,start,{nearby=false}={}){
 let layout=start;
 for(const [i,gs] of c.p.gs.entries()){
  if(!gs.some(g=>g.effectKey.startsWith('SERVER_FRONT_SAME_EFFECT_')||g.effectKey==='SERVER_TRIGGER_FRONT_COUNT'||g.effectKey==='SERVER_TRIGGER_ANOTHER'&&g.bbStr.scope==='front'||g.effectKey==='SERVER_ADD_BOND_POSITION'))continue;
  const before=ledger(c,layout),origin=xy(layout[i].key);
  let best=layout,score=before.total,travel=Infinity;
  for(const q of c.p.choices[i]){
   const steps=distance(origin,xy(q.key));
   if(steps>(nearby?1:0)||steps&&layout.some(v=>v.key===q.key)||q.key===layout[i].key&&q.dir===layout[i].dir)continue;
   const trial=layout.slice();trial[i]=q;
   const after=ledger(c,trial);
   if(after.total<=before.total||after.total<score||after.total===score&&steps>=travel||!preserves(before,after)||!legal(c,trial))continue;
   best=trial;score=after.total;travel=steps;
  }
  layout=best;
 }
 return layout;
}

// The sacrifice role is useful on first contact, before other blockers intercept.
// Restrict the move to two empty tiles' distance. Healing and existing productive
// edges enter the comparison, while actual deaths are always measured in battle.
export function sacrificeUnits(c){
 return c.s.midCoverDemand?.gravelSacrifice?c.ep.fp.sources.flatMap((s,i)=>s.def.charId==='char_237_gravel'?[i]:[]):[];
}
export function sacrificeSites(c,start){
 return sacrificeUnits(c).flatMap(i=>sacrificeSitesFor(c,start,i)).sort((a,b)=>b.score-a.score);
}
function sacrificeSitesFor(c,start,i){
 const {p,ep}=c;
 const origin=xy(start[i].key),before=ledger(c,start);
 const peers=start.map((q,j)=>ep.fp.profile(j,q,false));
 const contact=key=>{
  let pressure=0;
  for(const r of p.model.routes){
   const at=r.tiles.indexOf(key);if(r.fly||at<0)continue;
   const screened=start.some((q,j)=>{const stop=r.tiles.indexOf(q.key);return j!==i&&peers[j].block>0&&stop>=0&&stop<at;});
   pressure+=r.n*(screened?.25:1)*(1-at/r.tiles.length);
  }
  const healing=peers.flatMap((p,j)=>j===i?[]:p.healPhases??[]).filter(h=>h.global||h.grid?.has(key)).reduce((n,h)=>n+h.rate*(h.weight??1),0);
  return pressure/(1+healing/Math.max(1,peers[i].stats.maxHp*.08));
 };
 const baseline=contact(start[i].key),out=[];
 for(const q of p.choices[i]){
  if(q.dir!==start[i].dir||distance(origin,xy(q.key))>2||start.some(v=>v.key===q.key))continue;
  const score=contact(q.key);if(score<=baseline)continue;
  const layout=start.slice();layout[i]=q;
  if(legal(c,layout)&&preserves(before,ledger(c,layout)))out.push({layout,score:score-baseline});
 }
 return out.sort((a,b)=>b.score-a.score);
}

// Reserve the three Aegir bodies AND an outside food tile together. Try the
// damage carrier before and after a support in the chain. For larger subtrees
// leafFirstSeeds retains responsibility for splitting and protecting Pith.
export function rowFeedingAnchors(c,start){
 const {p,ep}=c,members=ep.members;
 if(members.length!==3||!p.active.includes('egirShip'))return [];
 const rowProducer=members.find(i=>p.gs[i].some(g=>g.bbStr?.conditionkey==='character_same_row'||g.bbStr?.add_method==='same_row'));
 if(rowProducer===undefined)return [];
 const foods=start.map((_,i)=>i).filter(i=>!members.includes(i));
 const legalPos=p.choices.map(choices=>new Set(choices.map(q=>q.key)));
 const road=p.model.routes,occupied=new Map(start.map((q,i)=>[q.key,i])),out=[];
 const other=members.filter(i=>i!==rowProducer);
 for(const order of [[rowProducer,...other],[rowProducer,...other.toReversed()],[...other,rowProducer],[...other.toReversed(),rowProducer]]){
  for(const anchor of p.choices[order[0]]){
   if(anchor.dir!=='LEFT'&&anchor.dir!=='RIGHT')continue;
   const keys=[anchor.key];for(let j=1;j<4;j++)keys.push(frontOf(...xy(keys.at(-1)),anchor.dir).join(','));
   if(!order.every((i,j)=>legalPos[i].has(keys[j])))continue;
   for(const food of foods){
    if(!legalPos[food].has(keys[3]))continue;
    const assignments=[...order,food].map((unit,j)=>({unit,pos:{key:keys[j],dir:j===3?start[unit].dir:anchor.dir}}));
    const layout=relocateMany(p,start,assignments);if(!layout)continue;
    const first=ep.fp.profile(order[0],layout[order[0]],false);
    let score=0;
    for(const [j,i] of order.entries()){
     const r=ep.fp.profile(i,layout[i],false);
     for(const route of road){
      const weight=route.n/Math.max(1,route.tiles.length);
      for(const tile of route.tiles){
       if(!route.fly||r.baseAir||r.skillAir)score+=weight*(r.coverage.get(tile)||0);
      }
      // Surviving or reviving members can hold the same lane as the vortex.
      if(route.tiles.includes(keys[j]))score+=weight*Math.min(r.stats.maxHp,first.stats.maxHp)*.04;
     }
    }
    // The tier paid by the outside food is known; preserve deployable combatants
    // when two equally valuable food tiles exist.
    const foodTier=p.recs[food].tier;
    out.push({layout,score,foodTier,foodAttack:ep.fp.sources[food].base.atk,displaced:keys.filter(k=>occupied.has(k)&&!assignments.some(a=>a.unit===occupied.get(k))).length});
   }
  }
 }
 out.sort((a,b)=>b.foodTier-a.foodTier||b.score-a.score||b.foodAttack-a.foodAttack||a.displaced-b.displaced);
 return out.filter(x=>legal(c,x.layout)).slice(0,4);
}

export function openingAnchor(c,start){
 const row=rowFeedingAnchors(c,start)[0];
 // With two sacrifices, moving just one can block the other's lane or change
 // interception order. Offer both to combat instead of imposing either move.
 const contact=sacrificeUnits(c).length===1?sacrificeSites(c,row?.layout??start)[0]:null;
 const faced=facePreparation(c,contact?.layout??row?.layout??start,{nearby:true});
 return row?placeCoreMedic(c,faced):faced;
}

// Keep the already seated devour tree intact. Give a flexible medic a seat
// where it can actually reach the high-output body, then use its facing for
// the best preparation trigger attainable at that level of coverage.
function placeCoreMedic(c,start){
 const {ep,p}=c,locked=new Set(ep.contract(start).nodes);
 let layout=start;
 for(const i of start.keys()){
  if(locked.has(i)||!ep.fp.profile(i,layout[i],false).healPhases?.length)continue;
  const before=ledger(c,layout),origin=xy(layout[i].key);
  const carry=ep.members.reduce((a,b)=>ep.fp.profile(a,layout[a],false).dps>=ep.fp.profile(b,layout[b],false).dps?a:b);
  const quality=l=>{
   const phases=ep.fp.profile(i,l[i],false).healPhases;
   const reach=phases.reduce((n,h)=>n+(h.global||h.grid.has(l[carry].key)?h.weight??1:0),0);
   return [reach,ledger(c,l).total,-l.filter((q,j)=>q.key!==layout[j].key).length,-distance(origin,xy(l[i].key))];
  };
  let best=layout,value=quality(layout);
  for(const q of p.choices[i]){
   if([...locked].some(j=>layout[j].key===q.key))continue;
   const l=relocateMany(p,layout,[{unit:i,pos:q}]);if(!l||!preserves(before,ledger(c,l))||!legal(c,l))continue;
   const v=quality(l),diff=v.findIndex((x,j)=>Math.abs(x-value[j])>1e-8);
   if(diff>=0&&v[diff]>value[diff]){best=l;value=v;}
  }
  layout=best;
 }
 return layout;
}

// Move the whole swallow component, including its outside food. This also
// preserves already constructed forks on larger boards.
export function* shiftFeedingTree(c,start){
 if(c.ep.members.length<2)return;
 const tree=c.ep.contract(start);
 for(const [dr,dc] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const moves=tree.nodes.map(unit=>{
   const [r,col]=xy(start[unit].key);return {unit,pos:{key:(r+dr)+','+(col+dc),dir:start[unit].dir}};
  });
  const layout=relocateMany(c.p,start,moves);
  if(legal(c,layout))yield {layout,kind:'shift-feeding-tree'};
 }
}
