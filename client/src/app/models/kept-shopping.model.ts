import type { ShoppingItem } from './shopping-item.type';
import type { ShoppingStatus } from './shopping-status.type';

/** What the phone keeps of the shopping list, to show it and to tick it where there is no network. */
export interface KeptShopping {
  /** The lines, as the api last gave them; left out until it does. */
  items?: readonly ShoppingItem[];
  /** The statuses the person chose and the api does not know yet, by the id of their line. */
  unsent: Readonly<Record<string, ShoppingStatus>>;
}
