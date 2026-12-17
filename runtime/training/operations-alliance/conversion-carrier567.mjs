// A physical slot and a useful carrier are separate questions. Use the same
// preference for temporary storage, road crafting and the boss feasibility test.
const roles={
 chiave:['荒芜拉普兰德','缄默德克萨斯','安洁莉娜','阿罗玛','忍冬','伺夜'],
 emperor:['玛恩纳','耀骑士临光','远牙','瑕光','砾'],
 duyaoye:['赤刃明霄陈','夕','溯光星源','小满','烛煌'],
 jessica:['克莱门莎','空弦','歌蕾蒂娅','断崖'],
 pith:['克莱门莎','浊心斯卡蒂','歌蕾蒂娅','史尔特尔']
};
export function carrierRank(branch,n,gold,b,road=false){
 if(b==='egirShip'&&['pith','jessica'].includes(branch)){
  const hosts=['空弦','新约能天使','能天使','赤刃明霄陈'];
  const pos=hosts.indexOf(n);
  if(pos>=0)return 130-pos*4+Number(gold)*6;
  if(n==='迷迭香')return -1;
 }
 // Storage is allowed; committing both items to a bench economy unit is not.
 if(branch==='chiave'&&['普罗旺斯','拉普兰德','德克萨斯'].includes(n))return -1;
 const i=roles[branch]?.indexOf(n)??-1;
 if(i<0)return 0;
 if(branch==='chiave'&&b==='kjeragShip'&&road){
  if(n==='忍冬'&&gold)return 150;
  if(n==='安洁莉娜'&&gold)return 145;
 }
 return 100-i*10+Number(gold)*6;
}
