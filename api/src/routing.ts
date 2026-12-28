import type { RoutingControllersOptions } from 'routing-controllers';
import { CONSTANTS } from '@constants';
import { CONTROLLERS } from '@controllers';

/**
 * How routing-controllers serves the routes. The app (app.ts) and the contract (openapi.ts) are built with the same
 * options, so the contract has the prefix and the defaults the routes really have.
 */
export const ROUTING_OPTIONS: RoutingControllersOptions = {
  controllers: CONTROLLERS,
  routePrefix: CONSTANTS.API_PREFIX,
  defaultErrorHandler: false,
  classTransformer: true,
  // routing-controllers starts from `forbidUnknownValues: false` unless it is set here, and then a nested object
  // without `@Type()` reaches the controller unvalidated; `whitelist` with `forbidNonWhitelisted` refuses unknown
  // fields instead of dropping them in silence.
  validation: { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true },
  defaults: { paramOptions: { required: true }, nullResultCode: 404, undefinedResultCode: 204 },
};
