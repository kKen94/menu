import type { MealCard } from './meal-card.model';

/** A meal of the next seven days, as Oggi shows it. */
export interface TodayMeal extends MealCard {
  /** When it is, beside today: `oggi a cena`, `domani a pranzo`, `mercoledì a cena`. */
  near: string;
}
