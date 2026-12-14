import type { HttpErrorDto } from 'dto';

/**
 * A request that failed, in the one shape the error interceptor gives every failure: the api's error body when it
 * answered with one ({@link HttpErrorDto}), the status alone when something else answered, such as a proxy's error page,
 * and code 0 when no answer came.
 */
export class ApiError extends Error {
  /**
   * @param code - the HTTP status; 0 when no answer came.
   * @param name - the kind of error, as the api names it (`NotFoundError`), or `NetworkError` when no answer came.
   * @param message - what went wrong, for the log: the pages write their own words.
   * @param errors - the details of the api's error body, when it has some.
   */
  constructor(
    readonly code: number,
    override readonly name: string,
    message: string,
    readonly errors?: HttpErrorDto['errors'],
  ) {
    super(message);
  }
}
