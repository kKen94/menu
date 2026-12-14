import { NotFoundError } from '@models';

/**
 * The error for a request that leaves the chain with an error status and no body, which Koa would answer in plain text.
 * When nothing answers the method and the path, Koa leaves a 404, and the router a 405 (the path answers other methods)
 * or a 501 (no route uses the method): all three become one 404, so the caller gets one answer for "this does not
 * exist". Any other status keeps its own.
 *
 * @param status - the status the chain left.
 * @param method - the request's method.
 * @param path - the request's path.
 * @returns the error to send: a {@link NotFoundError} for the three statuses above.
 */
export function unansweredError(status: number, method: string, path: string): Error {
  if ([404, 405, 501].includes(status)) return new NotFoundError(`Cannot ${method} ${path}`);
  return Object.assign(new Error(''), { status });
}
