import type { ShoppingRow } from './shopping-row.model';

/** What to buy in one part of the shop. */
export interface ShoppingGroup {
  /** The name of the place. */
  label: string;
  /** What to buy there, in the order it was added. */
  rows: readonly ShoppingRow[];
}
