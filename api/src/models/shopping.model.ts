import type { CONSTANTS } from '@constants';
import type { RecipeIngredient } from './recipe.model.ts';

/** What a line of the shopping list waits for: a look at home, to be bought, or nothing once it is taken. */
type ShoppingStatus = (typeof CONSTANTS.SHOPPING.STATUSES)[number];

/** A line of the shopping list (ADR 0018): an ingredient to buy, with the quantity for the servings asked. */
export interface ShoppingItem extends RecipeIngredient {
  /** Never given to another line: one that is added again has a new id, so a tick that arrives late misses it. */
  id: number;
  status: ShoppingStatus;
  /** The recipe it is for, and the servings; `null` for something written by itself. */
  recipe: { id: string; title: string; servings: number } | null;
}

/** A line to save: the database gives it its id. */
export interface NewShoppingItem extends RecipeIngredient {
  status: ShoppingStatus;
  /** The recipe it is for, and the servings: both `null` for something written by itself. */
  recipeId: string | null;
  servings: number | null;
}

/** Something to buy that is for no recipe, such as the paper towels. */
export interface LooseShoppingItem {
  name: string;
  /** How much, in words. */
  amountText: string | null;
  /** Where it is bought; `null` when nobody said, and then it is where the recipes say. */
  aisle: RecipeIngredient['aisle'] | null;
  note: string | null;
}

/** What to put in the shopping list: the ingredients of some recipes, for the servings asked, and other things. */
export interface ShoppingAdditions {
  recipes: { id: string; servings: number }[];
  items: LooseShoppingItem[];
}

/** How a line of the shopping list is now. */
export type ShoppingStatusChange = Pick<ShoppingItem, 'id' | 'status'>;

/** The shopping list, with how many lines wait for what. */
export interface ShoppingList {
  /** The lines, in the order they were added. */
  items: ShoppingItem[];
  toCheck: number;
  toBuy: number;
  taken: number;
}
