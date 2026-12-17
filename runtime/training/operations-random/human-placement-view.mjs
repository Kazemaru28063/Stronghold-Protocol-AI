// The REAL human client's pure placement rules, driven only by the same public
// and own-private messages. No PlayerState, bot helper or server-only legality
// query is exposed to the placement executor.
import {placementContext,indexPieces,tileAllows,canPlace,dropIntent,summonRange,summonExcluded} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/public/js/ui/gameLogic/placement.js';
import {deployFieldOf} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/public/js/ui/gameLogic/camera.js';
export function createHumanPlacementView({observeFrames,clientData}){
 let cached=null,ctx=null;const frames=()=>cached??=observeFrames(),priv=()=>frames().private;
 const context=()=>ctx??=placementContext({priv:priv(),stage:clientData.stages[frames().public.stageId],editable:frames().public.phase==='PREP'&&!priv().ready&&priv().alive,field:deployFieldOf(frames().public,priv().playerId),getChess:id=>clientData.chess[id],getToken:id=>clientData.tokens[id],getItem:id=>clientData.items[id],getEffect:id=>clientData.effects[id],backups:clientData.backups});
 return{refresh(){cached=null;ctx=null;},get board(){return new Map(priv().board.map(p=>[`${p.row},${p.col}`,p]));},get hand(){return priv().hand;},get temp(){return priv().temp;},get deployCount(){return priv().deployCount;},get deployCap(){return priv().deployCap;},
  find(uid){const loc=indexPieces(priv()).get(uid);return loc?{...loc,key:loc.area==='board'?`${loc.row},${loc.col}`:null}:null;},
  deployMap(){const c=context();return new Map([...c.deploy.ranged].map(k=>[k,c.deploy.melee.has(k)?'melee':'ranged']));},
  legalTile(p,row,col){const c=context(),k=`${row},${col}`,inside=summonRange(c,p),outside=summonExcluded(c,p);return tileAllows(c,p,row,col)&&(!inside||inside.has(k))&&(!outside||!outside.has(k));},
  moveIntent(uid,to){const c=context(),gate=canPlace(c,uid,to);return{gate,intent:dropIntent(c,uid,to)};}
 };
}
