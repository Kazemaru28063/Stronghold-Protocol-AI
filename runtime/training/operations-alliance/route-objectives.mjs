import {allianceObjectives} from './objectives.mjs';
export const routeObjectives=(o,c,{route,k,...rest}={})=>allianceObjectives(o,c,{...rest,route,tempoK:k});
