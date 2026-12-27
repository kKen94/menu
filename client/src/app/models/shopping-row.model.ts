/**
 * Something on the shopping list, as its page shows it: one line, or the ones that say the same thing for more than one
 * recipe.
 */
export interface ShoppingRow {
  /** What tells it from the other rows: its name in plain letters. */
  key: string;
  /** The ids of its lines. */
  ids: readonly number[];
  /** Its name, singular or plural as its quantity asks. */
  name: string;
  /** How much to buy; empty when nobody says. */
  amount: string;
  /** What to know about it, in small: the remarks, and the recipes it is for. */
  detail: string;
  /** Whether its button is pressed: it is taken or, when it is usually at home, it is missing there. */
  pressed: boolean;
}
