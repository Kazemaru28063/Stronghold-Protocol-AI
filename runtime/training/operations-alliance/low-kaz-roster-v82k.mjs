import {assets} from './identity.mjs';
import {pieceBonds,memberCounts} from './membership.mjs';
import {createRosterEvaluator} from './policy-low-v82i.mjs';

// Experimental deployment constraints. They never alter the combat proxy or
// invent a card, identity, purchase quota, or shop-tier gate.
export function constrainLowKaz(o,c,base,options={}) {
 const mode=options.lowKazRosterMode;
 if(options.route!=='kazimierz'||!(options.tempoK>0&&options.tempoK<.5)||!mode)return base;
 const all=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),cap=Math.min(o.own.deployCap||8,all.length);
 const names=ids=>ids.map(uid=>c.chess[all.find(p=>p.uid===uid).id].canonicalFullName);
 const held=names(all.map(p=>p.uid));
 const starters=mode==='starters';
 // Start retaining the real transition structure before six-Kaz becomes
 // available; otherwise its needed units may have already been liquidated.
 const withoutTerminal=!names(base.selectedUids).includes('玛恩纳');
 const attempted=starters?held.includes('瑕光')&&held.includes('斯卡蒂'):withoutTerminal&&held.includes('瑕光');
 const valid=ids=>{
  const ns=names(ids);
  if(starters)return ns.includes('瑕光')&&ns.includes('斯卡蒂');
  const b=memberCounts(o,c,ids);
  return b.raidShip?.active&&b.raidShip.count>=2&&b.kazimierzShip?.active&&b.kazimierzShip.count>=3&&b.steadShip?.active&&b.steadShip.count>=3&&(!held.includes('瑕光')||ns.includes('瑕光'));
 };
 const finish=(best,status)=>{
  const protectedUids=attempted&&valid(best.selectedUids)?best.selectedUids.filter(uid=>!valid(best.selectedUids.filter(x=>x!==uid))):[];
  return {...best,components:{...best.components,lowKazConstraint:{mode,status,attempted,protectedUids,changed:best.selectedUids.join(',')!==base.selectedUids.join(','),rawScoreDelta:best.score-base.score,currentScoreDelta:best.currentScore-base.currentScore,originalUids:base.selectedUids}}};
 };
 if(!attempted)return finish(base,'not-applicable');
 if(valid(base.selectedUids))return finish(base,'already-satisfied');
 const evaluator=createRosterEvaluator(o,c,options),score=ids=>evaluator.score(ids);
 const guide=new Map(all.map(p=>[p.uid,score([p.uid]).score]));
 const groups=new Map();for(const p of all){const n=c.chess[p.id].canonicalFullName;if(!groups.has(n))groups.set(n,[]);groups.get(n).push(p);}
 const mask=p=>{
  const bonds=pieceBonds(p,c),n=c.chess[p.id].canonicalFullName;
  return ['kazimierzShip','raidShip','steadShip','maniShip'].reduce((m,id,i)=>m|(bonds.includes(id)?1<<i:0),0)|(n==='瑕光'?16:0)|(n==='斯卡蒂'?32:0);
 };
 // Exact identity feasibility DP, including equipped transfers, one Harmony
 // identity, and differently equipped copies of the same operator. The guide
 // only chooses witnesses; final ranking always uses the ordinary evaluator.
 let states=new Map([['0,0,0,0,0,0',{v:[0,0,0,0,0],ids:[],guide:0}]]);
 for(const ps of groups.values()){
  let variants=new Map([[0,{ids:[],guide:0}]]);
  for(const p of ps){const next=new Map(variants);for(const [m,x]of variants){const k=m|mask(p),q={ids:[...x.ids,p.uid],guide:x.guide+guide.get(p.uid)},old=next.get(k);if(!old||q.ids.length<old.ids.length||q.ids.length===old.ids.length&&q.guide>old.guide)next.set(k,q);}variants=next;}
  const next=new Map(states);
  for(const x of states.values())for(const [m,add]of variants){
   if(!add.ids.length||x.ids.length+add.ids.length>cap)continue;
   const v=[...x.v];for(let i=0;i<3;i++)v[i]=Math.min([3,2,3][i],v[i]+Number(!!(m&(1<<i))));v[3]|=Number(!!(m&8));v[4]|=m&48;
   const ids=[...x.ids,...add.ids],g=x.guide+add.guide,key=[...v,ids.length].join(','),old=next.get(key);
   if(!old||g>old.guide)next.set(key,{v,ids,guide:g});
  }states=next;
 }
 const witnesses=[...states.values()].filter(x=>valid(x.ids)).sort((a,b)=>a.ids.length-b.ids.length||b.guide-a.guide).slice(0,3);
 if(!witnesses.length)return finish(base,'not-constructible');
 let best=null;
 for(const w of witnesses){let ids=w.ids;while(ids.length<cap){ids=all.filter(p=>!ids.includes(p.uid)).map(p=>score([...ids,p.uid])).sort((a,b)=>b.score-a.score)[0].selectedUids;}const q=score(ids);if(!best||q.score>best.score)best=q;}
 for(let sweep=0;sweep<2;sweep++){let changed=false;for(let i=0;i<best.selectedUids.length;i++)for(const p of all){if(best.selectedUids.includes(p.uid))continue;const ids=best.selectedUids.map((u,j)=>i===j?p.uid:u);if(!valid(ids))continue;const q=score(ids);if(q.score>best.score+.001){best=q;changed=true;}}if(!changed)break;}
 return finish(best,'enforced');
}
