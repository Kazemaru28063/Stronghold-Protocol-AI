// Serializable, one-way boundary. No callback may cross into operations.
export const CONTRACT_VERSION='stronghold.strategy-operations/2';
export const VALUE_SCALE='roster-plus-construction-marginal-v2';
export function assertData(value,path='contract'){
 if(typeof value==='function')throw Error(`${path}: strategy callbacks cannot cross the boundary`);
 if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))assertData(v,`${path}.${k}`);
}
export function validateContract(p,expectedVersion=CONTRACT_VERSION){
 if(p?.version!==expectedVersion||p.valueScale!==VALUE_SCALE)throw Error('Unknown strategy contract');
 assertData(p);
 if(!p.frames?.length)throw Error('Missing strategy frames');
 for(const f of p.frames){
  if(!Number.isInteger(f.nextKeyTier)||f.nextKeyTier<1||f.nextKeyTier>6)throw Error('Invalid next key tier');
  if(![-1,0,1].includes(f.refreshControl))throw Error('Invalid refresh directive');
  for(const key of ['currentCoreTier','nextCoreTier'])if(f.search?.[key]!=null&&(!Number.isInteger(f.search[key])||f.search[key]<1||f.search[key]>6))throw Error('Invalid core horizon');
  const blocked=new Set(f.protectedUids),ids=new Set();
  for(const s of f.sales){if(ids.has(s.uid)||blocked.has(s.uid)||!Number.isFinite(s.loss)||s.loss<0)throw Error('Invalid sale sequence');ids.add(s.uid);}
  for(const b of f.purchases)if(!Number.isFinite(b.value)||!Number.isFinite(b.urgency)||b.value<0||b.urgency<0)throw Error('Invalid purchase value');
  if('targetIds'in f||'targetIds'in(f.search||{}))throw Error('Operations receives next tier, not a future key identity set');
 }
 return p;
}
export const purchasePriority=r=>r.urgency*2+r.value;
export function fundingTolerance(r){return Math.max(0,(r?.value||0)*(.35+.65*Math.min(1,(r?.urgency||0)/10)));}


