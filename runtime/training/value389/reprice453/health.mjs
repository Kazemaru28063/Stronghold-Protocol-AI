import {readFileSync} from 'node:fs';
const prices=JSON.parse(readFileSync(new URL('./prices.json',import.meta.url)))['0.55'];
export const sellHealthGate=10;
export function healthCost(round,hp,damage){
 if(!Number.isInteger(round)||round<1||round>prices.length||!Number.isInteger(hp)||!Number.isInteger(damage))throw Error('Invalid health price inputs');
 let cost=0;
 for(let spent=0;spent<Math.min(hp,damage);spent++)cost+=prices[round-1][Math.min(20,hp-spent)];
 return cost;
}
