import {routeSpec as previous} from './routes-v109.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,routeName,tempoWeights,resolveBranches,raidCover} from './routes-v109.mjs';
const key=(name,value,kind='stack')=>({name,value,kind});
export function routeSpec(o,options={}){
 const s=previous(o,options),low=(options.tempoK??0)<.5;
 if(options.route==='aegir'&&options.branch==='jessica')return {...s,bands:['band_jesica'],side:['skillfulShip'],keys:[
  key('空弦',12),key('断崖',12),key('白面鸮',10),key('歌蕾蒂娅',13,'economy'),key('克莱门莎',15,'terminal'),
  key('深巡',7,'starter'),key('幽灵鲨',6,'starter'),key('归溟幽灵鲨',7),key('斯卡蒂',5,'supply'),key('溯光星源',8)]};
 if(options.route==='aegir')return {...s,side:low?['raidShip','deputShip']:['raidShip'],keys:[
  key('幽灵鲨',10),key('斯卡蒂',10,'starter'),key('深巡',8,'terminal'),key('克莱门莎',14,'terminal'),
  key('歌蕾蒂娅',8,'economy'),key('浊心斯卡蒂',12,'terminal'),key('缪尔赛思',9,'harmony'),
  key('瑕光',7),key('伊内丝',7),key('白面鸮',8,'recovery'),
  ...(low?[key('调香师',5,'recovery'),key('刺玫',4,'recovery'),key('波登可',3,'recovery')]:[])]};
 if(options.route==='siracusa')return {...s,side:low?['deputShip']:['investShip','swiftShip'],keys:[
  key('拉普兰德',10),key('普罗旺斯',6,'economy'),key('德克萨斯',6,'economy'),key('伺夜',8),key('忍冬',11),
  key('阿罗玛',8),key('缄默德克萨斯',7),key('铃兰',12),key('安洁莉娜',6),key('荒芜拉普兰德',10),
  ...(low?[key('波登可',6,'recovery'),key('刺玫',5,'recovery'),key('调香师',4,'recovery')]:[
   key('琳琅诗怀雅',8,'economy'),key('锡人',6,'economy'),key('山',7,'economy'),key('凛御银灰',7,'economy'),
   key('引星棘刺',6),key('妮芙',5),key('缪尔赛思',8,'harmony')])]};
 return s;
}
