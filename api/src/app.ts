import 'reflect-metadata';
import Koa from 'koa';
import { type RoutingControllersOptions, useKoaServer } from 'routing-controllers';
import { CONSTANTS } from '@constants';
import { CONTROLLERS } from '@controllers';
import { clientMiddleware, errorMiddleware, requestContextMiddleware } from '@middlewares';
import type { ClientFiles } from '@models';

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
 * 3. routing-controllers, which adds koa-bodyparser (JSON bodies up to 1 MB: a larger one is a 413) and the routes;
 * 4. the client's build, last, so a route always wins over a page and a request nothing answers still ends in a 404.
 *
 * @param clientFiles - the client's build to serve; without it the app serves only the api, as on a developer's machine.
 * @returns a new app: server.ts listens on it, and each spec builds its own.
 */
export function createApp(clientFiles?: ClientFiles): Koa {
  const koa = new Koa();
  koa.use(errorMiddleware);
  koa.use(requestContextMiddleware);
  useKoaServer(koa, ROUTING_OPTIONS);
  if (clientFiles !== undefined) koa.use(clientMiddleware(clientFiles));
  return koa;
}
