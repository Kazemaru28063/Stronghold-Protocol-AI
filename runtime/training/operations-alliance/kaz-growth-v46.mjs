import {pieceBonds} from './membership.mjs';

export const KAZ_HELPERS=['空弦','断崖','引星棘刺'];
// An explicit small rule prior, not an assertion of measured death counts.
// Geometry and actual gains are validated by native combat independently.
export function kazGrowth(o,c,ps,counts,options={}){
 if(options.route!=='kazimierz'||!counts.kazimierzShip?.active)return {value:0,phase:'inactive'};
 const n=p=>c.chess[p.id].canonicalFullName,gravel=ps.filter(p=>n(p)==='砾'),far=ps.filter(p=>n(p)==='远牙');
 const indom=(options.tempoK>=.5||options.kazMode==='indom')&&counts.indomShip?.active,layers=counts.indomShip?.layers||0,high=options.tempoK>=.5||options.kazMode==='indom';
 const raid=counts.raidShip?.active,blem=ps.filter(p=>n(p)==='瑕光'),bb=c.bonds.indomShip.bb;
 const reviveProbability=indom?Math.min(1,(bb.base_prob||0)+(bb.prob_per_stack||0)*layers):0;
 // Smooth probability model: 200 is a taught milestone; local certainty is
 // actually 205. Never pretend the game has a discontinuous buff at 200.
 const phase=layers<200?'indom-startup':'redeploy-kaz',cycles=indom?Math.min(8,2/Math.max(.25,1-reviveProbability)):raid?3:1;
 // Extra producers continue to matter AFTER the 200 threshold. Discount the
 // third one for finite frontage rather than granting another identity.
 const repeats=gravel.slice(1).reduce((v,_,i)=>v+(i===0?1:.55),0);
 const repeatValue=indom?repeats*(high?(layers>=200?5:3):1):0;
 // One unique grant per recipient; duplicate Far sources do not multiply a
 // suppressed identical talent on the same Gravel. Native cap is 24/48.
 const receivers=indom?gravel.length:raid?blem.length:0;
 const grantValue=far.slice(0,receivers).reduce((v,p)=>v+4+Math.min(c.chess[p.id].isGolden?48:24,cycles*(c.chess[p.id].isGolden?8:4))*.25,0);
 return {value:repeatValue+grantValue,phase,producerCount:gravel.length,repeatValue,grantValue,
   assumedCycles:cycles,reviveProbability,grantReceivers:receivers,scope:'Roster opportunity only; exposure, healing and row binding required'};
}
