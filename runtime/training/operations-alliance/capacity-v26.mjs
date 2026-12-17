// Inventory logistics only. Position/summon moves remain with the human-client
// deployment controller. Every returned action is an ordinary audited C2S action.
import {assets} from './identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
import {normalGroups,itemFinance,chessFinance,baseQuoteUpper} from '../operations-cover/economy-rules.mjs';
import {cardPurpose} from './fixed-preferences-v25.mjs';
export const reservedHammer=(item,c)=>/灼燃维式重锤/.test(c.items[item.id]?.name||'');
export function disposableCarrier(o,c,p,best,options={}){
 if(p.kind!=='chess'||best.selectedUids.includes(p.uid)||p.id==='chess_char_1_15_a')return false;
 if((normalGroups(o,c).get(c.chess[p.id]?.baseId)?.length||0)>=2)return false;
 const purpose=cardPurpose(o,c,c.chess[p.id],options);
 const f=chessFinance(p.id,c),cashLike=f&&(purpose.economic||baseQuoteUpper({id:p.id,price:0},c)<=f.sale);
 return !purpose.preferred||!!cashLike&&!purpose.home&&!purpose.key;
}
const staticValue=(item,c)=>{const r=c.items[item.id],p=r?.params||{};return reservedHammer(item,c)?100:r?.canGiveBond||r?.giveBondId?30:
 Math.max(0,(p.atk||0)*5+(p.def||0)*3+(p.max_hp||0)*2+(p.attack_speed||0)/20+(p.sp_recovery_per_sec||0)*4);};
export function capacityDecision(o,c,{best,sales,options={},reservedUids=[]}){
 const all=assets(o),ps=all.filter(p=>p.kind==='chess'),loose=all.filter(p=>p.kind==='item'),selected=new Set(best.selectedUids);
 // This is not a general cleanup action: callers must have a blocked purchase
 // or actual overflow. Do not convert idle reserves to expiring cash.
 if(o.own.hand.some(x=>!x)&&!o.own.temp.some(Boolean))return null;
 const emit=(action,reason)=>checkAction(o,action,c).plausible?{action,reason}:null;
 for(const it of loose){const item=c.items[it.id];if(item?.itemType!=='EQUIP'||itemFinance(it.id,c))continue;
  const hammer=reservedHammer(it,c),target=ps.find(p=>hammer&&c.chess[p.id]?.canonicalFullName==='烛煌'&&p.items.length<2);
  if(target)return emit({t:'g.equip',itemUid:it.uid,targetUid:target.uid},'容量处理：灼燃维式重锤交给已持有的烛煌');
  const carrier=ps.find(p=>disposableCarrier(o,c,p,best,options)&&!reservedUids.includes(p.uid)&&p.items.length<2);
  if(hammer){if(carrier)return emit({t:'g.equip',itemUid:it.uid,targetUid:carrier.uid},'容量处理：重锤暂存可出售储备牌；取得烛煌后出售载体回收，禁止替换销毁');continue;}
  // Unknown special/negative equipment is not blindly put on a combat unit.
  const p=item.params||{},plain=!item.canGiveBond&&!item.giveBondId&&!item.requiresBondId&&!(p.damage>0||p.max_hp<0)&&!String(item.kind||'').startsWith('consume');
  const useful=plain&&staticValue(it,c)>0?ps.filter(p=>selected.has(p.uid)&&p.items.length<2).sort((a,b)=>(best.roles.find(r=>r.uid===b.uid)?.ground||0)-(best.roles.find(r=>r.uid===a.uid)?.ground||0))[0]:null;
  const recipient=useful||carrier;
  if(recipient)return emit({t:'g.equip',itemUid:it.uid,targetUid:recipient.uid},useful?'容量处理：将正收益装备交给出场角色':'容量处理：装备暂存可出售储备牌，不销毁也不锁死在核心身上');
 }
 // Buying the key comes BEFORE releasing a carrier's multiple returned items.
 const eligible=sales.filter(x=>!reservedUids.includes(x.p.uid)&&['hand','temp'].includes(x.p.zone));
 const clean=eligible.find(x=>!x.p.items.length);
 if(clean)return emit({t:'g.sell',uid:clean.p.uid},'容量确实不足：先释放无装备储备牌的格子；买入核心后再回收临时载体的装备');
 // Replacing a cheap worn item can preserve a more useful loose item. Never
 // replace a reserved hammer / conversion item or consume a harmful effect.
 for(const it of loose){const item=c.items[it.id],p=item?.params||{};if(item?.itemType!=='EQUIP'||itemFinance(it.id,c)||reservedHammer(it,c)||item.canGiveBond||item.giveBondId||item.requiresBondId||p.damage>0||p.max_hp<0||String(item.kind||'').startsWith('consume'))continue;
  const choice=ps.filter(p=>selected.has(p.uid)&&p.items.length===2).flatMap(p=>p.items.filter(old=>staticValue(old,c)<staticValue(it,c)&&staticValue(old,c)<30).map(old=>({p,old}))).sort((a,b)=>staticValue(a.old,c)-staticValue(b.old,c))[0];
  if(choice)return emit({t:'g.equip',itemUid:it.uid,targetUid:choice.p.uid,replaceUid:choice.old.uid},'容量处理：用较好装备替换已穿的较弱装备，保留重锤与转职');
 }
 const safeSale=eligible.find(x=>!x.p.items.some(it=>reservedHammer(it,c)));
 if(safeSale)return emit({t:'g.sell',uid:safeSale.p.uid},'容量确实不足：出售损失最小的储备牌，由原生返还装备');
 const discard=loose.filter(it=>staticValue(it,c)<30&&!itemFinance(it.id,c)).sort((a,b)=>staticValue(a,c)-staticValue(b,c))[0];
 if(discard)return emit({t:'g.destroy',uid:discard.uid},'容量无其它可行解：丢弃最低保留价值的散装物品；保留重锤、转职和资金');
 return null;
}
