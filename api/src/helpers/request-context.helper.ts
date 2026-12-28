import type { RequestContext } from '@models';
import { requestStore } from './request-store.helper.ts';

/**
 * Runs code inside a request's context: everything it calls, awaited or not, sees the context through
 * {@link currentRequestId}. The request-context middleware opens it for every request.
 *
 * @param context - the request's context.
 * @param run - the code to run, usually the rest of the middleware chain.
 * @returns what `run` returns.
 */
export function runInRequestContext<T>(context: RequestContext, run: () => T): T {
  return requestStore.run(context, run);
}

/**
 * The id of the request being served, which the logger stamps on every line.
 *
 * @returns the id, or `undefined` outside a request (at startup, in a spec).
 */
export function currentRequestId(): string | undefined {
  return requestStore.getStore()?.requestId;
}
