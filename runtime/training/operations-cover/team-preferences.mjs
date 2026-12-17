// Unknown intent contributes no invented card demand. No private focus/shops.
export function teamPreferences(o,c){return o.public.players.filter(p=>p.playerId!==o.own.playerId&&p.alive!==false).slice(0,3).map(p=>{const core={},accessory={},cards={},evidence=[];
 for(const b of p.bonds||[]){const id=b.id||b.bondId,rec=c.bonds[id];if(!rec||b.off)continue;const n=b.count||0;if(n>0){(rec.isCore?core:accessory)[id]=b.active?1:.35;evidence.push({source:'m.public.players.bonds',id,count:n,confidence:b.active?'observed-active':'observed-members-only'});}}
 const board=o.scoutedBoards.find(x=>x.playerId===p.playerId);for(const u of board?.units||[]){const r=c.chess[u.defId];if(r){cards[r.baseId]=.4;evidence.push({source:'actual-public-scout-board',id:r.baseId,confidence:'owned-does-not-prove-demand-for-more'});}}
 return{playerId:p.playerId,seat:p.seat,bandId:p.bandId,core,accessory,cards,evidence,asOf:o.observationId,unknown:!evidence.length};});}
export function competitionFor(piece,o,c,prefs=teamPreferences(o,c)){
 const r=c.chess[piece.id];if(!r)return 0;const held=[...o.own.board,...o.own.hand,...o.own.temp].filter(p=>p&&c.chess[p.id]?.baseId===r.baseId).length;
 return prefs.reduce((n,p)=>n+Math.max(p.cards[r.baseId]||0,...(r.bonds||[]).map(id=>p.core[id]||p.accessory[id]||0),0),0)*(held?1:.3);
}
