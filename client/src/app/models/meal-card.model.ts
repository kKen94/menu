import type { MealSlot } from './meal-slot.model';
import type { PlannedDish } from './planned-dish.type';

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
  dishes: readonly PlannedDish[];
  /** The main one; nothing when nothing is planned. */
  main?: PlannedDish;
  /** The other ones. */
  sides: readonly PlannedDish[];
  /** The main dish's facts, on one line: where it comes from and how long it takes. */
  facts: string;
}
