import { STATUS_CODES } from 'node:http';
import { ValidationError } from 'class-validator';
import { BadRequestError, HttpError, InternalServerError } from '@models';

/**
 * Turns anything thrown while serving a request into an HttpError, for the error middleware to send. In order:
 * - an HttpError stays as it is;
 * - class-validator errors, alone or wrapped by routing-controllers, become a 400 with every invalid field and why;
 * - an error that carries a status (`httpCode` from routing-controllers, `status` or `statusCode` from Koa and its body
 *   parser) keeps it; its message is kept only for a 4xx, which describes the caller's own request;
 * - anything else is a 500 with a generic message: the real one goes to the log, never to the caller.
 *
 * @param error - what was thrown.
 * @returns the HttpError to send.
 */
export function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;

  const validationErrors = validationErrorsIn(error);
  if (validationErrors)
    return new BadRequestError('Validation failed', { validations: invalidFields(validationErrors) });

  const status = statusOf(error);
  if (status === undefined) return new InternalServerError();
  // Named after the status text (413 is PayloadTooLargeError); a status with no text is a plain HttpError.
  const statusText = STATUS_CODES[status];
  const name = statusText ? `${statusText.replace(/[^A-Za-z]/g, '')}Error` : 'HttpError';
  const message = status < 500 && error instanceof Error && error.message ? error.message : (statusText ?? 'Error');
  return new HttpError(status, name, message);
}

/**
 * Finds class-validator errors: thrown as they are, or under `errors`, where routing-controllers puts them.
 *
 * @param error - what was thrown.
 * @returns the validation errors, or `undefined` when it is not a validation failure.
 */
function validationErrorsIn(error: unknown): ValidationError[] | undefined {
  const candidates = [error, (error as { errors?: unknown } | null)?.errors];
  return candidates.find(
    (candidate): candidate is ValidationError[] =>
      Array.isArray(candidate) && candidate.length > 0 && candidate.every(entry => entry instanceof ValidationError),
  );
}

/**
 * Lists the invalid fields, nested ones included, by their path in the body.
 *
 * @param errors - the class-validator errors of one level.
 * @param parent - the path of that level: empty at the top.
 * @returns each invalid field's path, such as `steps.0.minutes`, with its messages.
 */
function invalidFields(errors: readonly ValidationError[], parent = ''): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const error of errors) {
    const path = parent ? `${parent}.${error.property}` : error.property;
    if (error.constraints) fields[path] = Object.values(error.constraints);
    Object.assign(fields, invalidFields(error.children ?? [], path));
  }
  return fields;
}

/**
 * Reads the HTTP status a thrown value carries. Only a whole number from 400 to 599 counts, so an unrelated `status`
 * field cannot set a nonsense status.
 *
 * @param error - what was thrown.
 * @returns the status, or `undefined` when it carries none.
 */
function statusOf(error: unknown): number | undefined {
  const fields = error as { httpCode?: unknown; status?: unknown; statusCode?: unknown } | null;
  return [fields?.httpCode, fields?.status, fields?.statusCode].find(
    (value): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 400 && value <= 599,
  );
}
