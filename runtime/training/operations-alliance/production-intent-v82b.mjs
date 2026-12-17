import {assets} from '../operations-cover/identity.mjs';
export function productionIntent(o,c,best,demand){
 if(demand.route!=='kazimierz')return null;
 const selected=new Set(best.selectedUids),field=assets(o).filter(p=>p.kind==='chess'&&selected.has(p.uid));
 const layers=id=>o.own.bonds?.find(b=>(b.id||b.bondId)===id)?.layers||0;
 const sacrifice=demand.gravelSacrifice===true;
 const preferredRecipientName=sacrifice&&layers('indomShip')<150?'砾':'瑕光';
 return {version:1,mode:sacrifice?'preserve-production-contact':'clear-with-core',
  producerUids:field.filter(p=>sacrifice&&c.chess[p.id].canonicalFullName==='砾').map(p=>p.uid),
  preferredRecipientName,recipientUids:field.filter(p=>c.chess[p.id].canonicalFullName===preferredRecipientName).map(p=>p.uid),
  terminalUids:field.filter(p=>c.chess[p.id].canonicalFullName==='玛恩纳').map(p=>p.uid),
  raidCatchup:layers('raidShip')<50,helperPriority:demand.helperPriority,
  avoidHealingProducers:sacrifice,avoidPrematureKills:sacrifice,
  scope:'one-way role intent; contact/kill regions resolved from public map; native simulation decides'};
}
