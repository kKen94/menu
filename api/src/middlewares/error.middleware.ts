import type { Context, Next } from 'koa';
import { CONSTANTS } from '@constants';
import { causesOf, logger, toHttpError, unansweredError } from '@helpers';
import { NotFoundError } from '@models';

/**
 * The api's error boundary, the first middleware in app.ts. It wraps everything after it (the request context, the body
 * parser routing-controllers adds, the routes), so every failure leaves with the same JSON body (ADR 0003), the status
 * the error carries, and no stack trace.
 *
 * A response with an error status and no body gets the same error body too. The check comes before anything sets a
 * body: in Koa, setting a body turns the status into 200 unless one was set. A response Koa was told not to send
 * (`ctx.respond = false`, the MCP server's) is left alone: whoever wrote it has answered. Every error answer, a route's
 * own included, leaves with `Cache-Control: no-store`, so no cache keeps it, and with the headers its error carries,
 * such as the challenge of a 401. So does the data of a route that says nothing about caches: it can change at any
 * moment.
 *
 * Golden example of a middleware: a plain Koa function, registered in app.ts, with the work in helpers.
 *
 * @param ctx - the request's Koa context.
 * @param next - the rest of the chain.
 */
export async function errorMiddleware(ctx: Context, next: Next): Promise<void> {
  try {
    await next();
    if (ctx.status >= 400 && ctx.body == null && ctx.respond !== false) {
      const error = unansweredError(ctx.status, ctx.method, ctx.path);
      // The router's 405 lists in Allow the methods the path answers: wrong on an answer that says it does not exist.
      if (error instanceof NotFoundError) ctx.remove('Allow');
      throw error;
    }
  } catch (error: unknown) {
    const httpError = toHttpError(error);
    // The request context has closed by now (the throw left it), so the request id is read from the response header
    // the request-context middleware set.
    const requestId = ctx.response.get(CONSTANTS.REQUEST_ID_HEADER) || undefined;
    if (httpError.statusCode >= 500) {
      logger.error('Request failed', {
        requestId,
        status: httpError.statusCode,
        stack: error instanceof Error ? error.stack : String(error),
        ...causesOf(error),
      });
    } else {
      logger.warn(`Request refused: ${httpError.message}`, { requestId, status: httpError.statusCode });
    }
    ctx.status = httpError.statusCode;
    ctx.set(httpError.headers);
    ctx.body = httpError.toJSON();
  }
  const isData = ctx.path.startsWith(`${CONSTANTS.API_PREFIX}/`) && !ctx.response.get('Cache-Control');
  if (ctx.status >= 400 || isData) ctx.set('Cache-Control', CONSTANTS.CACHE_NEVER);
}
