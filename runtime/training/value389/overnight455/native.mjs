import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {evaluate} from '../../placement/environment.mjs';
import {buildBattleSpec} from '../../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/spec.js';
export const gz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
export const seed=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest().readUInt32LE();
export const output='training/value389/overnight455';
export function write(f,obj){fs.writeFileSync(f+'.part',JSON.stringify(obj));fs.renameSync(f+'.part',f);}
export const ledger=f=>fs.readFileSync(f,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
const clean=p=>{const q=buildBattleSpec({players:[p]}).players[0];return {...q,playerId:'p',units:q.units.toSorted((a,b)=>a.uid-b.uid)};};
const nz=v=>Object.fromEntries(Object.entries(v||{}).filter(([,n])=>n));
export function battle(folder,t){
 const {s,d,preview}=gz(folder+'/scene-'+t+'-0.gz');
 const rec=gz(folder+'/player-'+t+'.json.gz').battles.find(b=>b.spec.kind==='normal');assert(rec,'missing native witness');
 const spy=rec.spec,orig=spy.players[0],ref=rec.expected.perPlayer.random0;
 // In team mode the original players' bands and seat IDs are public before placement.
 // Preserve their order as well as the aggregate matchBands used by field medic.
 if(orig.contentInfo?.teammates?.length)s.publicTeammates=orig.contentInfo.teammates.map(({playerId,bandId})=>({playerId,bandId}));
 const spawns=structuredClone(spy.spawns);
 for(const w of spawns)if(w.ownerPlayerId==='random0')w.ownerPlayerId='p';
 let offset=0,captured;
 function run(team,layout,n,verify=false,trace={}){
  return evaluate(team,layout,n,{capture:trace.capture??false,onBattle:trace.onBattle,afterApply:({m})=>{const normal=m._normalOpts.bind(m);
   m._normalOpts=ps=>{const opts=normal(ps),player=opts.players[0];player.contentInfo.handUnits+=offset;
    const tokens=player.units.filter(u=>u.kind==='token');
    for(const unit of tokens){
     const same=u=>u.kind==='token'&&u.ownerUid===unit.ownerUid&&u.tokenId===unit.tokenId;
     const prior=orig.units.filter(same),current=tokens.filter(same);
     const exactlyHere=prior.filter(u=>u.row===unit.row&&u.col===unit.col);
     const source=prior.length===1&&current.length===1?prior[0]:exactlyHere.length===1?exactlyHere[0]:null;
     if(source&&!player.units.some(u=>u!==unit&&u.uid===source.uid))unit.uid=source.uid;
    }
    if(verify)captured=clean(player);
    trace.adjustPlayer?.(player);
    return {...opts,seed:n,spawns:structuredClone(spawns),routes:spy.routes,flags:spy.flags,timeLimit:spy.timeLimit,enemyOverrides:spy.enemyOverrides,waveId:spy.waveId};
   };
  }});
 }
 let check=run(s,d,spy.seed,true);offset=orig.contentInfo.handUnits-captured.contentInfo.handUnits;
 if(offset)check=run(s,d,spy.seed,true);
 const expected=clean(orig);
 const bad=Object.keys(expected).filter(k=>!isDeepStrictEqual(expected[k],captured[k]));
 if(bad.length&&process.env.STUDY455_SPEC_DIFF==='1'){
  const name=folder.split(/[\\/]/).at(-1);
  write(output+'/spec-diff-'+name+'-'+t+'.json',{expected,captured});
 }
 assert(!bad.length,'battle-input mismatch '+bad.join(','));
 assert.equal(check.leaks,ref.leaked.filter(e=>e.counted!==false).length,'executed leaks');
 assert.deepEqual(nz(check.battleGains),nz(ref.layerGains),'executed layer gains');
 return {s,d,preview,run};
}
