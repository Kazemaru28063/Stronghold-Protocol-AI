// The solo player sees only published bans, traits and its own configured catalogue.
// Keep formation feasibility separate from the cost of assembling it in time.
export const soloRoutes=Object.freeze({
 chiave:['叙拉古','siracusa','band_chiave'],
 jessica:['灵巧阿戈尔','aegir','band_jesica'],
 pith:['突袭阿戈尔','aegir','band_pith'],
 emperor:['卡西米尔','kazimierz','band_emperor'],
 duyaoye:['炎','yan','band_duyaoy']
});
const keys=Object.keys(soloRoutes);
export function chooseSoloRoute({disabledBonds,bannedChess,factions=[]},catalog,{fixed=null,allowed=keys}={}){
 if(fixed&&!keys.includes(fixed))throw Error('Unknown fixed solo route');
 if(!Array.isArray(disabledBonds)||!Array.isArray(bannedChess))throw Error('Missing public opening');
 const off=new Set(disabledBonds),ban=new Set(bannedChess),fly=factions.includes('FLY');
 const pool=Object.values(catalog.chess).filter(v=>v.tier>0&&!v.isGolden&&!v.isHidden&&(v.visible!==false||v.isDiy)&&
  ![v.id,v.baseId,v.chessId].some(x=>x&&ban.has(x)));
 const name=v=>v.canonicalFullName??v.name;
 const names=new Set(pool.map(name));
 const has=n=>names.has(n);
 const all=(...ns)=>ns.every(has),any=(...ns)=>ns.some(has);
 function cards(id,max=6,except=[]){
  return new Set(off.has(id)?[]:pool.filter(v=>v.tier<=max&&v.bonds?.includes(id)&&!except.includes(name(v))).map(name));
 }
 const plans=keys.filter(k=>(!fixed||k===fixed)&&allowed.includes(k)).map(branch=>{
  const [label,route,bandId]=soloRoutes[branch],block=[],late=[],risk=[];
  const need=(cond,why)=>{if(!cond)block.push(why)};
  const early=(cond,why)=>{if(!cond)late.push(why)};
  const warn=(cond,why)=>{if(!cond)risk.push(why)};
  const bond=(id,n,title)=>need(cards(id).size>=n,title+'不足'+n+'个不同名');
  const requireCards=(...ns)=>ns.forEach(n=>need(has(n),'缺'+n));
  need(!catalog.bands||!!catalog.bands[bandId],'策略不可选');
  if(branch==='emperor'){
   bond('kazimierzShip',6,'卡西米尔');bond('indomShip',2,'不屈');bond('raidShip',2,'突袭');
   requireCards('砾','瑕光','玛恩纳');
   early(has('雷蛇'),'缺雷蛇，二本不屈无法启动');
   early(cards('raidShip',3,['瑕光']).size>0,'三本及以下缺第二个突袭');
   early(cards('kazimierzShip',3).size>=3,'三本凑不齐三卡');
   early(!fly,'飞行特训影响前期生存和砾的生产');
   warn(any('远牙','流星'),'缺中期对空');warn(has('焰尾'),'缺焰尾');
  }
  if(branch==='chiave'){
   bond('siracusaShip',6,'叙拉古');requireCards('拉普兰德','忍冬','铃兰');
   early(cards('siracusaShip',3).size>=3,'三本凑不齐三叙');
   early(cards('siracusaShip',5).size>=6,'六叙依赖六本');
   warn(cards('investShip').size>=3&&all('锡人','琳琅诗怀雅'),'投资启动困难');
   warn(any('阿罗玛','琳琅诗怀雅'),'缺控制或承伤');
   warn(has('德克萨斯')||has('普罗旺斯'),'低本经济弱');
  }
  if(branch==='duyaoye'){
   bond('yanShip',3,'炎');bond('arcaneShip',2,'奥术');bond('skillfulShip',2,'灵巧');
   requireCards('夕','溯光星源');
   need(any('赤刃明霄陈','烛煌'),'缺主输出');
   early(cards('yanShip',3).size>=3,'三本凑不齐三炎');
   early(has('小满')&&has('琳琅诗怀雅'),'低本生产或经济核心缺失');
   warn(has('塞雷娅'),'缺塞雷娅');warn(cards('arcaneShip',3).size>0,'早期奥术难补');
  }
  if(route==='aegir'){
   bond('egirShip',5,'阿戈尔');requireCards('歌蕾蒂娅','克莱门莎');
   early(cards('egirShip',3).size>=2,'早期吞噬链起步困难');
   early(!fly||has('深巡')||branch==='jessica'&&has('空弦'),'飞行特训且缺早期对空');
   warn(any('白面鸮','浊心斯卡蒂'),'缺续航');warn(has('深巡'),'缺深巡');
   if(branch==='jessica'){
    bond('skillfulShip',2,'灵巧');
    need(['空弦','断崖','白面鸮'].filter(has).length>=2&&any('断崖','空弦'),'缺灵巧生产组合');
    early(all('断崖','空弦'),'三本缺空断组合');warn(has('白面鸮'),'缺白面鸮');
   }else{
    bond('raidShip',2,'突袭');need(any('瑕光','史尔特尔'),'缺突袭生产');
    early(cards('raidShip',3,['瑕光']).size>0,'三本及以下缺突袭搭档');
    warn(has('瑕光'),'突袭生产依赖高本');warn(has('浊心斯卡蒂'),'缺红蒂');
   }
  }
  if(fly)warn(cards('egirShip',1).size>0||has('格雷伊')||has('深靛'),'低本对空少');
  return {branch,route,bandId,label,block,late,risk};
 });
 const viable=plans.filter(p=>!p.block.length);
 const ready=viable.filter(p=>!p.late.length).sort((a,b)=>a.risk.length-b.risk.length||keys.indexOf(a.branch)-keys.indexOf(b.branch));
 const pick=ready[0]??null;
 return {pick,plans,reason:!viable.length?'blocked':!pick?'late':'play',refresh:!pick};
}
