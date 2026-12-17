import {routeSpec as previous} from './routes-v82i.mjs';
export {ROUTES,BRANCHES,BRANCH_ROUTE,routeName,tempoWeights,resolveBranches,raidCover} from './routes-v82i.mjs';
const key=(name,value,kind='stack')=>({name,value,kind});
// Local teaching hypotheses. No mutation of the accepted Kazimierz catalogue.
export function routeSpec(o,options={}){
 const s=previous(o,options),k=options.tempoK??0;
 if(options.route==='sargon')return {...s,side:k<=.3?['preciShip','deputShip']:['preciShip','swiftShip'],keys:[
  key('莎草',k<=.3?9:7,'starter'),key('至简',k<=.3?8:10,'starter'),key('缇缇',14,'control'),
  key('莱恩哈特',8),key('魔王',5,'recovery'),key('华法琳',5,'recovery'),key('引星棘刺',6),key('妮芙',5),key('塞雷娅',4),
  key('佩佩',10,'terminal'),key('异客',9,'terminal'),key('真言',8,'terminal'),
  key('白面鸮',6,'recovery'),key('卡涅利安',6),key('流明',6,'recovery'),key('纯烬艾雅法拉',6,'recovery')]};
 if(options.route==='yan')return {...s,side:['arcaneShip','skillfulShip','visiShip'],keys:[
  key('小满',7),key('琳琅诗怀雅',10,'economy'),key('夕',12),key('望',12,'terminal'),key('赤刃明霄陈',12,'terminal'),
  key('录武官',9,'recovery'),key('烛煌',8,'terminal'),key('溯光星源',12),key('缪尔赛思',10,'harmony'),key('余',8),
  key('诗怀雅',3,'economy'),key('塞雷娅',5),key('伊内丝',3),key('寒檀',3)]};
 if(options.route==='siracusa')return {...s,keys:[key('拉普兰德',10),key('普罗旺斯',3,'economy'),key('德克萨斯',3,'economy'),
  key('伺夜',6),key('忍冬',10),key('阿罗玛',9),key('缄默德克萨斯',5),key('铃兰',12),key('琳琅诗怀雅',6,'economy'),
  key('引星棘刺',7),key('妮芙',6),key('安洁莉娜',7),key('塞雷娅',5),key('荒芜拉普兰德',9),key('缪尔赛思',8,'harmony')]};
 return s;
}
