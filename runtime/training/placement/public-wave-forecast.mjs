// Opt-in public preview compiler. Inputs are the EXISTING native visible
// preview and static public templates. No actual wave, faction pick or RNG.
import{waveFromVisiblePreview}from'../placement/planning-view.mjs';
import{replacedCount,isFlyKey,gateOf,withBounties}from'../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/waves.js';
export function inferTemplateForecast(gd,round,visible,{bounties=null,playerId='p'}={}){
 const wave=waveFromVisiblePreview(gd,round,visible),tpl=gd.wave(gd.roundCfg(round).template),defs=gd.factions?.generation?.placeholders||Object.fromEntries(Object.entries(gd.factions?.templateSlots||{}).map(([slot,key])=>[key,{slot,fly:slot.endsWith('F')}])),actions=(tpl.spawns||[]).map((s,index)=>({s,index})).filter(({s})=>(!s.action||String(s.action).toUpperCase()==='SPAWN')&&s.tag!=='part'&&s.tag!=='boss'&&(s.key||s.enemyKey)!=='enemy_9012_acloon').sort((a,b)=>(a.s.time||0)-(b.s.time||0)||a.index-b.index),entries=visible.map((x,index)=>({x,index})).filter(({x})=>x.tag!=='bounty'&&x.source!=='bounty');
 const options=entries.map(({x})=>actions.map(({s,index})=>{const key=s.key||s.enemyKey,ph=defs[key],r=wave.routes[s.routeIndex||0],n=Math.max(1,Math.min(50,Number.isInteger(s.count)?s.count:1));if(!Number.isFinite(x.t)||Math.abs((s.time||0)-x.t)>1e-8||gateOf(r?.start,false)!==x.gate||!!x.fly!==isFlyKey(gd,x.enemyKey))return null;
 if(ph?!!ph.fly!==!!x.fly:key!==x.enemyKey)return null;const count=ph?replacedCount(gd,key,n,x.enemyKey):n;if(count!==(x.count||1))return null;const window=n*Math.max(0,s.interval||0),interval=count>1?(ph?Math.max(window/count,.05*window):Math.max(0,s.interval||0)):0;
 return{actionIndex:index,routeIndex:s.routeIndex||0,interval,slot:s.slot||ph?.slot|| (x.fly?'NF':x.elite?'E':'N')};}));
 const N=entries.length,M=actions.length,pre=Array.from({length:N+1},()=>new Int16Array(M+1)),post=Array.from({length:N+1},()=>new Int16Array(M+1));
 for(let i=0;i<N;i++)for(let j=0;j<M;j++)pre[i+1][j+1]=Math.max(pre[i][j+1],pre[i+1][j],options[i][j]?pre[i][j]+1:0);
 for(let i=N-1;i>=0;i--)for(let j=M-1;j>=0;j--)post[i][j]=Math.max(post[i+1][j],post[i][j+1],options[i][j]?post[i+1][j+1]+1:0);
 const matches=[],ambiguous=[],unmatched=[];for(let i=0;i<N;i++){const choices=[];for(let j=0;j<M;j++)if(options[i][j]&&pre[i][j]+1+post[i+1][j+1]===pre[N][M])choices.push(options[i][j]);
 let skip=0;for(let j=0;j<=M;j++)skip=Math.max(skip,pre[i][j]+post[i+1][j]);const unique=new Map(choices.map(x=>[JSON.stringify([x.routeIndex,x.interval,x.slot]),x]));
 if(skip<pre[N][M]&&unique.size===1){const q=[...unique.values()][0],k=entries[i].index;wave.spawns[k].routeIndex=q.routeIndex;wave.spawns[k].interval=q.interval;wave.spawns[k].mods.slot=q.slot;wave.spawns[k].preview.start=wave.routes[q.routeIndex]?.start;matches.push({previewIndex:k,...q});}
 else if(choices.length)ambiguous.push(entries[i].index);else unmatched.push(entries[i].index);
 }
 let retimed=false;
 // Bounty insertion is deterministic from OWN chosen cards and a fully
 // reconstructed base. actions are a local engine adapter, never a new input.
 if(matches.length===entries.length&&bounties){
  const baseSpawns=matches.slice().sort((a,b)=>a.actionIndex-b.actionIndex).map(q=>({...wave.spawns[q.previewIndex],actionIndex:q.actionIndex})),baseActions=matches.map(q=>{const original=tpl.spawns[q.actionIndex],n=Math.max(1,Math.min(50,Number.isInteger(original.count)?original.count:1)),sp=wave.spawns[q.previewIndex];return{index:q.actionIndex,key:sp.enemyKey,tplKey:original.key||original.enemyKey,slot:q.slot,time:sp.time,count:sp.count,tplCount:n,window:n*Math.max(0,original.interval||0),routeIndex:q.routeIndex,valid:true,server:!original.group};});
  wave.spawns=withBounties(gd,round,{...wave,spawns:baseSpawns,actions:baseActions},bounties,playerId);retimed=true;
 }
 return{wave,audit:{version:151,bountyRetimed:retimed,totalVisible:visible.length,ordinaryEntries:N,templateActions:M,maxMatched:pre[N][M],matches,ambiguous,unmatched,bountyFallbacks:visible.length-N,method:'Monotone alignment of public time/count/gate/motion against static template actions; infer only when every optimum agrees. Unknown entries keep the old approximation.'}};
}
