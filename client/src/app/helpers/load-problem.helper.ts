import { ApiError, type LoadProblem } from '@models';

/**
 * Says why something did not load, from the error the request ended with.
 *
 * @param error - the error, an {@link ApiError} when the request was made; nothing when it did not fail.
 * @returns why, or nothing when it did not fail. A 401 is the login's own answer, once it has expired: the api never
 *   sees that request. Nor does it see one the network loses: that has no answer, which is a 0, or a 504 in the
 *   installed app, where the service worker answers in its place.
 */
export function loadProblemOf(error: Error | undefined): LoadProblem | undefined {
  if (error === undefined) return undefined;
  if (!(error instanceof ApiError)) return 'failed';
  if (error.code === 0 || error.code === 504) return 'offline';
  if (error.code === 401) return 'signed-out';
  return error.code === 404 ? 'missing' : 'failed';
}
