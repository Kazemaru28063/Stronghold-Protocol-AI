import {assets} from '../operations-cover/identity.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';

// Resolve uncertain cash before quoting any irreversible sales. This is
// called only for a concrete deficit or a blocked slot, never on idle cash.
export function openSavings(o,c){
 if(!(Number(process.env.SP_REV560)>=27))return null;
 const all=assets(o);
 for(const it of all){
  if(it.kind!=='item'||!['hand','temp'].includes(it.zone))continue;
  const f=itemFinance(it.id,c);
  if(f?.kind!=='cash'||!(f.max>f.min))continue;
  for(const u of all){
   if(u.kind!=='chess'||u.ownerUid!=null||u.items?.length>=2)continue;
   const action={t:'g.equip',itemUid:it.uid,targetUid:u.uid};
   if(checkAction(o,action,c).plausible)return {action,reason:'先开储蓄罐，到账后重算现金与空位'};
  }
 }
 return null;
}
// Count only coins which can actually leave the hand via a legal action.
// No sales, projected income or still-frozen offers count as cash.
export function redeemableCoins(o,c,zone='hand'){
 const all=assets(o),targets=all.filter(p=>p.kind==='chess'&&p.ownerUid==null&&(p.items?.length??0)<2);
 const rows=[];
 for(const coin of all){
  if(coin.zone!==zone||coin.kind!=='item'||c.items[coin.id]?.name!=='盟约之币')continue;
  const value=itemFinance(coin.id,c)?.min;
  if(!(value>0))continue;
  for(const p of targets){
   const action={t:'g.equip',itemUid:coin.uid,targetUid:p.uid};
   if(checkAction(o,action,c).plausible){rows.push({action,value});break;}
  }
 }
 return rows.sort((a,b)=>a.value-b.value||a.action.itemUid-b.action.itemUid);
}
export function coinForSpace(o,c){
 if(process.env.STRONGHOLD_OPS556!=='1'||o.own.hand.some(p=>!p))return null;
 const savings=openSavings(o,c);if(savings)return savings;
 // A grant can overflow into temp while every hand slot is occupied.
 // Spend that exact coin directly. It does not count as a free hand slot
 // or ordinary cash until the server has accepted the equip action.
 if(Number(process.env.SP_REV560)>=23&&o.own.temp?.some(Boolean)){
  const grant=redeemableCoins(o,c,'temp')[0];
  if(grant)return {action:grant.action,reason:'直接兑现临时区金币，保留备战席对子',capacityCash:grant.value};
 }
 const row=redeemableCoins(o,c)[0];
 return row?{action:row.action,reason:'满席先兑现盟约之币，保留可用成员与对子',capacityCash:row.value}:null;
}

