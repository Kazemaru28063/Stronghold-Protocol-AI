import {constrainLowKaz} from './low-kaz-roster-v82k.mjs';
import {assets} from './identity.mjs';
const critical=new Set(['opening-holder','recovery','anti-air','effective-hit-count','sustained-anti-air','reveal','elemental-recovery']);
const clamp=x=>Math.max(0,Math.min(1,x));
// A bounded tie-break between complete feasible rosters, never a combat bonus.
// Age retires the transition preference; readiness can retire it earlier.
export function blendLowKaz(o,c,base,options={}){
 if(options.route!=='kazimierz'||!(options.tempoK>0&&options.tempoK<.5))return base;
 const mode=options.lowKazBlend||'time',round=o.public.round,fade=clamp((12-round)/4);
 const finish=(best,status,extra={})=>({...best,components:{...best.components,lowKazBlend:{mode,round,fade,status,changed:best.selectedUids.some(u=>!base.selectedUids.includes(u)),protectedUids:[],...extra}}});
 if(fade===0)return finish(base,'transition-expired');
 const candidate=constrainLowKaz(o,c,base,{...options,lowKazRosterMode:'233-before-terminal'}),a=candidate.components.lowKazConstraint;
 if(!a?.attempted||a.status==='not-constructible')return finish(base,a?.status||'not-applicable');
 const extraNeeds=candidate.unmetNeeds.filter(x=>critical.has(x.id)&&!base.unmetNeeds.some(y=>y.id===x.id));
 const scoreLoss=Math.max(0,base.score-candidate.score),currentLoss=Math.max(0,base.currentScore-candidate.currentScore);
 const scoreAllowance=Math.max(1,Math.abs(base.score))*.12*fade,currentAllowance=Math.max(1,Math.abs(base.currentScore))*.20*fade;
 const all=assets(o),fieldNames=base.selectedUids.map(uid=>c.chess[all.find(p=>p.uid===uid)?.id]?.canonicalFullName);
 const six=base.counts.kazimierzShip?.active&&base.counts.kazimierzShip?.count>=6;
 const noExtraBaseNeeds=base.unmetNeeds.every(x=>!critical.has(x.id)||candidate.unmetNeeds.some(y=>y.id===x.id));
 const ready=mode!=='time'&&(fieldNames.includes('玛恩纳')||six&&base.currentScore>=candidate.currentScore*.98&&noExtraBaseNeeds);
 const detail={scoreLoss,currentLoss,scoreAllowance,currentAllowance,extraNeeds:extraNeeds.map(x=>x.id),replacementReady:!!ready,baseUids:base.selectedUids,candidateUids:candidate.selectedUids};
 if(ready)return finish(base,'replacement-ready',detail);
 if(extraNeeds.length||scoreLoss>scoreAllowance+1e-6||currentLoss>currentAllowance+1e-6)return finish(base,'combat-gap-too-large',detail);
 // The funding ablation keeps the lineup preference, but delegates all sale
 // permission to the original construction and marginal-removal mechanism.
 return finish(candidate,'transition-preferred',{...detail,protectedUids:mode==='soft-funding'?[]:a.protectedUids});
}
