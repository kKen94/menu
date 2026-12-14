import { randomUUID } from 'node:crypto';
import type { Context, Next } from 'koa';
import { CONSTANTS } from '@constants';
import { logger, runInRequestContext } from '@helpers';

/**
 * Gives the request an id, sends it back in `X-Request-Id`, and serves the request inside a context that stamps the id
 * on every log line. When the response has been sent, it logs one line with the method, the path, the final status and
 * the duration: the status is read then, after the error boundary has set it.
 *
 * @param ctx - the request's Koa context.
 * @param next - the rest of the chain.
 */
export async function requestContextMiddleware(ctx: Context, next: Next): Promise<void> {
  const inbound = ctx.get(CONSTANTS.REQUEST_ID_HEADER);
  const requestId = CONSTANTS.REQUEST_ID_PATTERN.test(inbound) ? inbound : randomUUID();
  ctx.set(CONSTANTS.REQUEST_ID_HEADER, requestId);

  const startedAt = performance.now();
  ctx.res.once('finish', () => {
    const durationMs = Math.round(performance.now() - startedAt);
    logger.http(`${ctx.method} ${ctx.path} ${ctx.status}`, { requestId, durationMs });
  });

  await runInRequestContext({ requestId }, next);
}
