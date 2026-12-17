import {sharedDecision,recordSharedResult} from './planner.mjs';
import {requestDispositions} from './dispositions.mjs';
import {createSharedControllerFactory} from '../operations-common/controller.mjs';
export const createSharedController=createSharedControllerFactory({sharedDecision,recordSharedResult,requestDispositions});
