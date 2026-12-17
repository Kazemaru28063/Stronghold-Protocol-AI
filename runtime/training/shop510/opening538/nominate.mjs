import fs from 'node:fs';
let predictor;
function benefit(names,name,w){
 const value=k=>w[k]??0;
 let diff=value('count/'+(names.length+1))-value('count/'+names.length)+value('card/'+name);
 for(const other of names)diff+=value('pair/'+[other,name].sort().join('/'));
 return -diff;
}
// Trial only: decide whether to name one additional visible fighter. The operator executes the contract.
export function openingFighterBenefit(names,name){
 predictor??=JSON.parse(fs.readFileSync(new URL('./weights.json',import.meta.url)));
 return (predictor.support[name]??0)>=8?benefit(names,name,predictor.weights):0;
}
export function nominate(o,c,ctx,options,memory){
 const round=o.public.round,{demand:d,inventoryPriority:p}=ctx;
 if(round>3||(options.refreshLedger?.count??memory.refreshes??0)>0)return;
 const shop=o.own.shop;
 const units=p.units.filter(u=>c.chess[u.id]);
 const names=units.map(p.name);
 const cap=round===1?2:round===2?3:4;
 if(names.length>=cap||memory.transitionBuys>=(round===1?2:1)||d.cards.length)return;
 // Reserve visible named equipment and any immediately affordable upgrade.
 const gear=shop.slots.reduce((n,s,i)=>n+(s&&!s.sold&&s.kind==='item'&&d.items.some(x=>x.id===s.id&&(x.slot==null||x.slot===i))?s.price:0),0);
 const funds=o.own.funds-gear;
 const upgrade=d.search.tier>shop.level&&funds>=shop.upgradePrice?shop.upgradePrice:0;
 if(funds-upgrade<1)return;
 predictor??=JSON.parse(fs.readFileSync(new URL('./weights.json',import.meta.url)));
 const candidates=shop.slots.flatMap((s,i)=>{
  if(!s||s.sold||s.kind!=='chess'||s.price>funds-upgrade||s.price>(round===1?2:3))return [];
  const card=c.chess[s.id],name=card.canonicalFullName;
  if(names.includes(name)||(predictor.support[name]??0)<8)return [];
  const gain=benefit(names,name,predictor.weights);
  return gain>0.15*s.price?[{i,card,net:gain-.15*s.price}]:[];
 }).sort((a,b)=>b.net-a.net||a.i-b.i);
 const pick=candidates[0];
 if(pick)d.cards.push({id:pick.card.baseId,purpose:'transition',acquire:'use',priority:35,urgency:'normal'});
}
