import {alliancePlan as legacy} from './plan-v21.mjs';
import {allianceObjectives} from './objectives-v26.mjs';
import {keyAccess} from './key-access-v26.mjs';
export function alliancePlan(o,c,state={}){
 const p=legacy(o,c,state),options=state.tuning||{};
 if(!(options.tempoK>0))return p;
 p.objectives=allianceObjectives(o,c,options);
 const a=keyAccess(o,c,p,options);p.keyAccess=a;p.targetLevel=a.targetLevel;p.objectives.targetLevel=a.targetLevel;
 p.phase='key-access:'+a.stage;
 if(o.own.bandId==='band_pepe'){
  // Native refresh consumes a saved Pepe token regardless of our preferred tier.
  p.directedRefresh=p.specialReady=p.specialRefreshes>0;
  p.reserveSpecial=p.specialRefreshes>0&&a.waitingForTier;
  p.accessDiscipline={variant:'public-key-path-v25',targetLevel:a.targetLevel,currentLevel:p.level,stage:a.stage,intermediate:[2,4].includes(p.level),tokenOpportunityCost:a.tokenOpportunityCost,reason:'按真实消耗计算特殊刷新的当前收益与目标本机会成本'};
 }
 return p;
}
