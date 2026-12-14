import type { Context, Next } from 'koa';
import { CONSTANTS } from '@constants';
import { causesOf, logger, toHttpError } from '@helpers';
import { NotFoundError } from '@models';

/**
 * The error for a request that leaves the chain with an error status and no body, which Koa would answer in plain text.
 * When nothing answers the method and the path, Koa leaves a 404, and the router a 405 (the path answers other methods,
 * with an Allow header) or a 501 (no route uses the method): all three become one 404, so the caller gets one answer
 * for "this does not exist". Any other status keeps its own.
 *
 * @param ctx - the request's Koa context.
 * @returns the error to send.
 */
function unansweredError(ctx: Context): Error {
  if ([404, 405, 501].includes(ctx.status)) {
    ctx.remove('Allow');
    return new NotFoundError(`Cannot ${ctx.method} ${ctx.path}`);
  }
  return Object.assign(new Error(''), { status: ctx.status });
}

/**
 * The api's error boundary, the first middleware in app.ts. It wraps everything after it (the request context, the body
 * parser routing-controllers adds, the routes), so every failure leaves with the same JSON body (ADR 0003), the status
 * the error carries, and no stack trace.
 *
 * A response with an error status and no body gets the same error body too. The check comes before anything sets a
 * body: in Koa, setting a body turns the status into 200 unless one was set.
 *
 * Golden example of a middleware: a plain Koa function, registered in app.ts, with the work in helpers.
 *
 * @param ctx - the request's Koa context.
 * @param next - the rest of the chain.
 */
export async function errorMiddleware(ctx: Context, next: Next): Promise<void> {
  try {
    await next();
    if (ctx.status >= 400 && ctx.body == null) throw unansweredError(ctx);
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
    ctx.body = httpError.toJSON();
  }
}
