// Archives may omit the public faction list. Match only the visible identities,
// counts and gates against the full static catalogue, never a recorded schedule.
import {visibleWave}from '../value389/overnight455/visible-wave.mjs';
import {publicFieldFight}from '../placement/public-study378.mjs';
import {data}from '../placement/environment.mjs';
import {GameData}from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/gamedata.js';
const buckets=new Map();
export function attachTemplate(m){
 if(m.boss)return;
 const {s,preview}=m;
 if(!buckets.has(s.modeId))buckets.set(s.modeId,Object.keys(new GameData(data,s.modeId).factions.types).filter(k=>k!=='SPECIAL'));
 m.factions=buckets.get(s.modeId);
 const wave=visibleWave({modeId:s.modeId,round:s.round,preview,factions:m.factions});
 const fight=publicFieldFight(s,wave);
 if(wave&&fight.wave===wave){m.template=true;m.fight=fight;}
 return !!m.template;
}