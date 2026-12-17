import fs from 'node:fs';
import path from 'node:path';
import {gz,seed,write,output} from './native.mjs';
import {publicBoss378} from '../../placement/public-study378.mjs';
import {evaluateBossWithRefill} from '../../placement/boss-environment.mjs';
import {specializedBossPlacement} from '../../placement/boss-specialist-placement.mjs';
import {exchangeBossUnits} from '../../tempo385/boss-substitution.mjs';
import {visibleWave} from './visible-wave.mjs';
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function prefer(x,y){
 // Compare clear first, then time when both clear. When both fail, use sustained damage.
 const paired=x.map((a,i)=>{
  const b=y[i];
  if(a[0]!==b[0])return a[0]-b[0];
  if(a[0]&&b[0])return Math.max(-.25,Math.min(.25,(b[1]-a[1])/120));
  return .2*Math.tanh(Math.log((a[2]+1)/(b[2]+1)));
 });
 const avg=mean(paired),se=Math.sqrt(mean(paired.map(v=>(v-avg)**2))/(paired.length-1));
 return avg>Math.max(.002,1.64*se)&&x.reduce((s,v)=>s+v[0],0)>=y.reduce((s,v)=>s+v[0],0);
}
export function choose(pub,options,tag){
 const panels={};
 const grade=(label,d)=>[0,1].map(j=>Array.from({length:12},(_,i)=>{
  const v=evaluateBossWithRefill(pub,d,seed('certify-public455',tag,j,i),{prefixSeconds:240});return [Number(v.victory),v.victory?v.time/2:null,v.sustain.dps];}));
 let best=0;
 for(let i=0;i<options.length;i++){
  const [k,d]=options[i];const p=panels[k]=grade(k,d);
  if(i&&p.every((xs,j)=>prefer(xs,panels[options[best][0]][j])))best=i;
 }
 return {name:options[best][0],deployments:options[best][1],panels};
}
export function certifiedBoss(view,guarded,root,visible){
 const wave=visibleWave({modeId:view.modeId,round:view.round,bossId:view.bossId,...visible});
 if(!wave||view.team.length!==1)return guarded;
 if(guarded.selected==='incumbent-fast-clear')return {...guarded,certification:'public-12-fast'};
 const known={...view,waves:[wave]},start=performance.now();
 const deep=specializedBossPlacement(known,{budget:'standard'});
 const unique=[],seen=new Set();
 for(const [k,dep] of [['guarded',guarded.deployments],['quick',root.deployments],['publicDeep',deep.deployments]]){
  const sig=JSON.stringify(dep);if(!seen.has(sig)){unique.push([k,dep]);seen.add(sig);}
 }
 const choice=choose(known,unique,[known.stageId,known.round,known.bossId]);
 return {...guarded,selected:choice.name,certification:'two-public-panels',deployments:choice.deployments,elapsedMs:(guarded.elapsedMs??0)+performance.now()-start,
  panels:Object.fromEntries(Object.entries(choice.panels).map(([k,p])=>[k,p.map(a=>({wins:a.reduce((s,r)=>s+r[0],0),dps:mean(a.map(r=>r[2]))}))]))};
}
async function audit(idx,arm){
 const cases=JSON.parse(fs.readFileSync(output+'/boss-cases.json')),meta=cases[idx],{scenario:s,deployments}=gz(meta.scene);
 const o=gz(path.dirname(meta.scene)+'/roster-14-0.gz').input,p=s.team[0],ref=output+'/boss-attribution-'+idx+'-'+arm+'.json';
 if(!fs.existsSync(ref))return;
 if(arm==='goldFartooth')exchangeBossUnits(p,[p.roster.filter(u=>u.name==='砾'&&u.id.endsWith('_a')&&!u.items.length).sort((a,b)=>a.uid-b.uid)[0]],[p.bench.find(u=>u.name==='远牙'&&u.id.endsWith('_b'))]);
 const pub=publicBoss378(s),w=visibleWave({modeId:pub.modeId,round:pub.round,bossId:pub.bossId,factions:o.factions,preview:o.rawPreview});
 if(!w)throw Error('unmatched');
 const known={...pub,waves:[w]},file=output+'/certified-boss-'+idx+'-'+arm+'.json';
 if(fs.existsSync(file))return;
 const guarded=JSON.parse(fs.readFileSync(ref)).layout;
 const old=JSON.parse(fs.readFileSync(output+'/visible-boss-'+idx+'.json')).candidates;
 const options=[['guarded',guarded]];
 if(arm==='original'){options.push(['recorded',deployments]);if(old.strong)options.push(['publicDeep',old.strong.d]);}
 if(arm!=='original'||!old.strong)options.push(['publicDeep',specializedBossPlacement(known,{budget:'standard'}).deployments]);
 const selected=choose(known,options,[meta.id,meta.route]),scores={};
 for(const [k,d] of options)scores[k]=Array.from({length:48},(_,i)=>{const v=evaluateBossWithRefill(s,d,seed('455-certify-native-test',meta.env,i),{prefixSeconds:240});return [Number(v.victory),v.victory?v.time/2:null,v.sustain.dps];});
 write(file,{idx,arm,meta,pick:selected.name,panels:selected.panels,scores,deployments:selected.deployments});console.log(idx,arm,selected.name);
}
if(process.argv[1]&&path.basename(process.argv[1])==='boss-certify.mjs')for(const s of process.argv.slice(2)){const [idx,arm='original']=s.split('/');await audit(Number(idx),arm);}
