// The terminal is selected by the actual player loadout, including archived native-only games.
export function yanPrimary(chess){
 const name='赤刃明霄陈';
 return ['chess_char_5_diy1_a','chess_char_5_diy2_a'].some(id=>chess[id]?.canonicalFullName===name)?name:'烛煌';
}
