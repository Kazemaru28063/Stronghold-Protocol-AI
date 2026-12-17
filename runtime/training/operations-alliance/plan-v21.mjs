import {kazContract} from './mechanisms-v21.mjs';
import {routeKeyValue,semanticContext} from './semantics-v21.mjs';
import {assets} from './identity.mjs';
import {routeName,routeSpec} from './routes-v21.mjs';
import {allianceObjectives} from './objectives-v21.mjs';
import {memberCounts} from './membership.mjs';
import {middlePlacementDemand} from './demand-all-v21.mjs';
import {reserveCounterValue} from './counter-plan-v21.mjs';
export function alliancePlan(o,c,state={}){
 const options=state.tuning||{},route=routeName(o,options),spec=routeSpec(o,options),all=assets(o).filter(p=>p.kind==='chess'),names=new Set(all.map(p=>c.chess[p.id]?.canonicalFullName)),has=n=>names.has(n),level=o.own.shop.level,k=options.tempoK??0,objectives=allianceObjectives(o,c,options);
 let targetLevel=objectives.targetLevel,phase='conditional-search';
 const targets={yan:[['琳琅诗怀雅',3],['夕',5],['溯光星源',6]],sargon:[['至简',3],['缇缇',5],['异客',6]],kazimierz:[['砾',2],['瑕光',3],['远牙',4],['玛恩纳',5]],kjerag:[['空弦',3],['灵知',4],['凛御银灰',5]],laterano:[['隐现',1],['空弦',3],['莫斯提马',4],['圣约送葬人',5],['蕾缪安',6]],victoria:[['薄绿',3],['号角',5],['烛煌',5],['维娜·维多利亚',6]],aegir:[['幽灵鲨',3],['歌蕾蒂娅',4],['浊心斯卡蒂',5]],mixed:[['空弦',3],['莱恩哈特',4],['引星棘刺',5]]};
 const inPool=n=>Object.values(c.chess).some(r=>!r.isGolden&&r.canonicalFullName===n&&!o.public.bannedChess?.includes(r.baseId)&&(o.stockEstimate?.kind!=='exact-public'||(o.stockEstimate.remainingById[r.baseId]||0)>0));
 const hasRouteGoal=k>0&&route!=='mixed';
 if(hasRouteGoal&&targets[route]){const next=targets[route].find(([n])=>!has(n)&&inPool(n));if(next){targetLevel=Math.max(targetLevel,level,Object.values(c.chess).find(r=>!r.isGolden&&r.canonicalFullName===next[0])?.tier||next[1]);phase='key-access:'+next[0];}}
 if(k===0&&!hasRouteGoal){targetLevel=level<2?2:level;phase='opening-cover';const useful=all.filter(p=>c.chess[p.id]&&['steadShip','deputShip','preciShip','arcaneShip'].some(id=>c.chess[p.id].bonds.includes(id)));if(level>=2&&all.length>=8&&useful.filter(p=>c.chess[p.id].isGolden).length>=5)targetLevel=Math.min(6,level+1);}
 if(route==='siracusa'&&k>0){const count=new Set(all.filter(p=>c.chess[p.id]?.bonds.includes('siracusaShip')).map(p=>c.chess[p.id].canonicalFullName)).size;targetLevel=level<2?2:level<=2&&count<5&&o.public.round<8?2:level<3?3:count<6?4:has('阿罗玛')?5:4;phase=targetLevel<=2?'chiave-low-tier-cycle':'chiave-expand-six';}
 const routeContract=route==='kazimierz'?kazContract(o,c):null;if(routeContract&&level>=2&&level>=routeContract.maxSearchLevel){targetLevel=level;phase='required-package:'+routeContract.missing.join('/');}
 const counters=reserveCounterValue(o,c,options),urgentCounter=!!(counters?.needs.airNow&&counters.coverage.primary<(o.public.round>=4?2:1));
 const missing=spec.keys.filter(key=>routeKeyValue(key,semanticContext(o,c,options))>=2&&!has(key.name)&&inPool(key.name)).map(x=>x.name),searchableMissing=missing.filter(n=>Object.values(c.chess).some(r=>r.canonicalFullName===n&&r.tier<=level));
 const expires=o.own.bandId==='band_duyaoy',special=expires?Math.max(0,2-(state.refreshes||0)):state.specialRefreshes||0,eligibleMissing=route==='sargon'&&(!has('至简')&&level>=3||!has('缇缇')&&level>=5||level>=6&&!has('异客')&&!has('佩佩'));
 const reserveSpecial=route==='sargon'&&special>0&&k>=.35&&[2,4].includes(level)&&!urgentCounter,specialReady=expires?special>0:route==='sargon'&&special>0&&!reserveSpecial&&(eligibleMissing||urgentCounter||k<.35);
 const counts=memberCounts(o,c,all.filter(p=>p.zone==='board').map(p=>p.uid)),demand=middlePlacementDemand(o,counts,k,{route});
 objectives.targetLevel=Math.max(1,Math.min(o.own.shop.maxLevel,targetLevel));
 const accessDiscipline=route==='sargon'?{variant:'356',targetLevel:objectives.targetLevel,currentLevel:level,intermediate:[2,4].includes(level),patience:.1+2.2*k*k,bankValue:objectives.directedLevels[objectives.targetLevel-1]?.value||0,currentRollValue:objectives.directed.value,tokenOpportunityCost:reserveSpecial?(objectives.directedLevels[objectives.targetLevel-1]?.value||0)*(.2+4*k*k):0,reason:'定向刷新保存到可抽关键牌等级，当前急迫对策可改变选择'}:null;
 return{route,routeContract,home:spec.home,phase,missing,searchableMissing,level,targetLevel:objectives.targetLevel,objectives,accessDiscipline,specialRefreshes:special,directedRefresh:specialReady,directedExpires:expires,reserveSpecial,urgentCounter,specialReady,specialShop:state.specialShopRound===o.public.round,development:true,counters,demand,layoutIntent:route==='aegir'?'connected-devour-tree-multiple-terminals':route==='kjerag'?'freeze-inside-allied-fire-with-live-ice-starters':route==='kazimierz'?'sacrificial-rightmost-gravel-and-safe-carry':route==='victoria'?'distinct-tier-members-and-equipped-blaze':route==='laterano'?'safe-ammo-spenders-with-mostima-adjacency':'effective-frontline-healing-and-route-interactions',coverIntent:{ownLeakBudget:demand.leakBudget,teammateLeakCount:'unknown',preserve:'important survivors; helper qualification requires own zero leaks'},source:'public-state-and-successful-native-actions'};
}
