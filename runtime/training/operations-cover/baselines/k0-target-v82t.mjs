// K is a duty, not the player's band. K0 inherits the old cover evaluator.
// Emperor's optional later direction must not finance a weaker opening.
export function k0CoverFloor(o,c,plan,ownedCount){
 const late=o.own.bandId==='band_emperor'&&o.own.shop.level>=3;
 if(!late)return Object.fromEntries(Object.keys(plan.targets).map(id=>[id,plan.targets[id]&&ownedCount(id)>=2?2:0]));
 return Object.fromEntries(Object.keys(plan.targets).map(id=>[id,
  !plan.targets[id]?0:id==='steadShip'?Math.min(3,ownedCount(id)):
  id==='deputShip'?Math.min(2,ownedCount(id)):late?0:ownedCount(id)>=2?2:0]));
}

export function k0KazProgress(o,c,pieces,roles,counts){
 const eligible=o.own.bandId==='band_emperor'&&o.own.shop.level>=3;
 if(!eligible)return {value:0,stage:'old-cover',priority:'3坚守2助力'};
 const on=id=>counts[id]?.active&&!counts[id]?.disabled;
 const names=new Set(pieces.map(p=>c.chess[p.id].canonicalFullName));
 const blem=names.has('瑕光'),raid=on('raidShip'),kaz=on('kazimierzShip');
 // Small progress preference only after tier 3. The old immediate role,
 // recovery and three-Guard/two-Support constraints still dominate.
 const progression=(blem?1.2:0)+(blem&&raid?1.2:0)+(blem&&kaz?1.2:0);
 const six=kaz&&counts.kazimierzShip.count>=6;
 // Six-Kaz permission: price the displayed native extra damage, rather than
 // award all six identities a completion prize. No future layers are assumed.
 const bb=c.bonds.kazimierzShip.bb,L=counts.kazimierzShip?.layers||0;
 const bornAtk=Math.min(bb.base_max_atk_when_born+bb.max_atk_when_born_per_stack*L,
  bb.atk_when_born*pieces.length);
 const damageProxy=six?pieces.reduce((v,p)=>{
  const r=c.chess[p.id],x=roles.find(x=>x.uid===p.uid);
  if(!r.bonds.includes('kazimierzShip'))return v;
  return v+(x?.ground||0)*(1+bornAtk)*(bb.pure_atk_scale+(r.stats.blockCnt>0?.35:0));
 },0):0;
 return {value:progression+Math.min(12,damageProxy*2),stage:'optional-233x',
  priority:'先3坚守2助力并补当轮战力，再逐步补2突袭3卡西米尔',
  progression,blem,raid,kaz,six,bornAtk,damageProxy,
  scope:'Bounded public-role proxy; no claim of zero leaks or future stack gains'};
}

export function k0SixPermission(o,a){
 // A later actual six-member roster may compete on current strength. It is
 // never a mandatory shop goal, nor permission for early speculative sales.
 return o.own.bandId==='band_emperor'&&o.own.shop.level>=3&&
  o.public.round>=10&&a.counts.kazimierzShip?.active&&a.counts.kazimierzShip.count>=6&&
  a.components.deficits+a.components.recoveryGap<=.01;
}
