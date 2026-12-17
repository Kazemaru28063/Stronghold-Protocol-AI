import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds,memberCounts} from './membership.mjs';
import {routeSpec} from './routes-v129as.mjs';
import {responsibility196} from './responsibility-v196.mjs';
const n=x=>Number.isFinite(x)?x:0;
export function unitRoles196(p,c,o,options,counts,roles=[]){
 const r=c.chess[p.id],spec=routeSpec(o,options),bs=pieceBonds(p,c),relevant=bs.filter(b=>b===spec.home||spec.side.includes(b));
 const q=roles.find(x=>x.uid===p.uid)||{},name=r.canonicalFullName;
 const talents=(r.garrisonIds||[]).map(id=>c.garrisons[id]).filter(Boolean);
 const stacking=talents.some(g=>/ADD_BOND|SAME_EFFECT/.test(g.effectKey||''));
 const damage=n(q.ground)+n(q.air),support=n(q.tank)+n(q.regen)+n(q.direct)+n(q.control);
 const conflict=options.route==='kazimierz'&&options.tempoK>=.5&&name==='琳琅诗怀雅'&&!options.indomCappedPreview616&&assets(o).some(x=>c.chess[x.id]?.canonicalFullName==='砾');
 return {uid:p.uid,name,identity:relevant,valuableIdentity:relevant.length>=2,cheapIdentity:relevant.length>0&&r.tier<=2,
  stacker:stacking,terminal:damage>=2||r.tier>=5&&damage>=1,temporary:relevant.length===0&&!stacking&&r.tier<=2,
  output:damage,support,conflict:conflict?'deployment-resource-conflict':null,
  scope:'contextual role hypotheses, not measured damage or guaranteed fieldability'};
}
export function schemes196(o,c,options){
 const spec=routeSpec(o,options),boss=o.public.round>=(o.public.bossRound||14),k=options.tempoK;
 const counts=memberCounts(o,c,assets(o).filter(p=>p.kind==='chess').map(p=>p.uid));
 const home=(counts[spec.home]?.count||0),side=options.route==='siracusa'?'swiftShip':options.route==='sargon'?'preciShip':'raidShip';
 const threshold=options.route==='aegir'?5:6;
 const out=[{id:boss?'available-home':'growth',requirements:{[spec.home]:3},growth:!boss},{id:'home-output',requirements:{[spec.home]:threshold}}];
 if(options.route==='kazimierz')out.push({id:k<.5?'transition-233':'indom-raid',requirements:k<.5?{kazimierzShip:3,steadShip:3,raidShip:2}:{kazimierzShip:3,indomShip:2,raidShip:2},growth:k>=.5});
 if(options.route!=='kazimierz')out.push({id:'home-with-side',requirements:{[spec.home]:home>=threshold?threshold:3,[side]:2}});
 if(!boss&&k<.5)out.push({id:'home-with-cover',requirements:{[spec.home]:3,steadShip:3}});
 return out.filter(s=>Object.entries(s.requirements).every(([b,v])=>v>0&&!counts[b]?.disabled&&(counts[b]?.count||0)>=v));
}
export function evaluate196(o,c,options,base,scheme){
 const t=responsibility196(o,options),selected=new Set(base.selectedUids),ps=assets(o).filter(p=>p.kind==='chess'&&selected.has(p.uid));
 const roles=ps.map(p=>unitRoles196(p,c,o,options,base.counts,base.roles));
 const missing=Object.entries(scheme.requirements).filter(([b,v])=>!base.counts[b]?.active||base.counts[b].count<v).map(([bond,count])=>({bond,count,actual:base.counts[bond]?.count||0}));
 // Same potential prices fielding, additions and removals. No raw purchase
 // cost is used to decide which OWNED body deserves a deployment slot.
 const current=n(base.currentScore),future=n(base.futureScore);
 const invalid=base.fieldValid===false||roles.some(r=>r.conflict);
 const score=invalid?-1e6:current*t.combat+future*t.growth-missing.length*12;
 const structuralNeeds=(base.unmetNeeds||[]).filter(x=>['opening-holder','recovery','sustained-anti-air','reveal'].includes(x.id));
 const boss=t.phase==='boss',low=options.tempoK<.5;
 const preparationGoals={siracusa:low?{siracusaShip:6}:{siracusaShip:6,swiftShip:2},yan:{yanShip:6},sargon:low?{sargonShip:3,steadShip:3}:{sargonShip:6,preciShip:2},aegir:{egirShip:low?3:5,raidShip:2},kazimierz:low?{kazimierzShip:3,steadShip:3,raidShip:2}:{kazimierzShip:3,indomShip:2,raidShip:2}};
 const requirements=options.sargonBranches204&&options.route==='sargon'?{sargonShip:low?3:6}:preparationGoals[options.route]||scheme.requirements;
 const preparationMissing=Object.entries(requirements).filter(([b,v])=>!base.counts[b]?.active||base.counts[b].count<v).map(([bond,count])=>({bond,count,actual:base.counts[bond]?.count||0,disabled:!!base.counts[bond]?.disabled}));
 return {...base,score,components:{...base.components,foundation196:{timing:t,scheme:scheme.id,requirements:scheme.requirements,missing,
  preparationRequirements:requirements,preparationMissing,structurallyReady:!preparationMissing.length&&!structuralNeeds.length&&!invalid,unmetCombat:structuralNeeds.map(x=>x.id),roles,
  objective:{current,future,combatWeight:t.combat,growthWeight:t.growth},
  bossGrowthDisabled:boss,scope:'complete roster proxy; not native battle certification'}}};
}
export function applyFoundation196(o,c,ctx,options){
 const a=ctx.best.components?.foundation196;if(!a)return;
 const d=ctx.demand,t=a.timing;
 d.explanation.foundation196=a;
 // Search is pulled forward by a deadline; no new upgrade exception. Route
 // goals and directed-refresh vetoes still own the allowed key access path.
 if(t.phase==='prepare'&&t.start-o.public.round<=2){for(const r of d.cards)if(['key','home-member','side-layer'].includes(r.purpose)){r.priority+=12;r.urgency='normal';}}
 if((t.phase==='cover'||t.solo)&&a.unmetCombat.length&&d.repair){d.repair.delayable=false;d.holdForStrength=true;d.search.allowUpgrade=false;}
 // A DP-incompatible alleged economic unit cannot become a strategic buy.
 if(options.route==='kazimierz'&&options.tempoK>=.5&&assets(o).some(x=>c.chess[x.id]?.canonicalFullName==='砾'))d.cards=d.cards.filter(x=>c.chess[x.id]?.canonicalFullName!=='琳琅诗怀雅');
}
