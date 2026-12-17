// A redeployed body is not an uninterrupted skill. This only discounts proposal
// output; HP, blocking, death-trigger gains and the native settlement are separate.
import {activeSeconds} from './kit-timing.mjs';
const clamp=n=>Math.max(0,Math.min(1,n));
export function outputContinuity(r,{life,arrival=0,horizon,probability=0,eligible=false}={}){
 const end=Math.max(0,horizon-arrival),span=Math.max(.1,Math.min(end,life)),first=r.firstCast??r.firstReady??0;
 const neutral={skillFactor:1,bodyLife:life,restartReady:r.restartReady??r.firstReady??0,probability:eligible?clamp(probability):0,estimatedLives:1,reason:'no-redeploy-output-discount'};
 if(!eligible||!r.timing||!(r.onDps>r.offDps)||!(end>span+.01))return neutral;
 const uninterrupted=activeSeconds(first,r.duration,r.cooldown,horizon)-activeSeconds(first,r.duration,r.cooldown,arrival);
 if(!(uninterrupted>0))return neutral;
 const initial=activeSeconds(first,r.duration,r.cooldown,arrival+span)-activeSeconds(first,r.duration,r.cooldown,arrival);
 let on=initial,body=span,weight=1,at=span,lives=1;
 const p=clamp(probability),restart=neutral.restartReady;
 for(let j=1;j<200&&at<end&&weight*p>1e-6;j++){
  weight*=p;const len=Math.min(span,end-at);
  on+=weight*activeSeconds(restart,r.duration,r.cooldown,len);body+=weight*len;at+=len;lives++;
 }
 // Compare offensive uptime per deployed second, rather than rewarding more
 // bodies. Never lift the old survival score or invent full powered revives.
 const skillFactor=clamp((on/Math.max(.1,body))/(uninterrupted/end));
 return {...neutral,skillFactor,estimatedLives:lives,firstLifeSkillSeconds:initial,expectedSkillSeconds:on,expectedBodySeconds:body,reason:'redeploy-resets-skill-and-warmup'};
}
