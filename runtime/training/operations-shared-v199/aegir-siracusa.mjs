import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';
import {itemFinance} from '../operations-cover/economy-rules.mjs';

// Route intent only. The executor still quotes money, buys, sells and freezes.
export function refineAegirSiracusa(o,c,d,best,p,opt,memory,project){
 if(opt.route==='aegir'&&opt.branch==='jessica')return;
 const route=opt.route,k=opt.tempoK,low=k<.5,level=o.own.shop.level,round=o.public.round;
 const all=assets(o).filter(x=>x.kind==='chess'),selected=new Set(best.selectedUids);
 const name=x=>c.chess[x.id]?.canonicalFullName,held=n=>all.filter(x=>name(x)===n),has=n=>held(n).length>0;
 const names=b=>new Set(all.filter(x=>pieceBonds(x,c).includes(b)).map(name));
 const copies=n=>held(n).reduce((s,x)=>s+(c.chess[x.id].isGolden?3:1),0);
 const offers=[...o.own.shop.slots,...(o.own.shop.rewardOffer?.slots||[])].filter(x=>x&&!x.sold&&x.kind==='chess');
 const assist=route==='aegir'?['白面鸮','调香师','刺玫','波登可']:['波登可','刺玫','调香师'];
 const uniqueAssist=names('deputShip'),investors=names('investShip');
 const old=d.cards;d.cards=[];
 const put=(r,priority,purpose='key',urgency='normal')=>{
  if(d.cards.some(x=>x.id===r.baseId))return;
  d.cards.push({id:r.baseId,priority,purpose,acquire:has(r.canonicalFullName)?'repeat':'use',urgency,allowDeferredMerge:true});
 };
 for(const s of offers){const r=c.chess[s.id],n=r.canonicalFullName,home=r.bonds.includes(p.homeId),count=copies(n),gold=held(n).some(x=>c.chess[x.id].isGolden);
  if(route==='aegir'){
   if(n==='幽灵鲨'&&count<6)put(r,has(n)?108:150);
   else if(n==='斯卡蒂'&&count<3)put(r,has(n)?96:145);
   else if(n==='克莱门莎'&&!gold){
    const needed=c.config.economy.mergeCountOverrides?.[r.baseId]||c.config.economy.mergeCount||3;
    // Only quote an actual offer. Protect the first terminal and the copy which completes gold.
    put(r,!count||count+1>=needed?160:136);
   }
   else if(n==='歌蕾蒂娅'&&count<3)put(r,has(n)?98:132);
   else if(n==='浊心斯卡蒂'&&count<3)put(r,has(n)?105:150);
   else if(n==='缪尔赛思'&&!has(n))put(r,130);
   else if(p.transfer?.canAcquire&&p.transfer.preferredNames.includes(n)&&!p.transfer.receiverUids.length&&!has(n))put(r,102,'field-upgrade');
   else if(n==='深巡'&&!gold)put(r,has(n)?90:120,'home-member');
   else if(home&&(!has(n)||count<3&&held(n).some(x=>selected.has(x.uid))))put(r,!has(n)?100:75,'home-member');
   else if(['瑕光','伊内丝'].includes(n)&&!has(n)&&names('raidShip').size<2)put(r,122,'side-layer');
   else if(assist.includes(n)&&!has(n)&&(low&&uniqueAssist.size<2||n==='白面鸮'&&has('歌蕾蒂娅')))put(r,114-assist.indexOf(n)*7,'side-layer');
  }else{
   if(k===1&&!opt.legacyK1Roster&&n==='忍冬'&&gold)continue;
   if(k===1&&!opt.legacyK1Roster&&['锡人','琳琅诗怀雅'].includes(n)&&!has(n)){put(r,160,'side-member','now');continue;}
   if(k===1&&!opt.legacyK1Roster&&n==='铃兰'&&!has(n)){put(r,175,'key','now');continue;}
   if(home){
    const cap=level<=2?(n==='拉普兰德'?(low?3:8):(low?3:6)):['忍冬','阿罗玛','拉普兰德'].includes(n)?6:3;
    if(count<cap)put(r,!has(n)?(level<=3?150:125):n==='拉普兰德'&&level===2?145:95,'home-member');
   }else if(low&&assist.includes(n)&&!has(n)&&uniqueAssist.size<2)put(r,120-assist.indexOf(n)*8,'side-layer');
   else if(!low&&n==='铃兰'&&!has(n))put(r,150,'key');
   else if(!low&&r.bonds.includes('investShip')&&!investors.has(n)&&investors.size<3&&level>=3)put(r,level>=5?155:125,'side-member');
   else if(!low&&['引星棘刺','妮芙','莱恩哈特'].includes(n)&&!has(n)&&names('swiftShip').size<2&&has('忍冬'))put(r,n==='引星棘刺'?110:90,'side-layer');
   else if(!low&&n==='缪尔赛思'&&!has(n))put(r,110);
  }
 }
 if(route==='aegir'&&level>=4)for(const request of d.cards){
  const r=c.chess[request.id];
  if(!r?.bonds.includes(p.homeId)||r.canonicalFullName==='克莱门莎')continue;
  const outcome=project(r),newUid=-921000-r.tier;
  if(outcome.after.selectedUids.includes(newUid)&&outcome.current>0)request.priority=Math.max(126,request.priority);
 }
 // These purchases reserve only currently spendable money. Projected doll
 // income is payback evidence, never added to this turn's liquidity.
 if(route==='siracusa'&&!low&&level===2&&all.some(x=>x.items.length<2)){
  const visibleCards=o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='chess'&&d.cards.some(r=>r.id===c.chess[s.id]?.baseId));
  const reserved=visibleCards.reduce((n,s)=>n+s.price,0),deadline=Math.min(8,(o.public.bossRound||14)-1);
  for(const s of o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='item')){
   const f=itemFinance(s.id,c),repaid=f?.kind==='next-income'?f.count>=s.price&&round<(o.public.bossRound||14):f?.kind==='permanent-income'?(deadline-round)*f.count>=s.price+1:false;
   if(repaid&&o.own.funds>=reserved+s.price&&!d.items.some(r=>r.id===s.id))d.items.push({id:s.id,purpose:'chiave-startup-income',priority:82,retain:false,reason:'本轮真实余额覆盖已展示本家与玩偶；发力前回本，收入不预支'});
  }
 }
 if(route==='aegir'&&p.transfer?.wantGarment){
  for(const s of o.own.shop.slots.filter(s=>s&&!s.sold&&s.kind==='item'&&c.items[s.id]?.giveBondId===p.homeId))if(!d.items.some(r=>r.id===s.id))d.items.push({id:s.id,purpose:'home-transfer-garment',priority:70,retain:true,reason:'已有真实转职球，保留一件阿戈尔衣服给高频输出外援'});
 }
 // No routine foreign counter shopping, and no three-of-the-same support tax.
 // The ordinary investment head cannot reintroduce disallowed support pairs.
 d.search.investmentBlockedIds=Object.values(c.chess).filter(r=>!r.isGolden&&(
   route==='siracusa'&&(assist.includes(r.canonicalFullName)||r.bonds.includes('investShip'))||
   route==='aegir'&&assist.includes(r.canonicalFullName)&&r.canonicalFullName!=='白面鸮'
 )).map(r=>r.baseId);
 d.search.bridgeIds=d.search.bridgeIds.filter(id=>!d.search.investmentBlockedIds.includes(id));
 if(d.repair&&!d.cards.some(x=>old.some(y=>y.id===x.id&&y.purpose==='transition'))){delete d.repair;d.economy.reserveCash=0;d.search.purchaseReserve=0;}
 d.search.growthIds=d.cards.filter(x=>['side-layer','key','home-member'].includes(x.purpose)).map(x=>x.id);
 d.search.counterTargetIds=[];
 d.search.fallbackTargetIds=d.search.fallbackTargetIds.filter(id=>{const r=c.chess[id];return r.bonds.includes(p.homeId)||p.buyKeys.includes(r.canonicalFullName);});
 if(level===1&&round>=2){d.search.allowUpgrade=true;d.search.accessFirst=true;d.search.priorityAccess={reason:'进入二本的本家核心卡池，不为一本文字户口停留'};}
 if(route==='aegir'){
  d.search.maxLevel=Math.max(level,has('斯卡蒂')||p.readiness.skadiGateReleased?5:has('幽灵鲨')?3:2);
  if(level===2&&has('幽灵鲨')){d.search.allowUpgrade=true;d.search.priorityAccess={reason:'幽灵鲨启动后到三本找斯卡蒂，歌蕾蒂娅不是升本门槛'};}
  if(level===3&&(has('斯卡蒂')||p.readiness.skadiGateReleased))d.search.allowUpgrade=false; // visible bridge remains allowed
  if(level===4){d.search.allowUpgrade=false;d.search.rewardTargetIds=p.targets.filter(r=>r.tier===6).map(r=>r.baseId);}
 }else{
  d.economy.allowHolding=level<=2; // stock removal dilutes Chiave's home draw
  d.economy.allowDeferredReturn=true;
  if(level===2&&p.stage==='three-home'&&(k!==1||opt.legacyK1Roster)){
   d.search.phase='build-bridge';d.search.tier=4;d.search.allowUpgrade=false;d.search.maxLevel=3;
   d.search.rewardTargetIds=Object.values(c.chess).filter(r=>!r.isGolden&&r.tier===4&&r.bonds.includes(p.homeId)).map(r=>r.baseId);
  }
  if(level===3&&p.stage==='six-home'){d.search.allowUpgrade=false;d.search.maxLevel=4;}
  // R1 no home offer: Chiave can search now. The mandate ends after a home
  // acquisition; R2 access gets priority, not a permanent one-tier loop.
  if(round===1&&level===1&&!all.some(x=>pieceBonds(x,c).includes(p.homeId))){d.search.currentAccess=true;d.search.refreshPriority='chiave-family-access';}
 }
 const protect=new Set(d.economy.protectedStructureUids||[]),release=new Set(d.economy.disposableUids||[]);
 const groups=new Map();for(const x of all){const id=c.chess[x.id].baseId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x);}
 for(const group of groups.values()){
  const r=c.chess[group[0].id],n=r.canonicalFullName;
  if(route==='siracusa'&&level<=2&&r.bonds.includes(p.homeId)) {group.forEach(x=>protect.add(x.uid));continue;}
  // Keep one real identity and every fielded useful producer; surplus gold
  // is money. This does not mark all duplicates as worthless or sell them now.
  const keep=route==='aegir'&&n==='深巡'?group.find(x=>c.chess[x.id].isGolden)||group.find(x=>selected.has(x.uid))||group[0]:group.find(x=>selected.has(x.uid))||[...group].sort((a,b)=>Number(c.chess[b.id].isGolden)-Number(c.chess[a.id].isGolden))[0];
  if(r.bonds.includes(p.homeId)||p.buyKeys.includes(n))protect.add(keep.uid);
  for(const x of group)if(x.uid!==keep.uid&&!selected.has(x.uid)&&!x.items?.length&&!memory.bridge?.heldUids?.includes(x.uid))release.add(x.uid);
 }
 for(const uid of p.transfer?.receiverUids||[])protect.add(uid);
 d.economy.protectedStructureUids=[...protect];d.economy.disposableUids=[...release].filter(uid=>!protect.has(uid));
 d.explanation.routeAlignment={version:'v129as',low,side:p.side,ordinaryCounterShopping:false,removedForeignRequests:old.filter(x=>!d.cards.some(y=>x.id===y.id)).map(x=>c.chess[x.id]?.canonicalFullName),readiness:p.readiness};
}
