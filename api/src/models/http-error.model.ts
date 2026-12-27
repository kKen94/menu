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

/** What an HttpError takes besides its status, name, message and details. */
export interface HttpErrorOptions extends ErrorOptions {
  /** Headers the response carries with the body, such as the `WWW-Authenticate` challenge a 401 must have. */
  headers?: Readonly<Record<string, string>>;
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
  /** Headers the response carries with the body; none for most errors. */
  readonly headers: Readonly<Record<string, string>>;

  /**
   * @param statusCode - the status of the response.
   * @param name - the error's name in the body, such as `NotFoundError`.
   * @param message - what the caller reads: never a stack trace or an internal detail.
   * @param errors - details for the caller, such as the invalid fields.
   * @param options - `cause`: the error behind this one, which goes to the log and never to the caller; `headers`: the
   * headers the response carries.
   */
  constructor(
    statusCode: number,
    name: string,
    message: string,
    errors?: Record<string, unknown>,
    options?: HttpErrorOptions,
  ) {
    super(message, options);
    this.name = name;
    this.statusCode = statusCode;
    this.errors = errors;
    this.headers = options?.headers ?? {};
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

/**
 * 401: the request does not carry the credentials the resource asks for, or carries wrong ones. The response names the
 * scheme to use in `WWW-Authenticate`, as RFC 9110 requires of every 401.
 */
export class UnauthorizedError extends HttpError {
  /**
   * @param message - what is missing or wrong: never the credentials the request carried.
   * @param challenge - the `WWW-Authenticate` value, such as `Bearer`.
   */
  constructor(message: string, challenge: string) {
    super(401, 'UnauthorizedError', message, undefined, { headers: { 'WWW-Authenticate': challenge } });
  }
}

/** 403: the request is understood and refused, whatever credentials it carries. */
export class ForbiddenError extends HttpError {
  /**
   * @param message - why it is refused.
   */
  constructor(message: string) {
    super(403, 'ForbiddenError', message);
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

/** 409: what the request asks for clashes with what is saved, such as a new recipe with an id already taken. */
export class ConflictError extends HttpError {
  /**
   * @param message - what it clashes with, and what to do instead.
   */
  constructor(message: string) {
    super(409, 'ConflictError', message);
  }
}

/** 415: the request's body is of a kind the api does not read. */
export class UnsupportedMediaTypeError extends HttpError {
  /**
   * @param message - which kind it reads.
   */
  constructor(message: string) {
    super(415, 'UnsupportedMediaTypeError', message);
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
