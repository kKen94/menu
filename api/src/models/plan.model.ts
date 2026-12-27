import type { CONSTANTS } from '@constants';
import type { Outcome } from './outcome.model.ts';
import type { RecipeProtein, RecipeSummary } from './recipe.model.ts';

/** A meal of a day. */
type Meal = (typeof CONSTANTS.PLAN.MEALS)[number];

/** Which meal: the day, as `YYYY-MM-DD` (ADR 0014), and which one of that day. */
export interface MealSlot {
  day: string;
  meal: Meal;
}

/** A dish of a meal: its recipe, as a list shows it, with the proteins it gives. */
export interface PlannedDish extends RecipeSummary {
  proteins: RecipeProtein[];
  /** How it turned out that day; `null` until somebody says so. */
  outcome: Outcome | null;
}

/** What is planned for a meal. */
export interface PlannedMeal {
  /** For how many people it is. */
  servings: number;
  /** Its dishes, the main one first: at least one. */
  dishes: PlannedDish[];
}

/** A planned meal, with its place in the plan. */
export interface SavedMeal extends MealSlot, PlannedMeal {}

/** What a meal is from now on, whatever it was before (ADR 0019). */
export interface MealChange extends MealSlot {
  /** For how many people it is; `null` for as many as its main recipe. */
  servings: number | null;
  /** The ids of its recipes, the main one first; with none, nothing is planned for that meal. */
  recipes: string[];
}

/** A day of the plan; a meal with nothing planned is `null`. */
interface PlanDay extends Record<Meal, PlannedMeal | null> {
  day: string;
}

/** How much of a protein food the plan gives one person (S3). */
export interface PlanProtein extends RecipeProtein {
  /** How many portions a week the CREA guidelines suggest. */
  weekly: number;
}

/** Seven days of the plan, one after the other. */
export interface Plan {
  days: PlanDay[];
  /** Every protein food of the guidelines, in their order, also when the plan has none of it. */
  proteins: PlanProtein[];
}
