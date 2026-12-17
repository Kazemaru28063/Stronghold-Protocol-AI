// The native human UI resolves each selected DIY record before placement.
// Keep the same public records at the action adapter; raw DIY placeholders
// default to ranged and incorrectly allow melee Chen/Clementia on high ground.
export function selfSelectClientData(data,catalog){
 const resolved=Object.fromEntries(Object.entries(catalog.chess).filter(([id])=>/^chess_char_[56]_diy[12]_[ab]$/.test(id)));
 return {...data,chess:{...data.chess,...resolved}};
}
