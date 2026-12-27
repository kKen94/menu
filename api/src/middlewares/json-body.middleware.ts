import type { Context, Next } from 'koa';
import { UnsupportedMediaTypeError } from '@models';

/**
 * Lets the routes read JSON alone: a request with a body of another kind gets a 415 before any of them sees it.
 *
 * It is what keeps other sites out of the routes that write (ADR 0018). A page of any site can have the browser send a
 * form here, with no question asked; JSON it sends only after asking, and the api never answers that question.
 *
 * A request that names no type goes on, as a DELETE with `Content-Length: 0` does: if it has a body, koa-bodyparser does
 * not read it, and the route finds it empty.
 *
 * @param ctx - the request's Koa context.
 * @param next - the rest of the chain.
 * @throws UnsupportedMediaTypeError when the body says it is something else than `application/json`.
 */
export async function jsonBodyMiddleware(ctx: Context, next: Next): Promise<void> {
  if (ctx.request.type !== '' && ctx.is('application/json') === false) {
    throw new UnsupportedMediaTypeError('The body of a request is JSON, with Content-Type: application/json');
  }
  await next();
}
