// Small spatial priors for the leader abilities implemented in native bosses.js.
// These are mechanic descriptors, not named map formations or simulated damage.
const xy=k=>k.split(',').map(Number),dist=(a,b)=>{const x=xy(a),y=xy(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
const definitions={
 boss_1:{kind:'highest-atk-square',shape:'square',radius:1,range:8,airInterception:true},
 boss_8:{kind:'highest-atk-square',shape:'square',radius:1,range:8,airInterception:true},
 boss_2:{kind:'highest-def-ramp',shape:'point',range:2},boss_9:{kind:'highest-def-ramp',shape:'point',range:2,parts:true},
 boss_3:{kind:'echo-pulse',shape:'circle',radius:1.6},boss_10:{kind:'echo-pulse',shape:'circle',radius:1.6},
 boss_4:{kind:'highest-def-multiple',shape:'point',radius:0,targets:2},
 boss_5:{kind:'blink-and-circle',shape:'circle',radius:2},
 boss_6:{kind:'random-plus',shape:'plus',radius:1,range:3.4},
 boss_7:{kind:'whole-column',shape:'column'}
};
export function bossSpatialRisk(bossId,layout,profiles,unitValues,targets,healingLinks){
 const rule=definitions[bossId],sites=[],grid=new Map(),links=[],warnings=[];
 if(!rule)return {penalty:0,sites,grid:[],links,warnings,rule:null};
 const leaders=targets.filter(t=>t.boss),importance=unitValues.map(u=>1+Math.min(4,u.bossDps/1500)+Math.min(2,u.escortValue/2000));
 const shape=(a,b)=>{const x=xy(a),y=xy(b),dr=Math.abs(x[0]-y[0]),dc=Math.abs(x[1]-y[1]);return rule.shape==='plus'?dr+dc<=1:rule.shape==='column'?dc===0:rule.shape==='square'?Math.max(dr,dc)<=rule.radius:rule.shape==='circle'?dist(a,b)<=rule.radius:a===b;};
 let penalty=0;
 const available=[...layout.keys()].filter(i=>{
  const f=profiles[i].stats.flags||{};if(f.untargetable||f.sleep||f.stealth||f.camou||f.liftoff)return false;
  if(!rule.range||!leaders.some(t=>t.stationary))return true;
  const p=xy(layout[i].key);return leaders.some(t=>Math.hypot(p[0]-t.center[0],p[1]-t.center[1])<=rule.range);
 });
 let primaries=available,normalizer=1;
 if(rule.kind.startsWith('highest-atk')){const max=Math.max(...available.map(i=>profiles[i].stats.atk));primaries=available.filter(i=>profiles[i].stats.atk>=max*.99);normalizer=Math.max(1,primaries.length);}
 else if(rule.kind.startsWith('highest-def')){primaries=available.slice().sort((a,b)=>profiles[b].stats.def-profiles[a].stats.def).slice(0,rule.targets||1);normalizer=1;}
 else normalizer=Math.max(1,primaries.length);
 for(const i of primaries){
  const p=layout[i],covered=layout.flatMap((q,j)=>j!==i&&!profiles[j].stats.flags?.stealth&&!profiles[j].stats.flags?.untargetable&&(!profiles[j].stats.flags?.liftoff||rule.airInterception)&&shape(p.key,q.key)?[j]:[]);
  const direct=profiles[i].incoming*2/Math.max(1,profiles[i].stats.maxHp),aid=healingLinks.filter(l=>l.target===i).reduce((n,l)=>n+l.amount,0),vulnerability=Math.max(.2,direct-1,.5*direct/(1+Math.min(1,aid/1000)));
  let cost=(rule.kind.startsWith('highest-def')?importance[i]*vulnerability:0);
  for(const j of covered){const c=importance[j]*Math.min(3,profiles[j].incoming*2/Math.max(1,profiles[j].stats.maxHp));cost+=c;links.push({source:i,target:j,shape:rule.shape,weight:c/normalizer});}
  if(rule.airInterception){
   const intercept=profiles.reduce((n,r,j)=>n+((r.baseAir||r.skillAir)&&(r.initial.has(p.key)||r.active.has(p.key))?Math.max(r.offDps,r.onDps):0),0);
   cost*=1/(1+intercept/2500);
   if(!intercept&&importance[i]>2)warnings.push('高攻击主力可能成为胄的飞弹落点，附近缺少对空拦截覆盖');
  }
  const weight=cost/normalizer;penalty+=weight;grid.set(p.key,(grid.get(p.key)||0)+weight);
  sites.push({unit:i,key:p.key,kind:rule.kind,victims:covered,penalty:weight,healRate:aid,finiteHp:profiles[i].stats.maxHp});
 }
 if(rule.kind==='echo-pulse')warnings.push('余音按命中次数切换形态并触发脉冲；初始领袖覆盖不能代替对余音的实测检查');
 if(rule.kind==='highest-def-ramp'&&rule.parts)warnings.push('隐秘铳存在护盾部件与传递伤害；需同时检查部件处理，不能只看本体DPS');
 return {penalty,sites,grid:[...grid].map(([key,value])=>({key,value})),links,warnings:[...new Set(warnings)],rule};
}
