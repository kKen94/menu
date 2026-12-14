import { IsInt, IsString, Min, ValidateNested, ValidationError, validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { toHttpError } from '@helpers';
import { NotFoundError } from '@models';

class StepFixture {
  @IsInt()
  @Min(1)
  minutes!: number;
}

class RecipeFixture {
  @IsString()
  title!: string;

  @ValidateNested({ each: true })
  steps!: StepFixture[];
}

/** What class-validator reports for a recipe with a numeric title and a step of 0 minutes. */
const VALIDATION_ERRORS = validateSync(
  Object.assign(new RecipeFixture(), { title: 42, steps: [Object.assign(new StepFixture(), { minutes: 0 })] }),
);

/** The body the caller gets for those errors, with class-validator's default messages. */
const VALIDATION_BODY = {
  code: 400,
  name: 'BadRequestError',
  message: 'Validation failed',
  errors: {
    validations: {
      title: ['title must be a string'],
      'steps.0.minutes': ['minutes must not be less than 1'],
    },
  },
};

const GENERIC_500 = { code: 500, name: 'InternalServerError', message: 'Internal Server Error' };

describe('Given something thrown while serving a request', () => {
  describe('When it is already an HttpError', () => {
    it('Then it is sent as it is', () => {
      expect.assertions(1);
      const error = new NotFoundError('Cannot GET /api/recipes/7');

      expect(toHttpError(error)).toBe(error);
    });
  });

  describe('When validation failed', () => {
    it('Then the caller gets a 400 with every invalid field, nested ones by their path', () => {
      expect.assertions(1);

      expect(toHttpError(VALIDATION_ERRORS).toJSON()).toEqual(VALIDATION_BODY);
    });

    it('Then a validation error built by hand, without children, is listed too', () => {
      expect.assertions(1);
      const error = Object.assign(new ValidationError(), {
        property: 'title',
        constraints: { isString: 'title must be a string' },
      });

      expect(toHttpError([error]).toJSON()).toEqual({
        ...VALIDATION_BODY,
        errors: { validations: { title: ['title must be a string'] } },
      });
    });

    it('Then the same holds when routing-controllers wraps the errors in its own', () => {
      expect.assertions(1);
      const wrapped = Object.assign(new Error("Invalid body, check 'errors' property for more info."), {
        httpCode: 400,
        errors: VALIDATION_ERRORS,
      });

      expect(toHttpError(wrapped).toJSON()).toEqual(VALIDATION_BODY);
    });
  });

  describe('When it carries a 4xx status', () => {
    it.each(['httpCode', 'status', 'statusCode'])('Then a status in %s is kept, with its message', field => {
      expect.assertions(1);
      const error = Object.assign(new Error('request entity too large'), { [field]: 413 });

      expect(toHttpError(error).toJSON()).toEqual({
        code: 413,
        name: 'PayloadTooLargeError',
        message: 'request entity too large',
      });
    });

    it('Then an empty message is replaced by the status text', () => {
      expect.assertions(1);

      expect(toHttpError(Object.assign(new Error(''), { status: 404 })).toJSON()).toEqual({
        code: 404,
        name: 'NotFoundError',
        message: 'Not Found',
      });
    });

    it('Then a status with no standard text is a plain HttpError', () => {
      expect.assertions(2);

      expect(toHttpError({ status: 499 }).toJSON()).toEqual({ code: 499, name: 'HttpError', message: 'Error' });
      expect(toHttpError(Object.assign(new Error('Client closed the request'), { status: 499 })).toJSON()).toEqual({
        code: 499,
        name: 'HttpError',
        message: 'Client closed the request',
      });
    });
  });

  describe('When it carries a 5xx status', () => {
    it('Then the status is kept, and its message is replaced by the status text', () => {
      expect.assertions(1);
      const error = Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:5432'), { status: 503 });

      expect(toHttpError(error).toJSON()).toEqual({
        code: 503,
        name: 'ServiceUnavailableError',
        message: 'Service Unavailable',
      });
    });
  });

  describe('When it carries no usable status', () => {
    it.each([
      ['an Error', new Error('boom')],
      ['a string', 'boom'],
      ['null', null],
      ['undefined', undefined],
      ['an empty list of validation errors', []],
      ['a success status', { status: 200 }],
      ['a fractional status', { status: 404.5 }],
      ['a status as a string', { status: '404' }],
      ['a status past 599', { status: 600 }],
    ])('Then %s becomes a generic 500', (_case, thrown) => {
      expect.assertions(1);

      expect(toHttpError(thrown).toJSON()).toEqual(GENERIC_500);
    });
  });
});
