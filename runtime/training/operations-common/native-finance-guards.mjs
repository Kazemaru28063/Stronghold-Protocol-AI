// Public native effects can change a purchase before its UID is returned.
// Do not spend a known next-operator promotion on a banking/production detour.
// Actual route purchases and useful pair acquisitions remain strategy-owned.
export function nextPurchasePromotes(o){
 return (o.own.effects||[]).some(e=>(e.counter??1)>0&&(
  /builtin_next_buy_elite|^choice:allybuff_select_6(?:#|$)/.test(e.id||'')||
  /接下来购买.*干员.*精锐/.test(e.desc||'')));
}
