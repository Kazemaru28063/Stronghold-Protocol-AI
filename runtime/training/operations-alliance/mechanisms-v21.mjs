// Public per-instance capabilities; geometry/timing remain placement's responsibility.
import {assets} from './identity.mjs';
import {pieceBonds} from './membership.mjs';
const named=(p,c)=>c.chess[p.id]?.canonicalFullName;
const sum=(xs,f)=>xs.reduce((s,x)=>s+(f(x)||0),0);
export function targetFraction(o,c,kind,air){
 const xs=o.own.nextEnemies||[],total=sum(xs,x=>x.count||1);if(!total)return .5;
 return sum(xs,e=>{const s=c.enemies[e.enemyKey]?.stats||{},keys=kind==='freeze'?['freeze','frozen']:kind==='bind'?['bind','bound']:kind==='slow'?['slow','sluggish']:[kind];return(!e.fly||air)&&!keys.some(k=>s.immunities?.[k]||s.otherImmunities?.includes(k))?(e.count||1):0;})/total;
}
export function talentControl(r,o,c){
 const ts=(r.talents||[]).map(t=>t.bb||{}),bind=ts.find(t=>t.steal_atk&&t.duration),slow=ts.find(t=>t.move_speed<0),air=!!r.canHitFly;
 const bindValue=bind?Math.min(1,bind.duration/5)*targetFraction(o,c,'bind',air):0;
 const slowValue=slow?Math.min(.8,-slow.move_speed*2)*targetFraction(o,c,'slow',air):0;
 return{value:bindValue+slowValue,bindSeconds:bind?.duration||0,slowFraction:slow?-slow.move_speed:0,scope:'Native talent potential; first-hit per enemy, range and contact not certified'};
}
export function repeatDemand(o,c,r,route){
 const all=assets(o).filter(p=>p.kind==='chess'&&named(p,c)===r.canonicalFullName),n=all.length;
 const targets={yan:{'小满':2,'夕':2,'溯光星源':2},kazimierz:{'砾':3,'瑕光':2},kjerag:{'灵知':2},sargon:{'缇缇':2},laterano:{'莫斯提马':2}};
 const desired=targets[route]?.[r.canonicalFullName]||1;
 return{desired,owned:n,missing:Math.max(0,desired-n),value:n>0&&n<desired?Math.max(1,4-n):0,reason:'Independent field instance, not another covenant identity; slot and actual matchup still compared'};
}
export function kazContract(o,c){
 const all=assets(o).filter(p=>p.kind==='chess'),has=n=>all.some(p=>named(p,c)===n),distinct=id=>new Set(all.filter(p=>pieceBonds(p,c).includes(id)).map(p=>named(p,c))).size;
 const bans=new Set(o.public.bannedChess||[]),available=id=>Object.values(c.chess).some(r=>!r.isGolden&&r.visible!==false&&!r.isHidden&&!r.isDiy&&r.tier<=2&&r.bonds.includes(id)&&!(id==='indomShip'&&r.canonicalFullName==='砾')&&!bans.has(r.baseId));
 const missing=[];if(!has('砾'))missing.push('砾');if(distinct('indomShip')<2)missing.push('indomShip');if(!has('瑕光'))missing.push('瑕光');if(distinct('raidShip')<2)missing.push('raidShip');
 return{missing,gravel:has('砾'),blemishine:has('瑕光'),indom:distinct('indomShip')>=2,raid:distinct('raidShip')>=2,maxSearchLevel:!has('砾')||distinct('indomShip')<2?2:!has('瑕光')||distinct('raidShip')<2?3:6,openingPossible:available('indomShip')&&available('raidShip')};
}
export function kazFieldDeficits(o,c,ps,counts){
 const held=assets(o).filter(p=>p.kind==='chess'),has=(xs,n)=>xs.some(p=>named(p,c)===n),ids=[];
 for(const n of ['砾','瑕光'])if(has(held,n)&&!has(ps,n))ids.push('field:'+n);
 for(const id of ['indomShip','raidShip']){const names=new Set(held.filter(p=>pieceBonds(p,c).includes(id)).map(p=>named(p,c)));if(names.size>=2&&!counts[id]?.active)ids.push('field:'+id);}
 return ids;
}
export function gainEstimate(o,options={}){
 const observed=Math.max(0,options.gainLedger?.count||0)+(o.planningGainDelta||0),remaining=Math.min(4,Math.max(0,Math.floor((o.own.funds||0)/3)));
 return{observed,estimatedRemaining:remaining,value:observed+remaining,confidence:'observed-lower-bound-plus-budget-proxy'};
}
export function observeGains(state,o){
 if(o.public.phase!=='PREP')return;
 const current=assets(o).filter(p=>p.kind==='chess');
 if(state.gainRound!==o.public.round){state.gainRound=o.public.round;state.gainCount=0;}
 const previous=state.gainSeen||new Set();for(const p of current)if(!previous.has(p.uid))state.gainCount++;
 state.gainSeen=new Set(current.map(p=>p.uid));state.tuning.gainLedger={round:state.gainRound,count:state.gainCount,confidence:'visible-new-piece-lower-bound'};
}
export function coldInstances(ps,c){
 const rows=ps.map(p=>{const r=c.chess[p.id],ice=(p.items||[]).filter(i=>/不融冰/.test(c.items[i.id]?.name)).length,rate=(r.stats?.aspd||100)/100/Math.max(.3,r.stats?.bat||1.6),multi=Math.min(5,r.skill?.bb?.['attack@max_target']||r.trait?.bb?.['attack@max_target']||1),native=['灵知','凛御银灰'].includes(named(p,c))?1.5:0;return{uid:p.uid,native,ice,hits:rate*Math.sqrt(multi),value:ice*rate*Math.sqrt(multi)+native};});
 return{value:Math.min(6,sum(rows,r=>r.value)),native:rows.some(r=>r.native>0),instances:rows.filter(r=>r.value>0).length,rows};
}
export function coldControlValue(o,c,ps,rs,counts,ice){
 const b=c.bonds.kjeragShip.bb,L=counts.kjeragShip?.layers||0,six=(counts.kjeragShip?.count||0)>=6,interval=b['bond_eff_kjerag[storm].interval']||25,duration=(b['bond_eff_kjerag[storm].base_time']||20)+(b['bond_eff_kjerag[storm].time_per_stack']||.1)*L;
 const applicable=targetFraction(o,c,'freeze',true),slows=sum(rs,r=>r.talentControl?.slowFraction||0),binds=sum(rs,r=>Math.min(1,(r.talentControl?.bindSeconds||0)/5));
 const readiness=Math.min(1,ice.value/3),bridge=Math.min(1,.25+slows+binds*.35+sum(rs,r=>r.tank)*.12),warmup=.55+.45*bridge,duty=Math.min(1,duration/interval);
 const value=applicable*(six?readiness*duty*warmup*(5+Math.min(4,ice.instances)+2*bridge):readiness*(1+bridge));
 return{value,six,applicable,readiness,bridge,warmup,duty,firstWindSeconds:interval,scope:'Sustained control potential, not guaranteed permanent freeze or repeated freeze-entry rewards; geometry unverified'};
}
