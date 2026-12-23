import { describe, expect, it } from 'vitest';
import { ApiError } from '@models';
import { loadProblemOf } from '../../app/helpers/load-problem.helper';

describe('Given a request that ended', () => {
  it.each([
    ['nothing, when it did not fail', undefined, undefined],
    ['that no answer came', new ApiError(0, 'NetworkError', 'No answer.'), 'offline'],
    ['the same, when the service worker answers in its place', new ApiError(504, 'HttpError', ''), 'offline'],
    ['that the login has expired', new ApiError(401, 'HttpError', 'Unauthorized.'), 'signed-out'],
    ['that there is no such thing', new ApiError(404, 'NotFoundError', 'No such recipe.'), 'missing'],
    ['that the server failed', new ApiError(503, 'HttpError', 'Unavailable.'), 'failed'],
    ['that something else failed', new Error('A bug.'), 'failed'],
  ])('Then it says %s', (_case, error, problem) => {
    expect.assertions(1);

    expect(loadProblemOf(error)).toBe(problem);
  });
});
