import type { MealChange, PlannedDish, SavedMeal } from '@models';

/**
 * @param changes - the fields that matter to the spec.
 * @returns a dish of a planned meal: a toast that gives no protein, and that nobody has made yet.
 */
export function sampleDish(changes: Partial<PlannedDish> = {}): PlannedDish {
  return {
    id: 'toast',
    title: 'Toast',
    subtitle: null,
    cuisine: null,
    tags: [],
    track: null,
    stimuli: ['hands'],
    audience: 'solo',
    servings: 1,
    totalMinutes: 5,
    lastOutcome: null,
    proteins: [],
    outcome: null,
    ...changes,
  };
}

/**
 * @param changes - the fields that matter to the spec.
 * @returns a planned meal: a toast for one, for lunch on Monday 28 December 2026.
 */
export function sampleMeal(changes: Partial<SavedMeal> = {}): SavedMeal {
  return { day: '2026-12-28', meal: 'lunch', servings: 1, dishes: [sampleDish()], ...changes };
}

/**
 * @param changes - the fields that matter to the spec.
 * @returns what to do with a meal: a toast, for as many as it is for, for lunch on Monday 28 December 2026.
 */
export function sampleChange(changes: Partial<MealChange> = {}): MealChange {
  return { day: '2026-12-28', meal: 'lunch', servings: null, recipes: ['toast'], ...changes };
}
