import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_RELEASE } from '@helpers';
import { releaseInterceptor } from '@interceptors';
import { isAppHeld } from '../support/holds';

const PATH = '/api/recipes';
const RELEASE = { 'X-Release': 'a1b2c3d' };

describe('Given the release interceptor', () => {
  let http: HttpTestingController;

  /**
   * Makes a request, and waits for it to end.
   *
   * @param answer - answers it.
   * @returns what came of it: the body, or the error.
   */
  const ask = (answer: () => void): Promise<unknown> => {
    const ended = firstValueFrom(TestBed.inject(HttpClient).get(PATH)).catch((error: unknown) => error);
    answer();
    return ended;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([releaseInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('Then nobody knows the release of the api before it answers', () => {
    expect.assertions(1);

    expect(TestBed.inject(API_RELEASE)()).toBeUndefined();
  });

  it('Then an answer tells it, and arrives as it was', async () => {
    expect.assertions(2);

    const body = await ask(() => http.expectOne(PATH).flush({ recipes: [] }, { headers: RELEASE }));

    expect(body).toEqual({ recipes: [] });
    expect(TestBed.inject(API_RELEASE)()).toBe('a1b2c3d');
  });

  it('Then a refusal tells it too, and is still a refusal', async () => {
    expect.assertions(2);

    const error = await ask(() =>
      http.expectOne(PATH).flush(null, { status: 404, statusText: 'Not Found', headers: RELEASE }),
    );

    expect(error).toMatchObject({ status: 404 });
    expect(TestBed.inject(API_RELEASE)()).toBe('a1b2c3d');
  });

  it('Then an answer that is not of the api leaves what is known as it is', async () => {
    expect.assertions(1);
    TestBed.inject(API_RELEASE).set('a1b2c3d');

    await ask(() => http.expectOne(PATH).flush('<html>', { status: 401, statusText: 'Unauthorized' }));

    expect(TestBed.inject(API_RELEASE)()).toBe('a1b2c3d');
  });

  it('Then once the network loses one nobody knows it any more', async () => {
    expect.assertions(1);
    TestBed.inject(API_RELEASE).set('a1b2c3d');

    await ask(() => http.expectOne(PATH).error(new ProgressEvent('error')));

    expect(TestBed.inject(API_RELEASE)()).toBeUndefined();
  });

  it('Then the app waits for a change on its way, whether it gets through or not, and not for a question', () => {
    expect.assertions(4);
    const client = TestBed.inject(HttpClient);

    client.get(PATH).subscribe();

    expect(isAppHeld()).toBe(false);

    client.put(PATH, {}).subscribe();
    const lost = client.delete(PATH).subscribe({ error: () => undefined });

    expect(isAppHeld()).toBe(true);

    http.expectOne({ method: 'PUT', url: PATH }).flush({});

    expect(isAppHeld()).toBe(true);

    http.expectOne({ method: 'DELETE', url: PATH }).error(new ProgressEvent('error'));
    lost.unsubscribe();

    expect(isAppHeld()).toBe(false);
  });
});
