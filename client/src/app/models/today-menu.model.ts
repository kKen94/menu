import type { TodayMeal } from './today-meal.model';

/** What Oggi shows of the plan. */
export interface TodayMenu {
  /** The meal to cook next; nothing when the seven days have none. */
  next?: TodayMeal;
  /** The ones after it. */
  after: readonly TodayMeal[];
  /** The meals of today and of yesterday that are over, the last one first, to say how they turned out. */
  done: readonly TodayMeal[];
  /** Today's meals still to come that have nothing planned. */
  empty: readonly TodayMeal[];
}
