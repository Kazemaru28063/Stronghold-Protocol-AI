// Aegir candidate construction: choose terminal sites/facing first, attach sibling
// and optional secondary support leaf, THEN grow the shared trunk toward fodder.
// No character-name template; tiles, kit roles and raw inherited ATK determine it.
import {signature} from './environment.mjs';
import {frontOf} from './relations.mjs';
import {terminalRanking} from './placement-doctrine.mjs';
const xy=k=>k.split(',').map(Number);
const front=p=>frontOf(...xy(p.key),p.dir).join(',');
export function leafFirstSeeds(ep,base,count=20,{diverse=false,wide=false,maxGenerated=Infinity,shouldStop=()=>false}={}){
 // Opening strategy cards can activate Aegir with only two real operators.
 // A two-node directed chain is already a valid tree; requiring three here
 // left the network without a fallback for legitimate poor early rosters.
 if(ep.members.length<2)return [];
 const p=ep.p,members=ep.members,sources=ep.fp.sources;
 const legal=p.choices.map(cc=>new Set(cc.map(x=>x.key+':'+x.dir)));
 const positions=p.choices.map(cc=>new Map([...new Set(cc.map(x=>x.key))].map(k=>[k,cc.filter(x=>x.key===k)])));
 const power=i=>{const r=ep.fp.profile(i,base[i],false);return r.dps/Math.max(1,r.stats.atk)+r.control+ (r.regen>0?.2:0);};
 const terminalRank=ep.doctrine?(ep.terminalRanking?.(base)||terminalRanking(ep,base)):null;
 const ranked=terminalRank?terminalRank.map(x=>x.i):members.slice().sort((a,b)=>power(b)-power(a));
 const supports=members.filter(i=>sources[i].pr.auraRatio>0);
 const tileCache=new Map();
 function advantage(i,pos){
  const ck=i+':'+pos.key+':'+pos.dir;if(tileCache.has(ck))return tileCache.get(ck);
  const r=ep.fp.profile(i,pos,false),native=ep.fp.profile(i,base[i],false);let value=0;
  for(const rt of p.model.routes){
   const covered=rt.tiles.flatMap((k,t)=>r.coverage.get(k)>0?[t]:[]),road=rt.tiles.indexOf(pos.key);
   if(covered.length)value+=Math.min(6,covered.length)*(1+r.dps/Math.max(1,native.dps))*.5;
   if(!rt.fly&&road>=0&&r.block>0){
    const lead=covered.length?road-1-covered[0]:-2;
    value-=Math.max(0,2-lead)*Math.min(3,r.incoming*8/r.stats.maxHp);
   }
   if(road<0)value+=1; // Ground-legal off-path pockets are useful too.
  }
  tileCache.set(ck,value);return value;
 }
 const out=[],seen=new Set();
 const emit=(placed,used,next)=>{
  // A nonmember root can supply inherited ATK/layers, but is not mandatory.
  const rest=base.flatMap((_,i)=>!placed.has(i)?[i]:[]);
  const available=rest.filter(i=>positions[i].has(next)),deathFood=diverse?available.filter(i=>p.gs[i].some(g=>/event_selfdead$/.test(g.effectKey)&&String(g.bbStr?.bond_id||'').split(',').some(b=>p.active.includes(b)))):[];
  const roots=[null,...new Set([...deathFood,...available.sort((a,b)=>sources[b].base.atk-sources[a].base.atk).slice(0,3)])];
  for(const root of roots){
   const l=base.slice(),taken=new Set(used),remain=rest.slice();for(const [i,pos] of placed)l[i]=pos;
   if(root!==null&&!taken.has(next)){
    l[root]=positions[root].get(next).slice().sort((a,b)=>advantage(root,b)-advantage(root,a))[0];taken.add(next);remain.splice(remain.indexOf(root),1);
   }
   // Only the highest-scoring free square is used. Visit it once, preserving
   // the original option order for ties, and precompute the patients per root.
   const patients=ep.doctrine?[...placed,...(wide&&root!==null?[[root,l[root]]]:[])].map(([j,pp])=>{
    const other=ep.fp.profile(j,pp,false),negative=p.active.includes('indomShip')&&/^chess_char_2_12_/.test(sources[j].id);
    return {key:pp.key,noHeal:other.noHeal,value:negative?-8:Math.min(3,other.dps/400+other.block*.3)};
   }):[];
   let okay=true;
   for(const i of remain){
    let best=null,score=-Infinity;
    for(const pos of p.choices[i]){
     if(taken.has(pos.key))continue;
     const r=ep.fp.profile(i,pos,false);let support=0;
     if(r.healPhases?.length)for(const patient of patients)for(const ph of r.healPhases){
      if((ph.global||ph.grid.has(patient.key))&&(ph.kind==='regen'||!patient.noHeal))support+=ph.weight*patient.value;
     }
     const value=advantage(i,pos)+(pos.key===base[i].key?.6:0)+support;
     if(best===null||value>score){score=value;best=pos;}
    }
    if(!best){okay=false;break;}l[i]=best;taken.add(best.key);
   }
   if(!okay||!l.every((pos,i)=>legal[i].has(pos.key+':'+pos.dir))||ep.admissible&&!ep.admissible(l))continue;
   const sig=signature(l);if(!seen.has(sig)){seen.add(sig);out.push(l);}
  }
 };
 // The inherited-DPS estimate is a priority, not permission to be a terminal.
 // Preserve the requested Pith leaf and one different output/air alternative.
 const protectedLeaves=members.filter(i=>sources[i].def?.charId==='char_616_pithst');
 const mainOptions=[...new Set([...protectedLeaves,...ranked.filter(i=>!supports.includes(i))])].slice(0,3);
 construction:for(const [mainIndex,main] of mainOptions.entries()){
  const mainCap=Number.isFinite(maxGenerated)?Math.ceil(maxGenerated*(mainIndex+1)/mainOptions.length):Infinity;
  const siblings=[null,...new Set([...protectedLeaves,...ranked].filter(i=>i!==main&&!supports.includes(i)))].slice(0,4);
  const opts=p.choices[main].slice().sort((a,b)=>advantage(main,b)-advantage(main,a));
  // Multiple good terminal squares survive; a single favorite can be unchainable.
  const chainable=opts.filter(pos=>members.some(i=>i!==main&&positions[i].has(front(pos))));
  const starts=wide?chainable:chainable.slice(0,16);
  mainConstruction:for(const start of starts)for(const sibling of siblings){
   if(shouldStop())break construction;
   if(out.length>=mainCap)break mainConstruction;
   const trunkStart=front(start),other=sibling===null?[null]:p.choices[sibling].filter(pos=>pos.key!==start.key&&front(pos)===trunkStart).sort((a,b)=>advantage(sibling,b)-advantage(sibling,a)).slice(0,2);
   for(const second of other){
    const placed=new Map([[main,start]]),used=new Set([start.key]);if(second){placed.set(sibling,second);used.add(second.key);}
    const secondary=[null];
    // A support leaf may consume the primary OR a sibling; requiring a sibling
    // first omitted the simplest high-inheritance bard + main-carry structure.
    for(const parent of [start,...(second?[second]:[])])for(const i of supports.filter(i=>!placed.has(i))){
     const pp=p.choices[i].filter(pos=>!used.has(pos.key)&&pos.key!==trunkStart&&front(pos)===parent.key)
      .sort((a,b)=>{const score=pos=>{const r=ep.fp.profile(i,pos,false);return (r.healGrid.has(start.key)?4:0)+(second&&r.healGrid.has(second.key)?2:0)+advantage(i,pos);};return score(b)-score(a);});
     if(pp[0])secondary.push({i,pos:pp[0]});
    }
    for(const child of secondary){
     const initial={placed:new Map(placed),used:new Set(used),next:trunkStart,value:0};
     if(child){initial.placed.set(child.i,child.pos);initial.used.add(child.pos.key);}
     let beam=[initial];
     while(beam.length&&beam[0].placed.size<members.length){
      const expanded=[];
      for(const state of beam){
       const remaining=members.filter(i=>!state.placed.has(i)).sort((a,b)=>sources[b].base.atk-sources[a].base.atk);
       // Near-terminal trunk gets the larger raw ATK first. Legal ground/high
       // interleavings and alternative turns can override that soft ordering.
       for(const i of remaining)for(const pos of positions[i].get(state.next)||[]){
        if(state.used.has(pos.key)||state.used.has(front(pos)))continue;
        const pp=new Map(state.placed),uu=new Set(state.used);pp.set(i,pos);uu.add(pos.key);
        expanded.push({placed:pp,used:uu,next:front(pos),value:state.value+advantage(i,pos)*.2+sources[i].base.atk/Math.max(1,sources[remaining[0]].base.atk)});
       }
      }
      beam=expanded.sort((a,b)=>b.value-a.value).slice(0,wide?32:5);
     }
     for(const state of beam.slice(0,wide?16:2))emit(state.placed,state.used,state.next);
    }
   }
  }
 }
 // Exact proposal estimator ranks complete legal formations, including stacking.
 // Deterministic bound controls cost; final selection is always real combat.
 const ordered=out.map(l=>({l,v:ep.score(l)})).sort((a,b)=>b.v-a.v);
 if(!diverse)return ordered.slice(0,count).map(x=>x.l);
 // A narrow estimate ranking can otherwise keep only two-leaf trees and
 // discard every full-inheritance chain before any native fight sees it.
 const selected=[],groups=new Set(),roots=new Set(),spatial=new Set();
 if(wide)for(const x of ordered){const t=ep.contract(x.l),damage=t.leaves.filter(i=>!supports.includes(i));if(damage.length!==1)continue;const root=t.nodes.find(i=>!t.edges.some(e=>e[0]===i)),death=root!==undefined&&p.gs[root].some(g=>/event_selfdead$/.test(g.effectKey)&&String(g.bbStr?.bond_id||'').split(',').some(b=>p.active.includes(b)));const key=damage[0]+':'+x.l[damage[0]].key+':'+x.l[damage[0]].dir+':'+(death?root:'ordinary');if(!spatial.has(key)){spatial.add(key);selected.push(x);}if(selected.length>=Math.floor(count*.75))break;}
 for(const x of ordered){const t=ep.contract(x.l),key=t.leaves.slice().sort((a,b)=>a-b).join(',');if(!groups.has(key)){groups.add(key);selected.push(x);}if(selected.length>=Math.ceil(count/2))break;}
 for(const x of selected){const t=ep.contract(x.l);roots.add(t.leaves.slice().sort((a,b)=>a-b).join(',')+';'+t.nodes.filter(i=>!t.edges.some(e=>e[0]===i)).join(','));}
 for(const x of ordered){const t=ep.contract(x.l),key=t.leaves.slice().sort((a,b)=>a-b).join(',')+';'+t.nodes.filter(i=>!t.edges.some(e=>e[0]===i)).join(',');if(!selected.includes(x)&&!roots.has(key)){roots.add(key);selected.push(x);}if(selected.length>=count)break;}
 for(const x of ordered)if(!selected.includes(x)&&selected.length<count)selected.push(x);
 return selected.slice(0,count).map(x=>x.l);
}
