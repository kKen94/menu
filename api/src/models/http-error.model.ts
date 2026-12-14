/**
 * The one error body the api sends (ADR 0003): the HTTP status as `code`, the error's name, a message for the caller,
 * and, when a request fails validation, the invalid fields under `errors`.
 */
export interface HttpErrorBody {
  code: number;
  name: string;
  message: string;
  errors?: Record<string, unknown>;
}

/**
 * An error that carries its HTTP status. Code throws one of the subclasses below; the error middleware turns anything
 * else that is thrown into one (helpers/to-http-error.helper.ts) and sends its `toJSON()`.
 *
 * Golden example of a model: a type the api uses inside, with no import from the rest of the api.
 */
export class HttpError extends Error {
  /** The status of the response. */
  readonly statusCode: number;
  /** Details for the caller, such as the invalid fields; `undefined` when there are none. */
  readonly errors: Record<string, unknown> | undefined;

  /**
   * @param statusCode - the status of the response.
   * @param name - the error's name in the body, such as `NotFoundError`.
   * @param message - what the caller reads: never a stack trace or an internal detail.
   * @param errors - details for the caller, such as the invalid fields.
   * @param options - `cause`: the error behind this one, which goes to the log and never to the caller.
   */
  constructor(
    statusCode: number,
    name: string,
    message: string,
    errors?: Record<string, unknown>,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = name;
    this.statusCode = statusCode;
    this.errors = errors;
  }

  /**
   * @returns the body the caller receives.
   */
  toJSON(): HttpErrorBody {
    const body: HttpErrorBody = { code: this.statusCode, name: this.name, message: this.message };
    if (this.errors) body.errors = this.errors;
    return body;
  }
}

/** 400: the request is malformed, or it fails validation. */
export class BadRequestError extends HttpError {
  /**
   * @param message - what is wrong with the request.
   * @param errors - the invalid fields, each with its messages.
   */
  constructor(message: string, errors?: Record<string, unknown>) {
    super(400, 'BadRequestError', message, errors);
  }
}

/** 404: nothing answers this method and path, or what the request names does not exist. */
export class NotFoundError extends HttpError {
  /**
   * @param message - what was not found.
   */
  constructor(message: string) {
    super(404, 'NotFoundError', message);
  }
}

/** 503: something the api needs, such as the database, does not answer. The log gets the cause, the caller does not. */
export class ServiceUnavailableError extends HttpError {
  /**
   * @param message - what does not answer.
   * @param options - `cause`: the error behind it.
   */
  constructor(message: string, options?: ErrorOptions) {
    super(503, 'ServiceUnavailableError', message, undefined, options);
  }
}

/** 500: something failed on the api's side. The caller gets this generic message; the log gets the real error. */
export class InternalServerError extends HttpError {
  constructor() {
    super(500, 'InternalServerError', 'Internal Server Error');
  }
}
