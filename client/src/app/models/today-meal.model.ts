import type { MealCard } from './meal-card.model';

/** A meal of these days, as Oggi shows it. */
export interface TodayMeal extends MealCard {
  /** When it is, beside today: `ieri a cena`, `oggi a pranzo`, `domani a cena`, `mercoledì a pranzo`. */
  near: string;
}
