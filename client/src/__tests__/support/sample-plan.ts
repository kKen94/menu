import { addDays, mealCardOf } from '@helpers';
import type { Meal, MealCard, Plan, PlannedMeal, RecipeSummary } from '@models';
import { SAMPLE_SUMMARY } from './sample-recipe';

/** The first day of the sample week, a Monday. */
export const MONDAY = '2026-12-28';

/**
 * A recipe to plan, with what a case needs.
 *
 * @param id - its id: its title is the same, in words.
 * @param given - the fields that matter to the case.
 * @returns the recipe.
 */
export function dish(id: string, given: Partial<RecipeSummary> = {}): RecipeSummary {
  const words = id.replaceAll('-', ' ');
  return { ...SAMPLE_SUMMARY, id, title: `${words.charAt(0).toUpperCase()}${words.slice(1)}`, ...given };
}

/**
 * What is planned for a meal.
 *
 * @param servings - for how many people it is.
 * @param dishes - its dishes, the main one first.
 * @returns the meal.
 */
export function planned(servings: number, ...dishes: RecipeSummary[]): PlannedMeal {
  return { servings, dishes };
}

/**
 * Seven days of the plan, as the api answers.
 *
 * @param meals - what is planned, by day and meal; the other meals have nothing.
 * @param from - the first day.
 * @returns the plan.
 */
export function samplePlan(meals: Record<string, Partial<Record<Meal, PlannedMeal>>> = {}, from = MONDAY): Plan {
  return {
    days: Array.from({ length: 7 }, (_day, index) => addDays(from, index)).map(day => ({ day, ...meals[day] })),
    proteins: [
      { food: 'legumes', portions: 1.5, weekly: 3 },
      { food: 'fish', portions: 0, weekly: 2 },
      { food: 'red_meat', portions: 2, weekly: 1 },
    ],
  };
}

/** A meal of the week, with a dish. */
export const SAMPLE_MEAL: MealCard = mealCardOf({ day: MONDAY, meal: 'lunch' }, planned(2, SAMPLE_SUMMARY));
