import fs from 'node:fs';
import {counterCoverage} from '../operations-cover/counter-plan.mjs';

const choices=JSON.parse(fs.readFileSync(new URL('../../Stronghold-Protocol-v0.2.4/Stronghold-Protocol/data/choices.json',import.meta.url),'utf8'));
const bountyById=new Map(choices.cards.bounty.filter(c=>c.draft).map(c=>[c.effectId,c]));
const early=['寻仇者','圣堂剑士','隐形术师','深池暗影术师','无胄盟清扫小队','控潮术师','“独轮车玩具”','烹泉','水遁忍者','逐腐兽','骇笑看客','吉兆飞鳞','咸鳞汁推荐者'];
const bosses=['“自在”','陷落雪祀','“庞贝”','鼠王','萨卡兹百夫长','“复仇者”','泥岩','澪','腐败骑士','大鲍勃','碎骨','W','弑君者','源石虫','“巨大的丑东西”','杰斯顿·威廉姆斯','纠缠藤蔓','喷气人','“邪魔的利刃”','“墓碑”'];
const hunters=['萨卡兹骸骨拷打者','高准度伦蒂尼姆城防自行炮','狂暴宿主组长','尖端萨卡兹枯朽战车','家族暗影灭迹人'];

// Card IDs and their fixed public rewards survive projection to the strategy view.
export function bountyDecision(o,c,route){
 const sp=o.public.sp,round=o.public.round;
 if(o.public.phase!=='SP_DRAFT'||sp?.family!=='bounty'||sp.turn!==o.own.playerId)return null;
 if(![3,9,11].includes(round)||(round===11&&route!=='kazimierz'))return null;
 const available=sp.cards.filter(v=>!v.soldOut&&sp.taken?.[v.idx]==null);
 const options=available.map(v=>{
  const card=bountyById.get(v.id);if(!card)return null;
  const enemy=c.enemies[card.enemyKey];if(!enemy)return null;
  return {idx:v.idx,name:enemy.name,coin:card.coin,fly:!!enemy.isFlyEnemy};
 });
 if(!options.length||options.includes(null))return null;
 const owned=[...o.own.board,...o.own.hand,...(o.own.temp??[])].filter(p=>p?.kind==='chess'&&p.ownerUid==null);
 const lowHealth=o.own.lp<=(c.config?.lpCapPerRound??10);
 const gravel=owned.some(p=>c.chess[p.id]?.canonicalFullName==='砾'||c.chess[p.id]?.name==='砾');
 const ordered=(key,pool=options)=>pool.slice().sort((a,b)=>key(a)-key(b)||a.idx-b.idx)[0];
 let pick,reason;
 if(round===3){
  const air=counterCoverage(owned,c).air>0;
  const pool=options.filter(v=>v.name!=='暴鸰'||air);
  const difficulty=v=>v.name==='暴鸰'?1.5:early.indexOf(v.name);
  // Even a cheap, easy target is useful while the opening roster is thin.
  const healthyOpening=!lowHealth&&owned.length>=3&&(o.own.stats?.leaks??0)===0;
  const compareTwoCoin=process.env.SHOP510_BOUNTY_OPPORTUNITY==='1'&&!lowHealth&&owned.length>=2;
  const key=v=>{
   if(v.coin===1)return 10;
   if(v.coin===2){const d=difficulty(v);return d>=0&&(healthyOpening&&d<2||compareTwoCoin&&d<8)?d:20+(d>=0?d:early.length);}
   return 100+v.coin;
  };
  pick=ordered(key,pool.length?pool:options);reason='T3当前阵容通关难度';
 }else if(lowHealth||route!=='kazimierz'||!gravel){
  pick=ordered(v=>v.coin);reason=lowHealth?'当前血量不足一轮扣血余量':'保守赏金';
 }else if(round===9){
  pick=ordered(v=>{const i=bosses.indexOf(v.name);return i>=0?i:bosses.length;});reason='普通卡西米尔T9叠层排序';
 }else{
  pick=ordered(v=>{const i=hunters.indexOf(v.name);return i>=0?i:hunters.length+(v.name==='沏虹'?2:Number(v.fly));});
  reason='普通卡西米尔T11叠层排序';
 }
 return {idx:pick.idx,reason,round,route,lowHealth,offers:options,name:pick.name};
}

export function withBountyPolicy(actor,route,source){
 if(source?.replayRecordedDraft)return actor;
 return {...actor,async runPrep(args){
  const before=await args.port.observe(),d=bountyDecision(before,args.catalog,route);
  if(!d)return actor.runPrep(args);
  const started=performance.now();
  const action={t:'g.choice',idx:d.idx};
  const res=await args.port.act(action,{observationId:before.observationId,deadlineAt:started+(args.timeLimitMs??60000)});
  if(!res.nativeResult.ok)throw Error('Native bounty decision rejected: '+JSON.stringify(res.nativeResult));
  // The native pick is settled first. Shadow inference only observes the saved pre-pick frame.
  let studentSlot=null,shadowError=null;
  if(source?.onBountyDecision&&source.predictDraftSlot){
   try{studentSlot=await source.predictDraftSlot(before);}
   catch(error){shadowError=String(error);}
  }
  const row={round:d.round,phase:before.public.phase,action,native:res.nativeResult,reason:d.reason,origin:'external-bounty-policy',bounty:d,studentSlot,shadowError,beforeObservation:before,afterObservation:res.after};
  args.onTrace?.(row);
  source?.onBountyDecision?.(before,d,studentSlot,shadowError);
  return {actions:1,elapsedMs:performance.now()-started,trace:[row],stopReason:'external-bounty-policy'};
 }};
}
