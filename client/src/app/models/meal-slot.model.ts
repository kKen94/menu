import type { Meal } from './meal.type';

/** The place of a meal in the plan: whatever is planned there, and also when nothing is. */
export interface MealSlot {
  /** Its day, as `YYYY-MM-DD`. */
  day: string;
  /** Which meal of that day. */
  meal: Meal;
}
