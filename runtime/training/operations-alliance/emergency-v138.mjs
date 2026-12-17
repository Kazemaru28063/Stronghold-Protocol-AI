import {createAllianceActor as shared} from './index-v82n.mjs';
import {createAllianceActor as routes} from './index-v138.mjs';
import {assets} from '../operations-cover/identity.mjs';
const home={kazimierz:'kazimierzShip',sargon:'sargonShip',yan:'yanShip',siracusa:'siracusaShip',aegir:'egirShip'};
const band={band_emperor:'kazimierz',band_pepe:'sargon',band_duyaoy:'yan',band_chiave:'siracusa',band_pith:'aegir',band_ermengard:'aegir'};
export function emergencyRoute(o,c){
 const taken=new Set();for(const p of o.public.players||[])if(p.playerId!==o.own.playerId&&p.alive!==false){if(band[p.bandId])taken.add(band[p.bandId]);for(const [r,h]of Object.entries(home))if((p.bonds||[]).some(b=>(b.id||b.bondId)===h&&b.active))taken.add(r);}
 const pool=Object.values(c.chess).filter(r=>!r.isGolden&&!r.isHidden&&(r.visible!==false||r.isDiy)&&!o.public.bannedChess?.includes(r.baseId)&&!o.own.diyBanned?.includes(r.baseId));
 const have=n=>pool.some(r=>r.canonicalFullName===n),owned=assets(o).filter(x=>x.kind==='chess');
 const keys={kazimierz:have('瑕光'),sargon:have('莎草')||have('至简'),yan:have('夕'),siracusa:have('拉普兰德')&&have('忍冬'),aegir:have('幽灵鲨')&&have('斯卡蒂')};
 const score=r=>owned.filter(x=>c.chess[x.id]?.bonds.includes(home[r])).length+(band[o.own.bandId]===r?4:0)+({sargon:2,yan:1,aegir:1,siracusa:0,kazimierz:0}[r]);
 return Object.keys(home).filter(r=>!taken.has(r)&&keys[r]&&new Set(pool.filter(x=>x.bonds.includes(home[r])).map(x=>x.canonicalFullName)).size>=(r==='aegir'?3:6)).sort((a,b)=>score(b)-score(a))[0]||null;
}
export function createEmergencyActor({branch='warfarin',rng,tuning={}}={}){
 let actor=shared({route:'mixed',branch,tempoK:.3,rng,tuning:{...tuning,generalizeContract:true,stageGoals138:true,emergency138:true}}),chosen=null,examined=false;
 function choose(o,c){if(o.public.round<=8||examined)return;examined=true;chosen=emergencyRoute(o,c);if(chosen)actor=routes({route:chosen,branch,tempoK:.3,rng,tuning:{...tuning,emergency138:false}});}
 return {get version(){return 'emergency-v138:'+(chosen||'combat');},get effectiveRoute(){return chosen||'mixed';},selectLineup(o,c){choose(o,c);return actor.selectLineup(o,c);},capacityAction(o,c){choose(o,c);return actor.capacityAction?.(o,c);},async runPrep(args){const o=await args.port.observe();choose(o,args.catalog);const out=await actor.runPrep(args);return {...out,emergency:{stage:chosen||'combat',round:o.public.round,originalBand:o.own.bandId,switchedStrategy:false}};}};
}
