import type { Middleware } from 'koa';
import { clientFileFor } from '@helpers';
import type { ClientFiles } from '@models';

/**
 * Serves the client's build: the pages, the scripts, the service worker, the manifest and the icons. app.ts registers it
 * after the routes, so it only sees the requests no route answered, and a request it does not serve goes on to the 404.
 *
 * Every file carries its ETag, its `Cache-Control` (constants.ts) and `X-Content-Type-Options: nosniff`, which stops a
 * browser from guessing a type the api did not send.
 *
 * @param files - the client's build, read at start by `loadClientFiles`.
 * @returns the middleware.
 */
export function clientMiddleware(files: ClientFiles): Middleware {
  return async (ctx, next) => {
    const file = ctx.method === 'GET' || ctx.method === 'HEAD' ? clientFileFor(files, ctx.path) : undefined;
    if (file === undefined) {
      await next();
      return;
    }
    ctx.status = 200;
    ctx.type = file.type;
    ctx.etag = file.etag;
    ctx.set('Cache-Control', file.cacheControl);
    ctx.set('X-Content-Type-Options', 'nosniff');
    if (ctx.fresh) {
      ctx.status = 304;
      return;
    }
    ctx.body = file.body;
  };
}
