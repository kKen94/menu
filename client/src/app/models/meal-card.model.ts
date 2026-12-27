import type { MealSlot } from './meal-slot.model';
import type { RecipeSummary } from './recipe-summary.type';

/** A meal of the plan, as the pages show it. */
export interface MealCard extends MealSlot {
  /** Which meal it is: `Pranzo`. */
  label: string;
  /** Which one, inside a sentence: `il pranzo di lunedì 28 dicembre`. */
  name: string;
  /** When it is, in a few letters: `Lun 28 a pranzo`. */
  when: string;
  /** The address of its page. */
  path: string;
  /** For how many people it is; 0 when nothing is planned. */
  servings: number;
  /** Its dishes, the main one first; none when nothing is planned. */
  dishes: readonly RecipeSummary[];
  /** The main one; nothing when nothing is planned. */
  main?: RecipeSummary;
  /** The other ones. */
  sides: readonly RecipeSummary[];
  /** The main dish's facts, on one line: where it comes from and how long it takes. */
  facts: string;
}
