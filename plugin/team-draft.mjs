import {ROUTES,validConfig} from './config.mjs';

export function pluginDraftOrder(m,original){
  if(m.isSolo || !original.some(id=>validConfig(m.players.get(id)?.aiPlugin)))return original;
  const rank=id=>{
    const p=m.players.get(id);
    if(!p?.isBot)return m.aiHumanPassed?.has(id)?4:0;
    if(!validConfig(p.aiPlugin))return 3;
    return p.aiPlugin.route==='auto'?2:1;
  };
  // Keep the native draw order inside each group, including identical requests.
  return [...original].sort((a,b)=>rank(a)-rank(b));
}

// A blocked fixed seat may need to select automatically before a later fixed
// seat gets its turn. Reserve individual bands, never the entire alliance.
export function availableBands(m,p){
  const reserved=new Set();
  for(const q of m.players.values()){
    if(q===p || !q.isBot || m.draft?.picks?.[q.playerId])continue;
    const band=ROUTES[q.aiPlugin?.route]?.band;
    if(band && band!==ROUTES[p.aiPlugin?.route]?.band)reserved.add(band);
  }
  return new Set(m.gd.bandIds().filter(id=>m.gd.bandAllowed(id) && !reserved.has(id) && !m.bandTaken(id,p.playerId)));
}
