import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { errorInterceptor } from '@interceptors';
import { OutcomeService, PlanService, RecipeService } from '@services';
import { ratedRecipe } from '../support/sample-recipe';

const DAY = '2026-12-27';
const URL = `/api/recipes/lemon-pasta/outcomes/${DAY}`;

describe('Given the outcome service', () => {
  let http: HttpTestingController;
  let outcomes: OutcomeService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    outcomes = TestBed.inject(OutcomeService);
  });

  it.each([
    ['what is said is saved', { rating: 'ok', note: 'Less salt' } as const, 'PUT'],
    ['nothing more to say of it takes back what was said', undefined, 'DELETE'],
  ])('Then of a day %s, and the pages have the recipe as it is now', async (_case, change, method) => {
    expect.assertions(4);
    const rated = ratedRecipe(...(change ? [{ day: DAY, ...change }] : []));
    const take = vi.spyOn(TestBed.inject(RecipeService), 'take');
    const rate = vi.spyOn(TestBed.inject(PlanService), 'rate');

    const saved = outcomes.save('lemon-pasta', { day: DAY, change });
    const asked = http.expectOne(URL);
    asked.flush(rated);

    expect([asked.request.method, asked.request.body]).toEqual([method, change ?? null]);
    await expect(saved).resolves.toBeUndefined();
    expect(take).toHaveBeenCalledExactlyOnceWith(rated);
    expect(rate).toHaveBeenCalledExactlyOnceWith(rated);
  });

  it('Then what does not get through says why, and changes nothing', async () => {
    expect.assertions(2);
    const take = vi.spyOn(TestBed.inject(RecipeService), 'take');

    const saved = outcomes.save('lemon-pasta', { day: DAY, change: { rating: 'good' } });
    http.expectOne(URL).error(new ProgressEvent('error'));

    await expect(saved).resolves.toBe('offline');
    expect(take).not.toHaveBeenCalled();
  });
});
