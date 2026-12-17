import {readFileSync} from 'node:fs';
const bountyCatalog=JSON.parse(readFileSync(new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/data/choices.json',import.meta.url),'utf8')).cards.bounty;
// A planning request may carry an actual replay wave for outcome measurement.
// Proposal generation and policy features must see only its public forecast.
export function planningView(s){
  if(!s.planningWave)return s;
  const {planningWave,bountyCards,factions,waveSeed,nativeWave,...rest}=s;
  // A forecast already contains the visible bounty enemies. Registering the
  // same cards in its isolated Match would insert them a second time. Keep
  // their known requirements for proposal scoring; actual evaluation retains
  // the original cards and native bounty handling.
  const requirements=Array.isArray(bountyCards)
    ? bountyCards.map(x=>bountyCatalog.find(c=>c.effectId===(x.effectId||x))).filter(Boolean)
    : s.bountyRequirements||[];
  return {...rest,wave:planningWave,bountyRequirements:requirements};
}

// Same gate/motion approximation as the online snapshot, using public preview
// entries and static stage data. Never infer the hidden route or interval.
export function waveFromVisiblePreview(gd,round,preview){
  if(!Array.isArray(preview))throw Error('Public enemy preview is required');
  const rc=gd.roundCfg(round),tpl=gd.wave(rc.template),routes=tpl.routes||[],scale=gd.enemyScale(round);
  return {templateId:rc.template,routes,extraRoutes:tpl.extraRoutes||[],overrides:tpl.overrides||{},timeLimit:gd.combatTimeLimit(round),spawns:preview.map((x,i)=>{
    let ri=routes.findIndex(r=>!!(r.motionMode==='FLY'||r.motion==='FLY'||r.fly)===!!x.fly&&((r.start?.[0]??0)>=12)===(x.gate==='upper'));
    if(ri<0)ri=routes.findIndex(r=>!!(r.motionMode==='FLY'||r.motion==='FLY'||r.fly)===!!x.fly);
    if(ri<0)ri=0;
    return {time:x.t||0,enemyKey:x.enemyKey,count:x.count||1,interval:1,routeIndex:ri,actionIndex:i,mods:{...scale,slot:x.fly?'NF':x.elite?'E':'N'},preview:{gate:x.gate,fly:x.fly,elite:x.elite,boss:x.boss,start:routes[ri]?.start}};
  })};
}
