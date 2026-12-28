import { mealCardOf } from '@helpers';
import type { MealCard, MealChange } from '@models';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { MONDAY } from './day.mock';
import { PASTA, SALAD, SOUP } from './dish.mock';
import { SAMPLE_SUMMARY } from './recipe.mock';

// The sample week, from Monday 28 December 2026, with a few meals or none.

export const EMPTY_WEEK = samplePlan();

/** The pasta, for Monday lunch. */
export const PASTA_ON_MONDAY = samplePlan({ [MONDAY]: { lunch: planned(1, PASTA) } });

/** The soup, in its place, and what asks for it. */
export const SOUP_ON_MONDAY = samplePlan({ [MONDAY]: { lunch: planned(1, SOUP) } });
export const SOUP_FOR_MONDAY: MealChange = { day: MONDAY, meal: 'lunch', servings: 1, recipes: ['leek-soup'] };

/** Monday dinner and Tuesday lunch. */
export const TONIGHT_AND_TOMORROW = samplePlan({
  '2026-12-28': { dinner: planned(2, PASTA) },
  '2026-12-29': { lunch: planned(1, SOUP) },
});

/** Monday lunch and Wednesday dinner; then the same week, once the two have changed places. */
export const TWO_MEALS = samplePlan({
  '2026-12-28': { lunch: planned(1, PASTA) },
  '2026-12-30': { dinner: planned(2, SOUP) },
});
export const SWAPPED_MEALS = samplePlan({
  '2026-12-28': { lunch: planned(2, SOUP) },
  '2026-12-30': { dinner: planned(1, PASTA) },
});

/** Where the two are. */
export const MONDAY_LUNCH = { day: '2026-12-28', meal: 'lunch' };
export const WEDNESDAY_DINNER = { day: '2026-12-30', meal: 'dinner' };

/**
 * The place of the second among those of the page where the first is being moved: lunch and dinner of each day, but the
 * meal itself.
 */
export const WEDNESDAY_DINNER_PLACE = 4;

/** Monday lunch and dinner, and the pasta again on Wednesday. */
export const PASTA_TWICE = samplePlan({
  '2026-12-28': { lunch: planned(1, PASTA), dinner: planned(2, SOUP) },
  '2026-12-30': { dinner: planned(2, PASTA) },
});

/** Monday lunch and dinner, Tuesday dinner with a side dish, and the soup again on Thursday. */
export const FULL_WEEK = samplePlan({
  '2026-12-28': { lunch: planned(1, PASTA), dinner: planned(2, SOUP) },
  '2026-12-29': { dinner: planned(2, PASTA, SALAD) },
  '2026-12-31': { lunch: planned(3, SOUP) },
});

/** A meal of the week, with a dish. */
export const SAMPLE_MEAL: MealCard = mealCardOf({ day: MONDAY, meal: 'lunch' }, planned(2, SAMPLE_SUMMARY));

/** A dinner with two side dishes, and a lunch with nothing yet. */
export const TUESDAY_DINNER = mealCardOf(
  { day: '2026-12-29', meal: 'dinner' },
  planned(3, PASTA, SALAD, dish('apple-pie')),
);
export const TUESDAY_LUNCH = mealCardOf({ day: '2026-12-29', meal: 'lunch' });
