import {defaultLayout} from '../../../../../../placement/environment.mjs';
import {completeDeployment} from '../../../../../../placement/deployment.mjs';
import {repairStarts} from '../../../../../../roster294/ranges304/data330/repair_starts.mjs';
export function pairedLayout(s){
 const base=completeDeployment(s,defaultLayout(s));
 const fixed=repairStarts(s,base,{limit:1,budgetMs:60000});
 return {deployment:fixed.added[0]?.dep??base,revision:'identical-fixed-repaired',simulations:0};
}
