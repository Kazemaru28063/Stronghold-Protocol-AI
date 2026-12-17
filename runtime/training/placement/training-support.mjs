// HP recovery and elemental-gauge recovery are separate resources. Native
// profile/skill parameters determine the latter; ordinary medical HPS is zero.
export function elementSupportPhases(src,r){
 const base=src.pr.heal?.elementHealRatio||0,attack=src.sk.spec.attack||{},on=attack.heal?.elementHealRatio??base,out=[];
 if(base>0)out.push({grid:r.initial,rate:r.stats.atk/r.stats.interval*base,weight:1-r.uptime,count:src.pr.heal.count||1,direct:true});
 if(on>0){const conditional=src.sk.id==='skchr_harold_2'?1+Math.max(0,(src.sk.bb.trait_scale||1)-1)*.5:1;
  out.push({grid:r.active,rate:r.skillStats.atk/r.skillStats.interval*on*conditional,weight:r.uptime,count:src.sk.spec.targeting?.maxTargets||src.pr.heal?.count||1,direct:true});}
 if(src.sk.id==='skchr_agoat2_1'&&src.sk.bb.ep_heal_ratio>0)out.push({grid:r.active,rate:r.skillStats.atk*src.sk.bb.ep_heal_ratio,weight:r.uptime,count:Infinity,direct:false});
 return out;
}
export function supportRate(ph,layout,profiles,i,{contact=1}={}){
 if(!ph.global&&!ph.grid.has(layout[i].key)||profiles[i].noHeal&&ph.kind!=='regen')return 0;
 const possible=layout.filter((pos,k)=>(ph.global||ph.grid.has(pos.key))&&(ph.kind==='regen'||!profiles[k].noHeal)).length;
 const share=ph.count===Infinity?1:Math.max(1,possible/Math.max(1,ph.count||1));
 return ph.rate*ph.weight/share*(['attack','damage'].includes(ph.kind)?contact:1);
}
