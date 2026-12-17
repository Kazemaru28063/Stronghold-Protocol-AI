import {assets} from '../operations-cover/identity.mjs';
import {pieceBonds} from '../operations-alliance/membership.mjs';

// Versioned public-input adapter for a future small learned scorer. The rule
// teacher is still the decision maker. IDs/UIDs are joins, not numeric features.
// Unknown stock stays masked; a banned pool entry does not disable an already
// active covenant. No sampled future shop or placement feedback is included.
export const INPUT_VERSION='stronghold.strategy-input/3';
const schemas=new WeakMap();
export function strategyInputSchema(c){
 if(schemas.has(c))return schemas.get(c);
 const bondIds=Object.keys(c.bonds).sort(),bands=Object.values(c.bands);
 const mechanicKeys=[...new Set(bands.flatMap(b=>(b.buffs||[]).map(x=>x.key)))].sort();
 const paramKeys=[...new Set(bands.flatMap(b=>(b.buffs||[]).flatMap(x=>Object.keys(x.bb||{}))))].sort();
 const enemyMechanicKeys=[...new Set(Object.values(c.enemies||{}).flatMap(e=>e.acTypes||[]))].sort();
 const equipmentParamKeys=[...new Set(Object.values(c.items||{}).flatMap(e=>Object.keys(e.params||{}).filter(k=>Number.isFinite(e.params[k]))))].sort();
 const out={version:INPUT_VERSION,catalogFingerprint:c.versionFingerprint,bondIds,mechanicKeys,paramKeys,enemyMechanicKeys,equipmentParamKeys,
  contextColumns:['K','round','shopLevel','cash','freeRefreshes','deployCap','ownLp','nextEnemyCount'],
  unitColumns:['tier','elite','maxHp','atk','def','res','attackInterval','attackSpeed','block','canHitFly','spCost','passive','onBoard','equipmentCount','publicRemaining','remainingKnown'],
  bondColumns:['mainPreference','sidePreference','active','count','tier','layers'],
  shopColumns:['price','available','isChess','isItem'],
  enemyColumns:['count','lowerGate','upperGate','flying','elite','boss','maxHp','atk','def','res','moveSpeed','attackInterval','attackSpeed','rangeRadius','ranged','physical','arts','trueDamage','stunImmune','frozenImmune','sleepImmune','catalogKnown']};
 schemas.set(c,out);return out;
}
export function encodeStrategyInputs(o,c,options,profile){
 const schema=strategyInputSchema(c),bondSet=new Set(profile.side),band=c.bands[o.own.bandId];
 const bonds=schema.bondIds.map(id=>{const b=(o.own.bonds||[]).find(x=>x.bondId===id);return[Number(profile.homeId===id),Number(bondSet.has(id)),Number(!!b?.active),b?.count||0,b?.tier||0,b?.layers||0];});
 const rows=assets(o).filter(p=>p.kind==='chess'&&c.chess[p.id]),stock=o.stockEstimate?.remainingById;
 const encodeUnit=p=>{const r=c.chess[p.id],s=r.stats||{},skill=r.skill||{},remaining=stock?.[r.baseId];return{
  uid:p.uid,id:p.id,features:[r.tier,Number(!!r.isGolden),s.maxHp||0,s.atk||0,s.def||0,s.res||0,s.bat||0,s.aspd||0,s.blockCnt||0,Number(!!r.canHitFly),skill.spCost||0,Number(skill.skillType==='PASSIVE'),Number(p.zone==='board'),p.items?.length||0,remaining??0,Number(Number.isFinite(remaining))],
  bonds:schema.bondIds.map(id=>Number(pieceBonds(p,c).includes(id)))};};
 const units=rows.map(encodeUnit);
 // Shop candidates use exactly the same unit columns as held pieces. Their
 // price/availability are separate economic features, never strategic value.
 // Include only public slots; do not sample the next refresh or a reward.
 const encodeItem=(id,extra={})=>{const r=c.items[id];return{id,...extra,
  parameters:schema.equipmentParamKeys.map(k=>Number.isFinite(r?.params?.[k])?r.params[k]:0),
  parameterMask:schema.equipmentParamKeys.map(k=>Number(Number.isFinite(r?.params?.[k]))),
  itemType:r?.itemType||null,canGiveBond:!!r?.canGiveBond,giveBondId:r?.giveBondId||null,catalogKnown:!!r};};
 const shop=o.own.shop.slots.flatMap((s,slot)=>s?[{slot,id:s.id,features:[s.price||0,Number(!s.sold),Number(s.kind==='chess'),Number(s.kind==='item')],
  unit:s.kind==='chess'&&c.chess[s.id]?encodeUnit({id:s.id,kind:'chess',items:[],zone:'shop'}):null,
  item:s.kind==='item'?encodeItem(s.id):null}]:[]);
 const equipment=[...rows.flatMap(p=>(p.items||[]).map(it=>encodeItem(it.id,{uid:it.uid,carrierUid:p.uid}))),
  ...assets(o).filter(p=>p.kind==='item').map(it=>encodeItem(it.id,{uid:it.uid,carrierUid:null}))];
 const mechanics=(band?.buffs||[]).map(b=>({
  key:b.key,presence:schema.mechanicKeys.map(k=>Number(k===b.key)),
  parameters:schema.paramKeys.map(k=>Number.isFinite(b.bb?.[k])?b.bb[k]:0),
  parameterMask:schema.paramKeys.map(k=>Number(Number.isFinite(b.bb?.[k]))),
  categorical:structuredClone(b.bbStr||{})}));
 const enemies=(o.own.nextEnemies||[]).map(e=>{
  const r=c.enemies?.[e.enemyKey],s=r?.stats||{},types=s.dmgTypes||[s.dmgType];
  return{id:e.enemyKey,features:[e.count||1,Number(e.gate==='lower'),Number(e.gate==='upper'),Number(!!e.fly),Number(!!e.elite),Number(!!e.boss),
   s.maxHp||0,s.atk||0,s.def||0,s.res||0,s.moveSpeed||0,s.bat||0,s.aspd||0,s.rangeRadius||0,Number(r?.applyWay==='RANGED'),
   Number(types.includes('phys')),Number(types.includes('arts')),Number(types.includes('true')),Number(!!s.immunities?.stun),Number(!!s.immunities?.frozen),Number(!!s.immunities?.sleep),Number(!!r)],
   mechanics:schema.enemyMechanicKeys.map(k=>Number(r?.acTypes?.includes(k)||false))};
 });
 return{version:INPUT_VERSION,catalogFingerprint:c.versionFingerprint,route:options.route,band:o.own.bandId,
  context:[options.tempoK,o.public.round,o.own.shop.level,o.own.funds,o.own.shop.freeRefreshes||0,o.own.deployCap||8,o.own.lp||0,enemies.reduce((n,e)=>n+e.features[0],0)],
  bondIds:schema.bondIds,bonds,units,shop,equipment,equipmentParamKeys:schema.equipmentParamKeys,mechanics,enemies,enemyMechanicKeys:schema.enemyMechanicKeys,enemyStatsScope:'static-public-catalog-before-wave-modifiers',source:'public-observation-only',learnedScorer:false};
}

