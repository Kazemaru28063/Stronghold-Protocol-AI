import * as low from './policy-v51.mjs';
import * as high from './policy-v76.mjs';
const choose=o=>o.route==='kazimierz'&&o.tempoK>0&&o.tempoK<.5?low:high;
export const routeLineup=(o,c,options={})=>choose(options).routeLineup(o,c,options);
export const saleOptions=(o,c,best,options={})=>choose(options).saleOptions(o,c,best,options);
