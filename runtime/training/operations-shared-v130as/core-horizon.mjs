import {assets} from '../operations-cover/identity.mjs';
import {remaining} from './opportunities.mjs';

// Strategy-owned lookahead. These are route milestones, not a list of every
// attractive card. Operations receives the two tier locations, never invents
// a higher reward target merely because the current tier has a pair.
export function coreHorizon(o,c,profile,options,d){
 const level=o.own.shop.level,owned=new Set(assets(o).filter(p=>p.kind==='chess').map(p=>c.chess[p.id]?.canonicalFullName));
 // Do not let a distant six-tier wish defer the final ordinary Honeysuckle
 // copy while the explicitly required five-tier engine is still incomplete.
 if(level===4&&d.search.siracusaFiveGate?.enabled){
  const next=d.search.siracusaFiveGate.prerequisitesReady?6:5;
  return {currentCoreTier:null,currentCorePending:false,nextCoreTier:next,coreSearchMode:next===5?'reward-next':'bridge-next',evidence:{current:[],next:profile.targetNames,fixedMilestone:true}};
 }
 const future={
  kazimierz: options.tempoK<.5?['瑕光','玛恩纳','耀骑士临光','缪尔赛思']:['砾','瑕光','玛恩纳','耀骑士临光','缪尔赛思'],
  sargon:['缇缇','异客','佩佩'],yan:['夕','望','溯光星源','余','缪尔赛思'],
  siracusa:profile.stage==='six-home'?['忍冬','阿罗玛','铃兰']:profile.stage==='late-growth'?['荒芜拉普兰德','缪尔赛思']:['铃兰','荒芜拉普兰德','缪尔赛思'],victoria:['薄绿','号角','烛煌','维娜·维多利亚'],
  aegir:['幽灵鲨','斯卡蒂','浊心斯卡蒂','缪尔赛思'],kjerag:['灵知','凛御银灰'],
  laterano:['空弦','莫斯提马','圣约送葬人','新约能天使'],mixed:['缇缇','妮芙','塞雷娅','引星棘刺'],
 }[options.route]||[];
 const available=r=>r&&!r.isGolden&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId)&&remaining(o,r.baseId)!==0;
 const active=(d.search.targetIds||[]).map(id=>c.chess[id]).filter(available);
 // The route can revise its phase and targets after the initial profile was
 // created (e.g. a starter is found or a construction goal is released).
 // Describe the final request, not stale profile.primaryMissing paired with a
 // later target list. Optional refine/bridge picks are not mandatory keys.
 const current=d.search.phase==='seek-key'?active.filter(r=>r.tier<=level):[];
 const later=[...active.filter(r=>r.tier>level),...Object.values(c.chess).filter(r=>available(r)&&r.tier>level&&future.includes(r.canonicalFullName)&&!owned.has(r.canonicalFullName))];
 let next=later.length?Math.min(...later.map(r=>r.tier)):null;
 if(options.route==='aegir'&&profile.stage==='skadi-three'&&level===3)next=4;
 if(options.route==='siracusa'&&profile.stage==='tier2-lappland'&&level===2)next=3;
 if(options.route==='siracusa'&&profile.stage==='three-home'&&level<=3)next=4;
 return {currentCoreTier:current.length?Math.min(...current.map(r=>r.tier)):null,
  currentCorePending:current.length>0,nextCoreTier:next,
  coreSearchMode:current.length?'direct-current':next===level+1?'reward-next':next===level+2?'bridge-next':'access-or-refine',
  evidence:{current:current.map(r=>r.canonicalFullName),next:later.filter(r=>r.tier===next).map(r=>r.canonicalFullName)}};
}
