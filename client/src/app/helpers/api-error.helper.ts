import { ApiError, type ApiErrorBody } from '@models';

/**
 * Reads the answer to a failed request, for the error interceptor: the api's error body when it answered with one, the
 * status alone when something else answered, such as a proxy's error page, and code 0 when no answer came.
 *
 * @param status - the answer's status: 0 when no answer came.
 * @param body - the answer's body.
 * @returns the {@link ApiError}.
 */
export function apiErrorOf(status: number, body: unknown): ApiError {
  // Before the body, which is then the browser's own error: the one of a request that took too long reads like the api's.
  if (status === 0) return new ApiError(0, 'NetworkError', 'No answer came: the network or the api is down.');
  if (isErrorBody(body)) return new ApiError(body.code, body.name, body.message, body.errors);
  return new ApiError(status, 'HttpError', `The answer was ${status} without the api's error body.`);
}

/**
 * Whether a response body is the api's error body: something between the app and the api, such as a proxy, can answer
 * with a page of its own.
 *
 * @param body - the body of the failed response.
 * @returns whether it has the error body's three required fields.
 */
function isErrorBody(body: unknown): body is ApiErrorBody {
  if (typeof body !== 'object' || body === null) return false;
  const { code, name, message } = body as Record<string, unknown>;
  return typeof code === 'number' && typeof name === 'string' && typeof message === 'string';
}
