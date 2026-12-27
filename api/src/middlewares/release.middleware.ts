import type { Middleware } from 'koa';
import { CONSTANTS } from '@constants';

/**
 * Says on every answer of the api, an error included, which release it comes from: the app learns from any of them that
 * another one is out (ADR 0023). Only under the api's prefix, which the login guards: `/mcp` answers whoever calls it,
 * and nobody outside has to know which code runs here.
 *
 * @param release - the release that runs.
 * @returns the middleware.
 */
export function releaseMiddleware(release: string): Middleware {
  return async (ctx, next) => {
    if (ctx.path.startsWith(`${CONSTANTS.API_PREFIX}/`)) ctx.set(CONSTANTS.RELEASE_HEADER, release);
    await next();
  };
}
