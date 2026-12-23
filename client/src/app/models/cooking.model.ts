/** How far the cooking of a recipe is: what is lost if the phone closes the app halfway. */
export interface Cooking {
  /** When it last changed, in milliseconds since 1970. */
  at: number;
  /** The servings chosen; the recipe's own when left out. */
  servings?: number;
  /** The numbers of the steps done, from 1. */
  done: readonly number[];
}
