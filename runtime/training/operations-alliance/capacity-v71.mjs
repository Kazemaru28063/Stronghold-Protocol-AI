// Inventory logistics only. Position/summon moves remain with the human-client
// deployment controller. Every returned action is an ordinary audited C2S action.
import {assets} from './identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {normalGroups,itemFinance,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {cardPurpose} from './fixed-preferences-v25.mjs';
import {pieceBonds} from './membership.mjs';
import {routeName,routeSpec} from './routes.mjs';
export const reservedHammer=(item,c)=>/灼燃维式重锤/.test(c.items[item.id]?.name||'');
export function disposableCarrier(o,c,p,best,options={}){
 if(p.kind!=='chess'||best.selectedUids.includes(p.uid)||p.id==='chess_char_1_15_a')return false;
 if((normalGroups(o,c).get(c.chess[p.id]?.baseId)?.length||0)>=2)return false;
 const purpose=cardPurpose(o,c,c.chess[p.id],options);
 const f=chessFinance(p.id,c),cashLike=f&&(purpose.economic||baseQuoteUpper({id:p.id,price:0},c)<=f.sale);
 return !purpose.preferred||!!cashLike&&!purpose.home&&!purpose.key;
}
const worn=(p,c)=>(p.items||[]).map(i=>c.items[i.id]).filter(Boolean);
const isCompass=r=>/^chess_item_6_07_e_[ab]$/.test(r?.id||'');
const harmful=r=>(r?.params?.damage||0)>0||(r?.params?.max_hp||0)<0;
// These are recipient eligibility checks, not a ranking of operators. Native
// Skill.gainSp rejects passive / zero-cost skills, and only time recovery ticks
// consume spRecoveryFlat. Attack/hurt recovery still accepts initial SP.
export function equipmentSkillProfile(p,c){
 const s=c.chess[p.id]?.skill||{},cost=Math.max(0,Number(s.spCost)||0),active=cost>0&&String(s.skillType||s.kind).toUpperCase()!=='PASSIVE';
 return{active,cost,time:active&&['INCREASE_WITH_TIME','TIME'].includes(String(s.spType).toUpperCase()),initial:Math.max(0,Number(s.initSp)||0),charges:Math.max(1,Number(s.maxChargeTime)||1),endsNormally:Number(s.duration)>=0};
}
export function ordinaryEquipmentValue(o,c,p,it,{best}={}){
 const r=c.items[it.id],b=r?.params||{},s=equipmentSkillProfile(p,c);
 if(!r||r.itemType!=='EQUIP'||r.canGiveBond||reservedHammer(it,c)||harmful(r)||String(r.kind||'').startsWith('consume'))return 0;
 const role=best?.roles?.find(x=>x.uid===p.uid)||{},skillImpact=1+Math.min(3,Math.max(0,(role.ground||0)+(role.air||0)+(role.direct||0)+(role.control||0)+(role.regen||0)));
 if((b.sp_each_person||0)>0){
  if(!s.active)return 0;
  const mine=pieceBonds(p,c),selected=new Set(best?.selectedUids||[]);
  const peers=assets(o).filter(q=>q.kind==='chess'&&q.uid!==p.uid&&selected.has(q.uid)&&pieceBonds(q,c).some(id=>mine.includes(id))).length;
  const ownedSp=worn(p,c).reduce((n,i)=>n+Math.max(0,i.params?.init_sp||0)+Math.max(0,i.params?.sp_each_person||0)*(1+peers),0);
  const room=Math.max(0,s.cost*s.charges-s.initial-ownedSp);
  return Math.min(room,b.sp_each_person*(1+peers))/s.cost*skillImpact;
 }
 if(isCompass(r)){
  if(!s.active)return 0;
  // battle.js acarm103: initial SP applies to ANY carrier. Only the first
  // skill-end refill and tea/skill-start team pulse require Sargon membership.
  const initialAlready=worn(p,c).reduce((n,i)=>n+(isCompass(i)?Math.max(0,i.params?.init_sp||0):0),0);
  const room=Math.max(0,s.cost*s.charges-s.initial-initialAlready),initial=Math.min(room,Math.max(0,b.init_sp||0))/s.cost;
  const member=pieceBonds(p,c).includes('sargonShip'),firstRefill=member&&s.endsNormally?Math.min(s.cost,Math.max(0,b.sp||0))/s.cost:0;
  const tea=member&&worn(p,c).some(i=>/^chess_item_2_04_e_[ab]$/.test(i.id));
  const recipients=tea?assets(o).filter(q=>q.kind==='chess'&&best?.selectedUids?.includes(q.uid)&&pieceBonds(q,c).includes('sargonShip')&&equipmentSkillProfile(q,c).active):[];
  const pulse=recipients.reduce((n,q)=>n+Math.min(1,Math.max(0,b.addition_sp||0)/equipmentSkillProfile(q,c).cost),0);
  return(initial+firstRefill)*skillImpact+pulse;
 }
 // Other signature items have individually conditional effects. Keep them
 // safe until audited, rather than treating their entire params as free stats.
 if(r.requiresBondId)return 0;
 return Math.max(0,(b.atk||0)*3+(b.attack_speed||0)/30+(b.max_hp||0)*2+(b.def||0)*2+(s.time?(b.sp_recovery_per_sec||0)*2*skillImpact:0));
}
export const equipmentReserveValue=(it,c)=>{const r=c.items[it.id],p=r?.params||{};return reservedHammer(it,c)?100:r?.canGiveBond||r?.giveBondId||r?.requiresBondId?30:
 Math.max(0,(p.atk||0)*5+(p.def||0)*3+(p.max_hp||0)*2+(p.attack_speed||0)/20+(p.sp_recovery_per_sec||0)*4);};
