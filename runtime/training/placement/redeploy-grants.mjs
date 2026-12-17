// Keep a rightmost-row deployment grant and its repeated-death producer bound.
// This does not bypass native duplicate-ID suppression on the receiving actor.
import {data} from './environment.mjs';
const xy=k=>k.split(',').map(Number);
const activeIds=(p,g,i)=>g.bbStr?.bond_type==='bond_self'?p.bonds[i].filter(b=>p.active.includes(b)):String(g.bbStr?.bond_id||'').split(',').filter(b=>p.active.includes(b));
export function redeployGrantContract(p,fp,start){
 const enabled=p.active.includes('indomShip'),high=(p.s.layers.indomShip||0)>=200;
 const candidates=enabled?p.recs.flatMap((_,i)=>{
  const src=fp.sources[i],r=fp.profile(i,start[i],false),gravel=/^chess_char_2_12_/.test(src.id);
  const producer=p.gs[i].some(g=>g.eventType==='IN_BATTLE'&&g.effectType==='ADD_BOND'&&activeIds(p,g,i).length);
  const longWarmup=r.firstReady>10&&r.onDps>Math.max(500,r.offDps*4);
  const fragile=r.stats.maxHp+3*(r.stats.def||0)<7000&&(r.passiveSelfHps||0)<r.stats.maxHp*.04&&(r.healer||0)<r.stats.maxHp*.04;
  return gravel||high&&src.position==='MELEE'&&producer&&!longWarmup&&fragile?[i]:[];
 }):[];
 const grants=enabled&&candidates.length?p.gs.flatMap((gs,source)=>gs.flatMap(g=>{
  const child=data.garrisons[g.bbStr?.give_garrison_id];
  return g.eventType==='IN_BATTLE'&&g.effectKey==='ADD_BOND'&&g.desc?.includes('同一行最右边')&&/event_onstart$/.test(child?.effectKey)&&activeIds(p,child,source).length?[{source,garrisonId:g.garrisonId,child:child.garrisonId,targets:candidates.filter(i=>!g.bbStr?.check_bond_id||p.bonds[i].includes(g.bbStr.check_bond_id))}]:[];
 })).filter(g=>g.targets.length):[];
 const target=(layout,source)=>{const row=xy(layout[source].key)[0];return layout.map((pos,i)=>({i,row:xy(pos.key)[0],col:xy(pos.key)[1]})).filter(x=>x.row===row).sort((a,b)=>b.col-a.col)[0]?.i;};
 const audit=layout=>grants.map(g=>({...g,target:target(layout,g.source),valid:g.targets.includes(target(layout,g.source))}));
 const valid=layout=>audit(layout).every(g=>g.valid);
 // Preserve explicit core/front assignments while moving the giver and receiver
 // together. Displaced occupants may use the genuinely freed legal cells.
 const optionCache=new Map();
 const repairs=(layout,relocate,{fixed=[],limit=16}={})=>{
  let pool=[layout];const locked=new Set(fixed);
  for(const grant of grants){const next=[];
   for(const l of pool){if(grant.targets.includes(target(l,grant.source))){next.push(l);continue;}
    for(const receiver of grant.targets){if(receiver===grant.source)continue;
     const receiverChoices=locked.has(receiver)?[l[receiver]]:p.choices[receiver].filter(q=>q.dir===l[receiver].dir),sourceChoices=locked.has(grant.source)?[l[grant.source]]:p.choices[grant.source].filter(q=>q.dir===l[grant.source].dir);
     const cacheKey=[receiver,grant.source,l[receiver].key,l[receiver].dir,l[grant.source].key,l[grant.source].dir,locked.has(receiver),locked.has(grant.source)].join('|');
     if(!optionCache.has(cacheKey)){const options=[];for(const a of receiverChoices)for(const b of sourceChoices){const [ar,ac]=xy(a.key),[br,bc]=xy(b.key);if(ar!==br||ac<=bc)continue;const distance=(q,old)=>{const x=xy(q.key),y=xy(old.key);return Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1]);};options.push({a,b,v:distance(a,l[receiver])+distance(b,l[grant.source])});}options.sort((a,b)=>a.v-b.v);optionCache.set(cacheKey,options);}
     const options=optionCache.get(cacheKey);let kept=0;
     for(const {a,b}of options){const q=relocate(p,l,[{unit:receiver,pos:a},{unit:grant.source,pos:b}]);if(!q||!fixed.every(i=>q[i].key===layout[i].key&&q[i].dir===layout[i].dir)||!grant.targets.includes(target(q,grant.source)))continue;next.push(q);if(++kept>=6)break;}
    }
   }
   pool=[...new Map(next.map(l=>[l.map(x=>x.key+':'+x.dir).join('|'),l])).values()].slice(0,limit);if(!pool.length)break;
  }
  return pool.filter(valid).slice(0,limit);
 };
 // Sequential repair can move a previous giver off the receiver's row. Build a
 // complete shared row only if the normal starting layouts have all failed.
 function sharedReceiverRepair(layout,relocate,admissible){
  const sources=[...new Set(grants.map(g=>g.source))];
  if(sources.length<2)return null;
  const receivers=grants[0].targets.filter(i=>!sources.includes(i)&&grants.every(g=>g.targets.includes(i)));
  for(const receiver of receivers){
   for(const seat of p.choices[receiver]){
    if(seat.dir!==layout[receiver].dir)continue;
    const [row,col]=xy(seat.key);
    const assignments=sources.map(unit=>({unit,choices:p.choices[unit].filter(pos=>{
     const [r,c]=xy(pos.key);return pos.dir===layout[unit].dir&&r===row&&c<col;
    })})).sort((a,b)=>a.choices.length-b.choices.length);
    if(new Set(assignments.flatMap(x=>x.choices.map(q=>q.key))).size<sources.length)continue;
    let attempts=0;
    const used=new Set([seat.key]),moves=[{unit:receiver,pos:seat}];
    function visit(depth){
     if(depth===assignments.length){
      ++attempts;const result=relocate(p,layout,moves);
      return result&&valid(result)&&admissible(result)?result:null;
     }
     const {unit,choices}=assignments[depth];
     for(const pos of choices){
      if(attempts>=128)break;
      if(used.has(pos.key))continue;
      used.add(pos.key);moves.push({unit,pos});
      const result=visit(depth+1);
      moves.pop();used.delete(pos.key);
      if(result)return result;
     }
     return null;
    }
    const result=visit(0);if(result)return result;
   }
  }
  return null;
 }
 return {enabled:grants.length>0,high,candidates,grants,audit,valid,repairs,sharedReceiverRepair};
}
