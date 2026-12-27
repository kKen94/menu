import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { errorInterceptor } from '@interceptors';
import type { MealChange, Outcome } from '@models';
import { PlanService } from '@services';
import { MONDAY, dish, planned, samplePlan } from '../support/sample-plan';
import { ratedRecipe } from '../support/sample-recipe';

const EMPTY = samplePlan();
const CHANGED = samplePlan({ [MONDAY]: { lunch: planned(1, dish('leek-soup')) } });
const CHANGE: MealChange = { day: MONDAY, meal: 'lunch', servings: 1, recipes: ['leek-soup'] };

describe('Given the plan service', () => {
  let http: HttpTestingController;
  let plans: PlanService;

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    plans = TestBed.inject(PlanService);
  });

  it('Then a week and the days of Oggi are asked for by their first day, each apart', async () => {
    expect.assertions(2);

    plans.openWeek(MONDAY);
    plans.openDays('2026-12-30');
    await settle();
    http.expectOne('/api/plan?from=2026-12-28').flush(EMPTY);
    http.expectOne('/api/plan?from=2026-12-30').flush(CHANGED);
    await settle();

    expect(plans.week()).toEqual({ value: EMPTY, answered: true, loading: false, problem: undefined });
    expect(plans.days().value).toEqual(CHANGED);
  });

  it('Then a change shows in the week it answers with, and Oggi is brought up to date', async () => {
    expect.assertions(4);
    plans.openWeek(MONDAY);
    plans.openDays(MONDAY);
    await settle();
    for (const request of http.match('/api/plan?from=2026-12-28')) request.flush(EMPTY);
    await settle();

    const changed = plans.change([CHANGE], MONDAY);
    const request = http.expectOne('/api/plan/meals?from=2026-12-28');

    expect([request.request.method, request.request.body]).toEqual(['PATCH', { meals: [CHANGE] }]);

    request.flush(CHANGED);

    await expect(changed).resolves.toBeUndefined();
    expect(plans.week().value).toEqual(CHANGED);

    await settle();

    expect(http.match('/api/plan?from=2026-12-28')).toHaveLength(1);
  });

  it('Then a change made before Oggi was ever opened asks for nothing more', async () => {
    expect.assertions(1);

    const changed = plans.change([CHANGE], MONDAY);
    http.expectOne('/api/plan/meals?from=2026-12-28').flush(CHANGED);
    await changed;
    await settle();

    expect(http.match(() => true)).toEqual([]);
  });

  it('Then a change that does not get through says why, and leaves the week as it was', async () => {
    expect.assertions(2);
    plans.openWeek(MONDAY);
    await settle();
    http.expectOne('/api/plan?from=2026-12-28').flush(EMPTY);
    await settle();

    const changed = plans.change([CHANGE], MONDAY);
    http.expectOne('/api/plan/meals?from=2026-12-28').error(new ProgressEvent('error'));

    await expect(changed).resolves.toBe('offline');
    expect(plans.week().value).toEqual(EMPTY);
  });

  describe('When somebody says how a recipe turned out', () => {
    const OUTCOME: Outcome = { day: MONDAY, rating: 'good' };
    const PASTA = samplePlan({ [MONDAY]: { lunch: planned(1, dish('lemon-pasta')) } });
    const RATED = samplePlan({
      [MONDAY]: { lunch: planned(1, dish('lemon-pasta', { outcome: OUTCOME, lastOutcome: OUTCOME })) },
    });

    it('Then its dishes show it at once, and nothing is asked for', async () => {
      expect.assertions(3);
      plans.openWeek(MONDAY);
      plans.openDays(MONDAY);
      await settle();
      for (const request of http.match('/api/plan?from=2026-12-28')) request.flush(PASTA);
      await settle();

      plans.rate(ratedRecipe(OUTCOME));
      await settle();

      expect(plans.week().value).toEqual(RATED);
      expect(plans.days().value).toEqual(RATED);
      expect(http.match(() => true)).toEqual([]);
    });

    it('Then days that were being brought up to date still are', async () => {
      expect.assertions(2);
      plans.openDays(MONDAY);
      await settle();
      http.expectOne('/api/plan?from=2026-12-28').flush(PASTA);
      await settle();
      plans.openDays(MONDAY);
      await settle();

      plans.rate(ratedRecipe(OUTCOME));
      await settle();

      expect(plans.days().value).toEqual(RATED);
      // The one that was on its way has stopped, and another goes on.
      expect(http.match('/api/plan?from=2026-12-28').map(({ cancelled }) => cancelled)).toEqual([true, false]);
    });

    it('Then a week that is not there yet has nothing to show', async () => {
      expect.assertions(1);
      plans.openWeek('2026-12-21');
      await settle();
      http.expectOne('/api/plan?from=2026-12-21').flush(PASTA);
      await settle();
      plans.openWeek(MONDAY);
      await settle();

      plans.rate(ratedRecipe(OUTCOME));
      await settle();
      http.expectOne('/api/plan?from=2026-12-28').flush(RATED);
      await settle();

      expect(plans.week().value).toEqual(RATED);
    });
  });
});
