import 'reflect-metadata';
import Koa from 'koa';
import { type RoutingControllersOptions, useKoaServer } from 'routing-controllers';
import { CONSTANTS } from '@constants';
import { CONTROLLERS } from '@controllers';
import { errorMiddleware, requestContextMiddleware } from '@middlewares';

/**
 * How routing-controllers serves the routes. The contract (openapi.ts) is built with the same options, so it has the
 * prefix and the defaults the routes really have.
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

/**
 * Builds the api's Koa app. This is the composition root: the one file that wires the pieces together.
 *
 * The order of the middlewares matters:
 * 1. the error boundary, first, so it also catches what the next ones throw, the body parser included;
 * 2. the request context, which gives the request its id and its log line;
 * 3. routing-controllers, which adds koa-bodyparser (JSON bodies up to 1 MB: a larger one is a 413) and the routes.
 *
 * @returns a new app: server.ts listens on it, and each spec builds its own.
 */
export function createApp(): Koa {
  const koa = new Koa();
  koa.use(errorMiddleware);
  koa.use(requestContextMiddleware);
  return useKoaServer(koa, ROUTING_OPTIONS);
}
