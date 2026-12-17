import {planningView} from '../placement/planning-view.mjs';
// Same vector dimensions. Preparation/copy edges use the audited native ledger
// compiler, rather than the old fixed proxy for every copied garrison.
import {defaultLayout,signature} from '../placement/environment.mjs';
import {problem} from '../placement/relations-v127.mjs';
import {engagementProblem} from '../placement/engagement.mjs';
import {buildBank,planFor} from '../placement-reconstruction/extract.mjs';
import {normalizedInput} from '../placement-reconstruction/multiplan/common.mjs';
import {redeployGrantContract} from '../placement/redeploy-grants.mjs';
import {relocateMany} from '../placement/strategy-repair.mjs';
import {leafFirstSeeds} from '../placement/leaf-first.mjs';
import {openingAnchor,sacrificeUnits} from '../placement/local-anchors.mjs';
export function context(s){
 s=planningView(s);
 const at=performance.now(),base=defaultLayout(s),p=problem(s,base),ep=engagementProblem(p,{doctrine:true,burstAudit:true,nativeSplashAudit:true}),bank=buildBank(p,ep),baseline=planFor(ep,bank,base),input=normalizedInput(s,p,bank,baseline),contract=redeployGrantContract(p,ep.fp,base);
 bank.baselineY=base.map((q,i)=>bank.choices[i].findIndex(x=>x.key===q.key&&x.dir===q.dir));
 let roots=[base];if(ep.members.length&&!ep.admissible(base))roots=leafFirstSeeds(ep,base,4,{maxGenerated:24});const initial=roots;
 for(const limit of [4,16,64]){roots=initial.flatMap(l=>contract.valid(l)?[l]:contract.repairs(l,relocateMany,{limit})).filter(l=>ep.admissible(l)&&contract.valid(l));if(roots.length)break;}
 if(!roots.length){
  const repaired=contract.sharedReceiverRepair(base,relocateMany,l=>ep.admissible(l));
  if(repaired)roots=[repaired];
 }
 if(!roots.length)throw Error('No admissible ledger-context fallback');
 const c={s,base,p,ep,bank,baseline,input,contract,fallback:roots[0],featureVersion:'ledger-v133',localOpening:true};
 c.beforeLocal=roots[0];
 c.shortReserved=!!ep.members.length||sacrificeUnits(c).length===1;
 c.fallback=openingAnchor(c,c.fallback);
 bank.publicAnchorY=c.fallback.map((pos,i)=>bank.choices[i].findIndex(v=>v.key===pos.key&&v.dir===pos.dir));
 c.ms=performance.now()-at;
 return c;
}
