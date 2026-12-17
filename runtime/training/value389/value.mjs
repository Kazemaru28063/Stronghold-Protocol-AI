// Pilot units are one standard development layer. No tempo scalar enters this calculation.
export const revision='value389-solo-v1';
export const calibratedRevision='value390-aegir';
export const layerPricingRevision='earned-layers-v1';
export const coefficients={cash:4,healthyHP:3,reserve:10,danger:.5,cheap:.4,
  harmonyFloor:.25,harmonyHalf:100,raidTail:.2,foresightExtra:.4,foresightWindow:20};
export const kazLayerGoals=Object.freeze({indomShip:200,raidShip:50});
const routes={
  yan:{yanShip:1,arcaneShip:1,skillfulShip:.8},
  sargon:{sargonShip:.8,preciShip:1,swiftShip:1},
  siracusa:{siracusaShip:1,swiftShip:1,arcaneShip:.6},
  aegir:{egirShip:.35,raidShip:1},
  jessica:{skillfulShip:1,egirShip:.35},
  kazimierz:{kazimierzShip:1,indomShip:1.5,raidShip:.7},
};
export function lossCost(h,d){
  const p=coefficients,b=x=>Math.max(0,p.reserve-x)**2;
  return p.healthyHP*d+p.danger*(b(h-d)-b(h));
}
export function bondPrice(route,id,x,round,disabled=[],version=revision){
  const p=coefficients;
  let base=routes[route]?.[id]??0;
  if(version===calibratedRevision&&route==='aegir'){
    if(id==='skillfulShip')base=1;
    if(id==='raidShip')base=.8;
  }
  if(route==='siracusa'&&id==='arcaneShip'&&disabled.includes('swiftShip'))base=1;
  if(id==='visiShip'){
    const next=[80,150].find(n=>n>x),remaining=Math.min(1,Math.max(0,(15-round)/6));
    return .2*p.cash+(next?p.foresightExtra*remaining*Math.max(0,1-(next-x)/p.foresightWindow):0);
  }
  if(route==='kazimierz'&&x>=(kazLayerGoals[id]??Infinity))return 0;
  if(id==='raidShip'&&x>=50)return base*p.raidTail;
  if(id==='skillfulShip')return base*(p.harmonyFloor+(1-p.harmonyFloor)/(1+x/p.harmonyHalf));
  if(id==='indomShip'&&x>=205||id==='swiftShip'&&x>=229)return 0;
  return base;
}
export function valueDemand(o,counts,options){
  const route=options.route,round=o.public.round,hp=o.own.lp;
  const version=options.valueRevision??(process.env.STRONGHOLD_VALUE390==='1'?calibratedRevision:revision);
  if(!routes[route]||!Number.isFinite(hp))throw Error('Missing public value inputs');
  const solo=o.public.modeId.startsWith('mode_single'),boss=o.public.bossRound||14;
  const window=solo?[1,boss+1]:[options.responsibilityInterval.start,options.responsibilityInterval.end];
  const disabled=o.public.disabledBonds||[];
  // The draw limits the shop pool. A layer actually earned still has its route price.
  const valueRoute=route==='aegir'&&(options.branch==='jessica'||o.own.bandId==='band_jesica')?'jessica':route;
  const bonds=Object.fromEntries(Object.entries(counts).map(([id,v])=>[id,bondPrice(valueRoute,id,v.layers??0,round,disabled,version)]));
  const ignoreLife=process.env.STRONGHOLD_K1_FULL_LIFE==='1'||process.env.KAZ414_STUDY==='1'&&process.env.KAZ414_IGNORE_LIFE!=='0'&&route==='kazimierz';
  const leakBudget=ignoreLife?999:Math.floor(Math.max(0,hp-coefficients.reserve)/coefficients.healthyHP);
  return {round,route,kind:round>=boss?'boss':'ordinary',scope:revision,supportWindow:window,stabilizationWindow:window,
    helperPriority:0,battleLayersEnabled:round<boss,leakBudget,
    gravelSacrifice:route==='kazimierz'&&round<boss&&counts.indomShip?.active&&bonds.indomShip>0,
    weights:{layer:0,leak:ignoreLife?0:coefficients.healthyHP,leakBudget,bonds,bondGainCaps:valueRoute==='kazimierz'?Object.fromEntries(Object.entries(kazLayerGoals).map(([id,goal])=>[id,Math.max(0,goal-(counts[id]?.layers??0))])):{},bounty:coefficients.cash,
      value389:{revision:version,layerPricing:layerPricingRevision,route:valueRoute,hp,round,window,solo,...(ignoreLife?{ignoreLife:true}:{})}}};
}
export function observeCash(ps,match,receive){
  const original=ps.addFunds;
  ps.addFunds=function(n,options={}){
    const got=original.call(this,n,options),reason=options.reason??'';
    if(got>0&&reason!=='sell'&&reason!=='bond:visiShip'){
      const amount=reason==='income'?got-match.gd.income(match.round):got;
      if(amount!==0)receive(amount,reason);
    }
    return got;
  };
  return ()=>{ps.addFunds=original;};
}
