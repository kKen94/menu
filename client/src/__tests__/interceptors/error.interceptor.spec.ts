import { HttpClient, type HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { errorInterceptor } from '@interceptors';
import { ApiError } from '@models';

/**
 * Makes a request through the error interceptor, and the interceptors after it, and answers it.
 *
 * @param answer - how the test backend answers the request.
 * @param after - the interceptors that run after the error interceptor.
 * @returns what the request failed with.
 */
async function failureOf(
  answer: (http: HttpTestingController) => void,
  after: HttpInterceptorFn[] = [],
): Promise<unknown> {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withInterceptors([errorInterceptor, ...after])), provideHttpClientTesting()],
  });
  const request = firstValueFrom(TestBed.inject(HttpClient).get('/api/recipes'));
  if (after.length === 0) answer(TestBed.inject(HttpTestingController));
  return request.then(
    () => new Error('The request did not fail.'),
    (error: unknown) => error,
  );
}

describe('Given the error interceptor', () => {
  describe('When the api answers with its error body', () => {
    it('Then the request fails with an ApiError that carries the body', async () => {
      expect.assertions(2);

      const error = await failureOf(http =>
        http
          .expectOne('/api/recipes')
          .flush(
            { code: 404, name: 'NotFoundError', message: 'No such recipe.', errors: { id: ['unknown'] } },
            { status: 404, statusText: 'Not Found' },
          ),
      );

      expect(error).toBeInstanceOf(ApiError);
      expect({ ...(error as ApiError), message: (error as ApiError).message }).toEqual({
        code: 404,
        name: 'NotFoundError',
        message: 'No such recipe.',
        errors: { id: ['unknown'] },
      });
    });
  });

  describe('When something else answers, such as a proxy with its own page', () => {
    it.each([
      ['an HTML page', '<html>Bad Gateway</html>'],
      ['an object without the error body', { error: 'bad gateway' }],
      ['nothing', null],
    ])('Then the ApiError keeps the status alone, for %s', async (_case, body) => {
      expect.assertions(3);

      const error = await failureOf(http =>
        http.expectOne('/api/recipes').flush(body, { status: 502, statusText: 'Bad Gateway' }),
      );

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe(502);
      expect((error as ApiError).name).toBe('HttpError');
    });
  });

  describe('When no answer comes', () => {
    it('Then the ApiError has code 0', async () => {
      expect.assertions(3);

      const error = await failureOf(http => http.expectOne('/api/recipes').error(new ProgressEvent('error')));

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe(0);
      expect((error as ApiError).name).toBe('NetworkError');
    });

    it('Then so has one that took too long, whose reason looks like the api’s own error', async () => {
      expect.assertions(1);
      const reason: unknown = new DOMException('signal timed out', 'TimeoutError');

      const error = await failureOf(http => http.expectOne('/api/recipes').error(reason as ProgressEvent));

      expect(error).toMatchObject({ code: 0, name: 'NetworkError' });
    });
  });

  describe('When the request fails with something that is not HTTP', () => {
    it('Then it passes through unchanged', async () => {
      expect.assertions(1);
      const failure = new Error('An interceptor after this one failed.');
      const failing: HttpInterceptorFn = () => throwError(() => failure);

      const error = await failureOf(() => undefined, [failing]);

      expect(error).toBe(failure);
    });
  });
});
