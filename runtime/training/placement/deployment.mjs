import {stoneSite} from './selfselect-kits.mjs';
import {planningView} from './planning-view.mjs';
// Joint prep placement adapter. Operator geometry teachers may keep returning
// arrays; complete them here before scoring full actions in the real engine.
import assert from 'node:assert/strict';
import {prepare,applyLayout,defaultLayout,mutate,rng,loadoutPolicy,signature} from './environment.mjs';
import {deploymentKind,placementPolicy,operatorLayout,summonSlots,legalSummonChoices,placeSummon} from './prep-summons.mjs';
import {planLayout,rangeRec,rangeTiles,fieldModel} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/match/bot.js';
import {frontOf} from '../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/server/sim/dir.js';
export {placementPolicy};
const isStone=s=>s.tokenId==='token_10064_wang_stone1';
const identity=s=>`${s.owner}:${s.tokenId}:${s.slot}`;
const action=(slot,p)=>({owner:slot.owner,tokenId:slot.tokenId,slot:slot.slot,key:p?.key??null,dir:p?.dir||'RIGHT'});

// Only proposal heuristics: the final score always comes from actual combat.
function geometryScore(e,slot,p,model,operators){
  const rec=e.ps.gd.token(slot.tokenId),[r,c]=p.key.split(',').map(Number);
  const cover=new Set(rangeTiles(rec,r,c,p.dir));
  const friendCoverage=operators.reduce((sum,u)=>sum+(cover.has(u.key)?1+u.threat:0),0);
  const front=e.m.gd.token(slot.tokenId)?.frontSupport;
  const support=rec?.attackKind==='heal'||/skadi2|silent|cathy|shamare/.test(slot.tokenId);
  const road=model.ground.has(p.key)?1:0;
  const roadsCovered=[...cover].filter(k=>model.ground.has(k)).length;
  const fireAt=operators.filter(u=>u.cover.has(p.key)).reduce((sum,u)=>sum+u.threat,0);
  // Cathy protects the operator in front, so its facing is meaningful even if
  // the token's ordinary attack range is empty. This is a proposal, not a rule override.
  const frontKey=frontOf(r,c,p.dir).join(',');
  const frontFriend=operators.find(u=>u.key===frontKey);
  if(/cathy/.test(slot.tokenId)||front)return (frontFriend?8+frontFriend.threat:0)+friendCoverage;
  if(support)return 3*friendCoverage+roadsCovered*.1;
  return road*(3+fireAt)+roadsCovered*.3;
}

export function completeDeployment(s,operators=defaultLayout(s),{mode='guided',seed=17041,previous=null,omitChance=0}={}){
  operators=structuredClone(operatorLayout(operators));const e=prepare(planningView(s),1),random=rng(seed);
  try{
    applyLayout(e,operators);
    const slots=summonSlots(e);
    if(!slots.length)return {kind:deploymentKind,v:2,loadoutPolicy:e.loadoutPolicy,operators,summons:[]};
    const model=fieldModel(e.m,e.ps);
    const ops=e.pieces.map((piece,i)=>{
      const rec=rangeRec(e.ps,e.ps.gd.chess(piece.id)),p=operators[i];
      return {key:p.key,cover:new Set(rangeTiles(rec,...p.key.split(',').map(Number),p.dir)),
        threat:rec.attackKind==='heal'?0:Math.max(.2,(rec.stats?.atk||0)/600)};
    });
    const old=new Map((previous?.summons||[]).map(x=>[identity(x),x]));const summons=[];
    for(const slot of slots){
      const legal=legalSummonChoices(e,slot);let chosen=null;
      const prior=old.get(identity(slot));
      if(isStone(slot)&&summons.some(a=>isStone(a)&&a.key!==null))chosen=null;
      else if(isStone(slot)&&mode!=='none'&&legal.length){
        const owner=operators[slot.owner],rec=e.ps.gd.chess(e.pieces[slot.owner].id);
        const skillRec=rangeRec(e.ps,rec),active=new Set(rangeTiles({...skillRec,rangeGrid:[[-2,0],[-2,1],[-2,2],[-2,3],[-2,4],[-1,0],[-1,1],[-1,2],[-1,3],[-1,4],[0,0],[0,1],[0,2],[0,3],[0,4],[1,0],[1,1],[1,2],[1,3],[1,4],[2,0],[2,1],[2,2],[2,3],[2,4]]},...owner.key.split(',').map(Number),owner.dir));
        const site=stoneSite({owner,active,legal:new Set(legal.map(q=>q.key)),walkable:model.ground,occupied:new Set(e.ps.board.keys()),routes:model.routes});
        chosen=(mode==='repair'&&prior?.key&&legal.some(q=>q.key===prior.key))?prior:site;
        if(['random','diverse'].includes(mode)&&legal.length)chosen=legal[Math.floor(random()*legal.length)];
      }
      else if(prior&&mode==='repair'&&(prior.key===null||legal.some(x=>x.key===prior.key&&x.dir===prior.dir)))chosen=prior;
      else if(mode!=='none'&&legal.length&&random()>=omitChance){
        if(mode==='random')chosen=legal[Math.floor(random()*legal.length)];
        else if(mode==='shipped'){
          const piece=[...e.ps.hand,...e.ps.temp].find(p=>p?.kind==='token'&&p.ownerUid===e.pieces[slot.owner].uid&&p.id===slot.tokenId);
          const plan=planLayout(e.m,e.ps,[piece],undefined,{occupied:new Set(e.ps.board.keys())});
          chosen=legal.find(x=>x.key===plan.get(piece.uid)&&x.dir===(plan.dirs.get(piece.uid)||'RIGHT'))||legal[0];
        }else{
          const ranked=legal.map(x=>({x,v:geometryScore(e,slot,x,model,ops)+random()*1e-5})).sort((a,b)=>b.v-a.v);
          chosen=ranked[Math.floor(random()*Math.min(mode==='diverse'?24:1,ranked.length))].x;
        }
      }
      if(isStone(slot)&&summons.some(a=>isStone(a)&&a.key!==null))chosen=null;
      const a=action(slot,chosen);placeSummon(e,a);summons.push(a);
    }
    return {kind:deploymentKind,v:2,loadoutPolicy:e.loadoutPolicy,operators,summons};
  }finally{e.dispose();}
}

