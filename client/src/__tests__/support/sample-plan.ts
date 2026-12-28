import { addDays } from '@helpers';
import type { Meal, Plan, PlannedDish, PlannedMeal } from '@models';
import { MONDAY } from '../mocks/day.mock';
import { SAMPLE_SUMMARY } from '../mocks/recipe.mock';

/**
 * A recipe to plan, with what a case needs.
 *
 * @param id - its id: its title is the same, in words.
 * @param given - the fields that matter to the case.
 * @returns the recipe.
 */
export function dish(id: string, given: Partial<PlannedDish> = {}): PlannedDish {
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
export function planned(servings: number, ...dishes: PlannedDish[]): PlannedMeal {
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
