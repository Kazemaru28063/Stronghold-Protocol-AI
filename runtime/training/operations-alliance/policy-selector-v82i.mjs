import * as low from './policy-low-v82i.mjs';
import * as high from './policy-high-v82i.mjs';
import * as original from './policy-v76.mjs';
const choose=o=>o.route==='kazimierz'&&o.tempoK>0?o.tempoK<.5?low:high:original;
export const routeLineup=(o,c,options={})=>choose(options).routeLineup(o,c,options);
export const saleOptions=(o,c,best,options={})=>choose(options).saleOptions(o,c,best,options);
