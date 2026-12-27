import 'reflect-metadata';
import Koa from 'koa';
import { type RoutingControllersOptions, useKoaServer } from 'routing-controllers';
import { CONSTANTS } from '@constants';
import { CONTROLLERS } from '@controllers';
import { MCP_TOOLS } from '@mcp';
import {
  clientMiddleware,
  errorMiddleware,
  jsonBodyMiddleware,
  mcpMiddleware,
  releaseMiddleware,
  requestContextMiddleware,
} from '@middlewares';
import type { AppOptions } from '@models';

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
 * 3. the release that runs, on whatever the ones after it answer;
 * 4. the MCP server on `/mcp`, before routing-controllers, so the SDK reads the request's body itself;
 * 5. the check that a body is JSON, since koa-bodyparser reads forms too;
 * 6. routing-controllers, which adds koa-bodyparser (bodies up to 1 MB: a larger one is a 413) and the routes;
 * 7. the client's build, last, so a route always wins over a page and a request nothing answers still ends in a 404.
 *
 * @param options - the client's build, the MCP server's settings and the release. Without the build the app serves only
 * the api, and without the settings `/mcp` answers 404, as on a developer's machine.
 * @returns a new app: server.ts listens on it, and each spec builds its own.
 */
export function createApp(options: AppOptions = {}): Koa {
  const koa = new Koa();
  koa.use(errorMiddleware);
  koa.use(requestContextMiddleware);
  if (options.release !== undefined) koa.use(releaseMiddleware(options.release));
  if (options.mcp !== undefined) koa.use(mcpMiddleware(options.mcp, MCP_TOOLS));
  koa.use(jsonBodyMiddleware);
  useKoaServer(koa, ROUTING_OPTIONS);
  if (options.clientFiles !== undefined) koa.use(clientMiddleware(options.clientFiles));
  return koa;
}