// An observation has no outcomes, evaluation seeds, family IDs or future combat
// state. Legal choices reflect only the given earlier summon placements.
export function deploymentObservation(s,operators,prefix=[]){
  const e=prepare(planningView(s),1);try{
    applyLayout(e,operatorLayout(operators));const slots=summonSlots(e);
    assert.ok(prefix.length<=slots.length);
    assert.ok(prefix.filter(q=>isStone(q)&&q.key!==null).length<=1,'At most one manually deployed Wang stone');
    for(let i=0;i<prefix.length;i++){
      assert.equal(identity(prefix[i]),identity(slots[i]),'Prefix must use canonical summon slots');placeSummon(e,prefix[i]);
    }
    return {placementPolicy,loadoutPolicy:e.loadoutPolicy,operators:operatorLayout(operators).map((p,i)=>({owner:i,id:e.pieces[i].id,...p})),
      summons:slots.map((slot,i)=>({...slot,chosen:i<prefix.length?structuredClone(prefix[i]):null,
        legal:i>=prefix.length?[{key:null,dir:'RIGHT'},...(isStone(slot)&&prefix.some(q=>isStone(q)&&q.key!==null)?[]:legalSummonChoices(e,slot))]:[]})),
      next:prefix.length<slots.length?prefix.length:null,
      note:'Choose next slot, then request the next conditional mask. Combat timing belongs to the engine.'};
  }finally{e.dispose();}
}

export function deploymentProposals(s,operators,{count=8,seed=17371}={}){
  assert.ok(Number.isInteger(count)&&count>=1);const modes=['none','guided','shipped','diverse','random'];
  const found=new Map();
  for(let i=0;i<Math.max(count*5,5)&&found.size<count;i++){
    const mode=modes[Math.min(i,modes.length-1)];
    const d=completeDeployment(s,operators,{mode,seed:seed+i*173,omitChance:i>=5?.15:0});
    found.set(signature(d),d);
    if(!d.summons.length)break;
  }
  return [...found.values()];
}

export function mutateDeployment(s,deployment,random,{operators=false}={}){
  if(operators){
    const next=mutate(s,operatorLayout(deployment),random,{joint:true});
    // Moving/turning owners can invalidate tokens. Repair against the new real mask.
    return completeDeployment(s,next,{mode:'repair',previous:deployment,seed:Math.floor(random()*1e8)});
  }
  const e=prepare(planningView(s),1);try{
    const ops=operatorLayout(deployment);applyLayout(e,ops);const slots=summonSlots(e);
    const selected=Math.floor(random()*Math.max(1,slots.length)),previous=new Map(deployment.summons.map(x=>[identity(x),x]));
    const summons=[];
    for(let i=0;i<slots.length;i++){
      const slot=slots[i],legal=legalSummonChoices(e,slot),old=previous.get(identity(slot));
      let chosen=old;
      if(i===selected||!old||(old.key!==null&&!legal.some(p=>p.key===old.key&&p.dir===old.dir))){
        const options=[{key:null,dir:'RIGHT'},...legal];chosen=options[Math.floor(random()*options.length)];
      }
      if(isStone(slot)&&summons.some(a=>isStone(a)&&a.key!==null))chosen=null;
      const a=action(slot,chosen);placeSummon(e,a);summons.push(a);
    }
    return {...deployment,operators:structuredClone(ops),summons};
  }finally{e.dispose();}
}
