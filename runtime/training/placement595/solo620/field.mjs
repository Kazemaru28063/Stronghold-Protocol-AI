// Legal options only. Use the existing public-wave comparison and its common
// combat seeds. No tag can overrule a better observed chance of survival.
export function withoutMerchants(ps,preferred,members,c,add){
 const name=p=>c.chess[p.id]?.canonicalFullName??c.chess[p.id]?.name;
 const merchants=members.filter(p=>preferred.includes(p.uid)&&name(p)==='琳琅诗怀雅');
 if(merchants.length!==2||(ps.layers.indomShip??0)>=200)return;
 const reserve=members.filter(p=>!preferred.includes(p.uid)&&name(p)!=='琳琅诗怀雅');
 const old=new Set(merchants.map(p=>p.uid));
 const rank=p=>['玛恩纳','耀骑士临光','瑕光','砾','远牙','流星'].includes(name(p))?2:c.chess[p.id]?.isGolden?1:0;
 reserve.sort((a,b)=>rank(b)-rank(a));
 let accepted=0;
 for(let j=1;j<reserve.length&&accepted<4;j++)for(let i=0;i<j&&accepted<4;i++){
  const pair=[reserve[i].uid,reserve[j].uid];
  if(add(preferred.map(id=>old.has(id)?pair.shift():id)))accepted++;
 }
}
export function specialty(scene,preview){
 const route=scene.midCoverDemand?.route;
 const has=name=>scene.roster.some(u=>u.name===name);
 if(route==='siracusa'&&has('阿罗玛')&&preview?.some(e=>!e.fly))return 'control';
 if(route==='kazimierz'&&(scene.layers.indomShip??0)<200&&has('砾')&&!has('琳琅诗怀雅'))return 'redeploy';
 if(route==='yan'&&scene.lp<=12&&has('赤刃明霄陈')&&
   (has('圣聆初雪')||has('余')||has('琳琅诗怀雅'))&&scene.roster.filter(u=>u.name==='塞雷娅').length<2)return 'front';
 if(scene.round<=8&&preview?.some(e=>e.fly)&&scene.roster.filter(u=>['深巡','松果','格雷伊','跃跃','隐现','深靛','流星','空弦','远牙','洛洛'].includes(u.name)).length>=2)return 'air';
}
export function rescueChoice(rows,chosen,scene){
 if(chosen==null)return chosen;
 const hp=scene.lp;
 const losing=rows.every(row=>row.draws.every(([d])=>d>=hp));
 if(!losing)return chosen;
 // Actual loss is capped at remaining HP. For tied wipes compare uncapped
 // leaks and prefer a relevant control/defence option over future economy.
 const total=row=>row.leakCounts.reduce((a,b)=>a+b,0);
 const out=rows.map((r,i)=>({i,role:r.cover,leaks:total(r)})).sort((a,b)=>a.leaks-b.leaks||Number(!!b.role)-Number(!!a.role));
 const best=out[0],fallback=out.find(v=>v.role==='control');
 // With no surviving probe, prefer a control anchor if the party still has
 // enough screening. Normal placement can then move its first-hit tile.
 if(fallback&&fallback.leaks<=best.leaks+rows[chosen].draws.length)return fallback.i;
 return best.leaks<total(rows[chosen])||best.role?best.i:chosen;
}
