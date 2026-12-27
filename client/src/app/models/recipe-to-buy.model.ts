import type { RecipeServings } from './recipe-servings.type';

/** A recipe of the plan to buy for. */
export interface RecipeToBuy extends RecipeServings {
  /** Its title. */
  title: string;
  /** When it is planned, in words: `Lun 28 a pranzo, Gio 31 a cena`. */
  when: string;
}
