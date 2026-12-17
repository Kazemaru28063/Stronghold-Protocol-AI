import {routeName,ROUTES,tempoWeights} from './routes-v21.mjs';
export function middlePlacementDemand(o,counts,k=0,options={}){
 const route=k===0?'mixed':routeName(o,options),spec=k===0?ROUTES.mixed:ROUTES[route],t=o.public.round,boss=t===(o.public.bossRound||14)||t===(o.public.hiddenRound||15),enemies=o.own.nextEnemies||[],known=enemies.length>0,x=enemies.reduce((n,e)=>n+(e.count||1),0),early=tempoWeights(k).teaching;
 const stabilization=k===0?0:Math.min(1,Math.max(0,(.5-k)/.2))*Math.min(1,Math.max(0,(t-4)/2)),rawBudget=boss||!known?0:k*x*Math.max(0,15-t)/14*(1-stabilization),leakBudget=Math.floor(rawBudget),bonds={};
 for(const [id,b]of Object.entries(counts||{})){
  let pref=id===spec.home?1:spec.side.includes(id)?.65:0;
  if(route==='mixed'||k===0)pref=['preciShip','arcaneShip','skillfulShip','swiftShip'].includes(id)?1:0;
  if(k===0)pref=['preciShip','arcaneShip','skillfulShip','swiftShip'].includes(id)?.25:0;
  if(['steadShip','deputShip'].includes(id))pref=k===0?1:k===.3?Math.max(0,(10-t)/10)*.25:k===.6?Math.max(0,(6-t)/6)*.1:0;
  if(id==='raidShip')pref=spec.side.includes(id)?Math.min(1,Math.max(0,50-b.layers)/12):0;
  if(id==='visiShip')pref=spec.side.includes(id)?1.5:0;
  if(route==='kazimierz'&&id==='indomShip')pref=b.layers<200?8:1;
  if(route==='kazimierz'&&id==='kazimierzShip')pref=2;
  if(route==='kazimierz'&&id==='steadShip')pref=0;
  bonds[id]=!boss&&b.active&&!b.disabled?Math.max(.3,k*2)*pref:0;
 }
 return{kind:'stronghold.alliance.demand',v:1,route,round:t,tempoK:k,leakBudget,rawBudget,stabilization,stabilizationWindow:[6,10],supportWindow:[6,13],helperPriority:(1-k*Math.max(0,Math.min(1,(15-t)/14)))*(1+stabilization),weights:{leakBudget,leak:1000,layer:0,bonds,bondGainCaps:{raidShip:Math.max(0,50-(counts?.raidShip?.layers||0)),...(route==='kazimierz'?{indomShip:Math.max(0,200-(counts?.indomShip?.layers||0))}:{})},bounty:5,leakCurve:k>0?'linear':'native-cap'},visibleEnemyCount:known?x:null,battleLayersEnabled:!boss,scope:'soft preference, not native HP or guaranteed support'};
}