// An owned half-pair reserves the last slot only when its actual counterpart
// exists. No imagined future garment locks the carrier indefinitely.
export function conversionSlotReserved(o,c,p,it,options={}){
 const home=routeSpec(o,options)?.home,ws=worn(p,c),item=c.items[it.id];
 if(!home||ws.length!==1||pieceBonds(p,c).includes(home))return false;
 const loose=assets(o).filter(x=>x.kind==='item').map(x=>c.items[x.id]).filter(x=>x&&!harmful(x)&&(!reservedHammer(x,c)||c.chess[p.id]?.canonicalFullName==='烛煌'));
 if(ws[0].canGiveBond&&loose.some(x=>x.giveBondId===home))return item?.giveBondId!==home;
 if(ws[0].giveBondId===home&&loose.some(x=>x.canGiveBond))return !item?.canGiveBond;
 return false;
}
export function conversionChoices(o,c,{best,options={}}){
 const home=routeSpec(o,options)?.home;if(!home)return[];
 const all=assets(o),loose=all.filter(p=>p.kind==='item'&&c.items[p.id]?.itemType==='EQUIP'),ps=all.filter(p=>p.kind==='chess'&&best.selectedUids.includes(p.uid)),out=[],route=routeName(o,options),k=options.tempoK??0;
 for(const it of loose){const item=c.items[it.id];if(!item.canGiveBond&&item.giveBondId!==home)continue;
  for(const p of ps){const ws=worn(p,c),r=c.chess[p.id],role=best.roles?.find(x=>x.uid===p.uid)||{};
   if(!r||ws.length>=2||pieceBonds(p,c).includes(home)||!((role.ground||0)+(role.air||0)+(role.tank||0)+(role.direct||0)+(role.control||0)+(role.regen||0)>0))continue;
   if(harmful(item)||reservedHammer(it,c)&&r.canonicalFullName!=='烛煌')continue;
   const partner=i=>(item.canGiveBond?i?.giveBondId===home:i?.canGiveBond)&&!harmful(i)&&(!reservedHammer({id:i?.id},c)||r.canonicalFullName==='烛煌'),complete=ws.some(partner);
   // A loose counterpart needs its own free slot. Two half-pairs on different
   // one-slot carriers do not form one conversion and must not be valued as one.
   if(!complete&&(ws.length!==0||!loose.some(x=>x.uid!==it.uid&&partner(c.items[x.id]))))continue;
   const family=String(r.canonicalFullName),hit=(r.subProfessionId==='bard'||r.profession==='MEDIC'||r.subProfessionId==='dollkeeper')?0:(r.stats?.aspd||100)/100/Math.max(.3,r.stats?.bat||1.6);
   let value=3+(role.ground||0)+(role.air||0);
   if(route==='kjerag')value=(family==='空弦'?12:hit*2)*(.4+.6*k);
   if(route==='victoria'){const tiers=new Set(ps.filter(q=>pieceBonds(q,c).includes(home)).map(q=>c.chess[q.id]?.tier));value=(tiers.has(r.tier)?2:7)+(role.ground||0);}
   out.push({p,it,complete,value,home});
  }
 }
 return out.sort((a,b)=>Number(b.complete)-Number(a.complete)||b.value-a.value||a.p.uid-b.p.uid||a.it.uid-b.it.uid);
}
export function capacityDecision(o,c,{best,sales=[],options={},reservedUids=[]}){
 const all=assets(o),ps=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item'),selected=new Set(best.selectedUids);
 // This is not a general cleanup action: callers must have a blocked purchase
 // or actual overflow. Do not convert idle reserves to expiring cash.
 if(o.own.hand.some(x=>!x)&&!o.own.temp.some(Boolean))return null;
 const emit=(action,reason)=>checkAction(o,action,c).plausible?{action,reason}:null;
 // Finish an owned conversion before filling either slot with unrelated gear.
 for(const x of conversionChoices(o,c,{best,options})){
  const result=emit({t:'g.equip',itemUid:x.it.uid,targetUid:x.p.uid},'容量处理：同一有效外援预留两槽，先完成已有转职球与本家装备组合');if(result)return result;
 }
 for(const it of loose){const item=c.items[it.id];if(item?.itemType!=='EQUIP'||itemFinance(it.id,c))continue;
  if(item.name==='源石溶剂'&&routeName(o,options)==='kazimierz'){
   const gravel=ps.find(p=>selected.has(p.uid)&&c.chess[p.id]?.canonicalFullName==='砾'&&p.items.length<2&&!p.items.some(x=>c.items[x.id]?.name==='源石溶剂')&&!conversionSlotReserved(o,c,p,it,options));
   if(gravel)return emit({t:'g.equip',itemUid:it.uid,targetUid:gravel.uid},'容量处理：源石溶剂交给尚未携带溶剂的出场砾，用于反复死亡叠层');
  }
  const hammer=reservedHammer(it,c),target=ps.find(p=>hammer&&c.chess[p.id]?.canonicalFullName==='烛煌'&&p.items.length<2);
  if(target)return emit({t:'g.equip',itemUid:it.uid,targetUid:target.uid},'容量处理：灼燃维式重锤交给已持有的烛煌');
  const carrier=ps.find(p=>disposableCarrier(o,c,p,best,options)&&!reservedUids.includes(p.uid)&&p.items.length<2&&!conversionSlotReserved(o,c,p,it,options));
  if(hammer){if(carrier)return emit({t:'g.equip',itemUid:it.uid,targetUid:carrier.uid},'容量处理：重锤暂存可出售储备牌；取得烛煌后出售载体回收，禁止替换销毁');continue;}
  // Unknown special/negative equipment is not blindly put on a combat unit.
  const useful=ps.filter(p=>selected.has(p.uid)&&p.items.length<2&&!conversionSlotReserved(o,c,p,it,options)).map(p=>({p,value:ordinaryEquipmentValue(o,c,p,it,{best})})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value||a.p.uid-b.p.uid)[0]?.p;
  const recipient=useful||carrier;
  if(recipient)return emit({t:'g.equip',itemUid:it.uid,targetUid:recipient.uid},useful?'容量处理：将正收益装备交给出场角色':'容量处理：装备暂存可出售储备牌，不销毁也不锁死在核心身上');
 }
 // Buying the key comes BEFORE releasing a carrier's multiple returned items.
 const eligible=sales.filter(x=>!reservedUids.includes(x.p.uid)&&['hand','temp'].includes(x.p.zone));
 const clean=eligible.find(x=>!x.p.items.length);
 if(clean)return emit({t:'g.sell',uid:clean.p.uid},'容量确实不足：先释放无装备储备牌的格子；买入核心后再回收临时载体的装备');
 // Replacing a cheap worn item can preserve a more useful loose item. Never
 // replace a reserved hammer / conversion item or consume a harmful effect.
 for(const it of loose){const item=c.items[it.id];if(item?.itemType!=='EQUIP'||itemFinance(it.id,c)||reservedHammer(it,c)||item.canGiveBond||harmful(item)||String(item.kind||'').startsWith('consume'))continue;
  const choice=ps.filter(p=>selected.has(p.uid)&&p.items.length===2).flatMap(p=>p.items.filter(old=>equipmentReserveValue(old,c)<30).map(old=>{const after={...p,items:p.items.filter(x=>x.uid!==old.uid)};return{p,old,gain:ordinaryEquipmentValue(o,c,after,it,{best})-ordinaryEquipmentValue(o,c,after,old,{best})};}).filter(x=>x.gain>0)).sort((a,b)=>b.gain-a.gain||a.p.uid-b.p.uid)[0];
  if(choice)return emit({t:'g.equip',itemUid:it.uid,targetUid:choice.p.uid,replaceUid:choice.old.uid},'容量处理：用较好装备替换已穿的较弱装备，保留重锤与转职');
 }
 const safeSale=eligible.find(x=>!x.p.items.some(it=>reservedHammer(it,c)));
 if(safeSale)return emit({t:'g.sell',uid:safeSale.p.uid},'容量确实不足：出售损失最小的储备牌，由原生返还装备');
 const discard=loose.filter(it=>equipmentReserveValue(it,c)<30&&!itemFinance(it.id,c)).sort((a,b)=>equipmentReserveValue(a,c)-equipmentReserveValue(b,c))[0];
 if(discard)return emit({t:'g.destroy',uid:discard.uid},'容量无其它可行解：丢弃最低保留价值的散装物品；保留重锤、转职和资金');
 return null;
}
