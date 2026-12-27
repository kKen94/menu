import type { ShoppingItem } from '@models';

/**
 * A line of the shopping list, with what a case needs.
 *
 * @param given - the fields that matter to the case.
 * @returns the line.
 */
export function shoppingItem(given: Partial<ShoppingItem> = {}): ShoppingItem {
  return { id: 1, name: 'Flour', wholeOnly: false, aisle: 'shelf', status: 'to_buy', ...given };
}

/** What a line says of the recipe it is for. */
export const FOR_PASTA: NonNullable<ShoppingItem['recipe']> = { id: 'lemon-pasta', title: 'Lemon pasta', servings: 2 };
