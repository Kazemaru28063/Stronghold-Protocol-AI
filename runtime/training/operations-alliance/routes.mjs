// User-taught route priors. Values are hypotheses; native outcomes decide strength.
const key=(name,value,kind='stack')=>({name,value,kind});
export const ROUTES={
 mixed:{name:'混合小盟约',home:null,bands:['band_ioleta','band_dusk','band_amedic','band_amiya','band_bldsk','band_mlyss','band_justin'],side:['preciShip','arcaneShip','skillfulShip','swiftShip'],keys:[key('空弦',6),key('断崖',4),key('白面鸮',5,'recovery'),key('莱恩哈特',5),key('引星棘刺',6),key('妮芙',4),key('缇缇',4,'control')],milestones:[2,3,4,5,6]},
 aegir:{name:'阿戈尔',home:'egirShip',bands:['band_pith','band_ermengard'],side:['raidShip','skillfulShip'],keys:[key('幽灵鲨',7,'terminal'),key('深巡',7,'terminal'),key('歌蕾蒂娅',6,'economy'),key('浊心斯卡蒂',8,'recovery'),key('归溟幽灵鲨',4,'control'),key('斯卡蒂',3,'supply'),key('空弦',6),key('白面鸮',5,'recovery'),key('断崖',4),key('瑕光',5),key('伊内丝',5,'counter')],milestones:[2,3,4,5]},
 sargon:{name:'萨尔贡',home:'sargonShip',bands:['band_pepe'],side:['preciShip'],keys:[key('至简',12,'starter'),key('莎草',5,'starter'),key('缇缇',13,'control'),key('异客',8,'terminal'),key('佩佩',6,'terminal'),key('蕾缪安',5),key('迷迭香',5,'terminal')],milestones:[3,5,6]},
 siracusa:{name:'叙拉古',home:'siracusaShip',bands:['band_chiave'],side:['swiftShip','investShip'],keys:[key('拉普兰德',8),key('普罗旺斯',3,'economy'),key('德克萨斯',3,'economy'),key('伺夜',7,'terminal'),key('忍冬',9),key('琳琅诗怀雅',5,'economy'),key('阿罗玛',7),key('缄默德克萨斯',4,'economy'),key('铃兰',7),key('安洁莉娜',6),key('荒芜拉普兰德',6,'terminal')],milestones:[2,3,4,5,6]},
 yan:{name:'炎',home:'yanShip',bands:['band_duyaoy','band_tuye','band_duyaoye'],side:['arcaneShip','skillfulShip'],keys:[key('小满',7),key('琳琅诗怀雅',10,'economy'),key('夕',12),key('烛煌',7,'terminal'),key('溯光星源',12),key('余',5,'terminal'),key('缪尔赛思',5,'harmony'),key('空弦',4),key('白面鸮',4,'recovery')],milestones:[3,5,6]},
 kazimierz:{name:'卡西米尔',home:'kazimierzShip',bands:['band_emperor'],side:['indomShip','raidShip','preciShip'],keys:[key('砾',12,'sacrificial'),key('瑕光',10),key('远牙',12),key('焰尾',7,'economy'),key('玛恩纳',9,'terminal'),key('耀骑士临光',7,'terminal'),key('史尔特尔',5,'terminal'),key('伊内丝',5,'counter')],milestones:[2,3,4,5,6]},
 kjerag:{name:'谢拉格',home:'kjeragShip',bands:['band_damaztic','band_sciurus'],side:['skillfulShip','preciShip'],keys:[key('空弦',12,'ice-starter'),key('初雪',10),key('耶拉',8,'ice-supply'),key('灵知',9,'control'),key('凛御银灰',12),key('铃兰',9,'ice-supply'),key('隐德来希',6,'ice-starter'),key('白面鸮',4,'recovery')],milestones:[3,4,5,6]},
 laterano:{name:'拉特兰',home:'lateranoShip',bands:['band_paganini'],side:['skillfulShip','preciShip','visiShip'],keys:[key('空弦',10),key('莫斯提马',12),key('圣约送葬人',12),key('白面鸮',6,'recovery'),key('魔王',6,'recovery'),key('蕾缪安',9),key('新约能天使',6,'terminal'),key('送葬人',3,'terminal')],milestones:[3,4,5,6]},
 victoria:{name:'维多利亚',home:'victoriaShip',bands:['band_damaztic','band_harold'],side:['arcaneShip','skillfulShip','preciShip'],keys:[key('刺玫',4),key('薄绿',12),key('号角',12),key('烛煌',12,'terminal'),key('凯瑟琳',5,'economy'),key('风笛',5),key('维娜·维多利亚',8),key('焰影苇草',7,'terminal')],milestones:[3,5,6]},
};
export const BRANCHES={russell:'band_ioleta',dusk:'band_dusk',touch:'band_amedic',amiya:'band_amiya',warfarin:'band_bldsk',muelsyse:'band_mlyss',justin:'band_justin',lee:'band_lmlee',pith:'band_pith',ermengard:'band_ermengard',pepe:'band_pepe',chiave:'band_chiave',duyaoye:'band_duyaoy',emperor:'band_emperor',kjerag:'band_damaztic',sciurus:'band_sciurus',paganini:'band_paganini',victoria:'band_damaztic',harold:'band_harold'};
export const BRANCH_ROUTE={pith:'aegir',ermengard:'aegir',pepe:'sargon',chiave:'siracusa',duyaoye:'yan',emperor:'kazimierz',kjerag:'kjerag',sciurus:'kjerag',paganini:'laterano',victoria:'victoria',harold:'victoria'};
export function routeName(o,options={}){return options.route||BRANCH_ROUTE[options.branch]||({band_pith:'aegir',band_ermengard:'aegir',band_pepe:'sargon',band_chiave:'siracusa',band_duyaoy:'yan',band_duyaoye:'yan',band_emperor:'kazimierz',band_sciurus:'kjerag',band_paganini:'laterano',band_harold:'victoria'}[o.own.bandId])||'mixed';}
export function routeSpec(o,options={}){return ROUTES[routeName(o,options)];}
export function tempoWeights(k){if(!Number.isFinite(k)||k<0||k>1)throw Error('K must be in [0,1]');return{now:1.35-.65*k,future:2.5*k,teaching:Math.max(0,1-k/.35)**2};}
export function resolveBranches(c){
 const taught=Object.values(c.bands).find(b=>/杜[瑶遥]夜/.test(b.name));
 if(taught){BRANCHES.duyaoye=taught.id||Object.keys(c.bands).find(id=>c.bands[id]===taught);ROUTES.yan.bands=[BRANCHES.duyaoye];}
 return BRANCHES;
}
