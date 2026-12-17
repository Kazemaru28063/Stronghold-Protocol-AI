import {chooseSoloRoute} from '../training/operations-alliance/solo-route620.mjs';
import {ROUTES,validConfig} from './config.mjs';
import {opening,inspectCover} from './availability.mjs';
import {availableBands} from './team-draft.mjs';

const COVER=[
  ['touch','band_amedic'],['russell','band_ioleta'],['dusk','band_dusk'],
  ['warfarin','band_bldsk'],['amiya','band_amiya'],['muelsyse','band_mlyss'],['justin','band_justin']
];

export function choosePluginBand(m,p){
  if(!validConfig(p.aiPlugin))return null;
  const requestedRoute=p.aiPlugin.requestedRoute??p.aiPlugin.route;
  const bands=availableBands(m,p);
  const state=opening(m,p,bands);
  const allowed=Object.keys(ROUTES).filter(branch=>bands.has(ROUTES[branch].band));
  const {pick,plans,reason}=chooseSoloRoute(state.setup,state.catalog,{allowed});
  const reasons=[];
  const availability={plans,reason};
  // A late start is still playable when explicitly requested. A blocked
  // request falls through to the published automatic ranking on this setup.
  let selected=pick;
  if(requestedRoute!=='auto'){
    const fixed=plans.find(x=>x.branch===requestedRoute);
    if(!fixed)reasons.push('指定策略已被队友选取或当前模式不可用');
    else if(fixed.block.length)reasons.push(...fixed.block);
    else selected=fixed;
  }
  if(selected){
    const {route,branch,bandId}=selected;
    const config={requestedRoute,route,branch,bandId,cover:false,emergency:false};
    return {band:bandId,config,fallback:false,emergency:false,reasons,availability};
  }

  reasons.push(plans.length?'看着办没有可及时成型的玩法':'五种玩法均无可选策略');
  const cover=inspectCover(m,state);
  availability.cover=cover;
  reasons.push(...cover.reasons);
  const [branch,bandId]=COVER.find(([,band])=>bands.has(band))??['warfarin',bands.values().next().value??null];
  if(!bandId)reasons.push('没有未占用的合法策略');
  const emergency=!cover.feasible || !bandId;
  const config={requestedRoute,route:'mixed',branch,bandId,cover:true,fallback:true,emergency};
  return {band:bandId,config,fallback:true,emergency,reasons,availability};
}

export function actorOptions({branch,route,cover}){
  if(cover)return {branch,route:'mixed',tempoK:0,tuning:{teamKeyAvoidance:true}};
  return {branch,route,tempoK:1,tuning:{
    gameMode:'solo',inventoryBaseline:true,foundation196:true,preserveIncomeGate:true,
    responsibilityInterval:{start:1,end:15}
  }};
}
