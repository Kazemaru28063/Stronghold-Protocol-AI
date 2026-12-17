import {ROUTES,routeSpec as previous} from './routes-v21.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,routeName,tempoWeights,resolveBranches} from './routes-v21.mjs';
export const raidCover=(o={})=>(o.tempoK??0)>0&&(o.tempoK??0)<.5&&o.kazMode!=='indom';
export function routeSpec(o,options={}){
 let spec=previous(o,options);
 if(spec===ROUTES.kazimierz)spec={...spec,keys:[...spec.keys,{name:'缪尔赛思',value:6,kind:'transfer-option'}]};
 if(spec.home==='kazimierzShip'&&raidCover(options))return {...spec,side:['raidShip','steadShip','deputShip'],keys:spec.keys.map(x=>({...x,value:x.name==='砾'?3:x.name==='远牙'?5:x.value})),branch:'raid-cover'};
 if(spec===ROUTES.sargon)return {...spec,keys:[...spec.keys,{name:'莱恩哈特',value:6,kind:'precision-stack'}]};
 return spec;
}
