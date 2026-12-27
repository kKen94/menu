import type { TodayMeal } from './today-meal.model';

/** What Oggi shows of the plan. */
export interface TodayMenu {
  /** The meal to cook next; nothing when the seven days have none. */
  next?: TodayMeal;
  /** The ones after it. */
  after: readonly TodayMeal[];
  /** Today's meals that are over. */
  done: readonly TodayMeal[];
  /** Today's meals still to come that have nothing planned. */
  empty: readonly TodayMeal[];
}
