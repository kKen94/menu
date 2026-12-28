import type { ShoppingItem, ShoppingRow } from '@models';
import { shoppingItem } from '../support/sample-shopping';

/** What a line says of the recipe it is for. */
export const FOR_PASTA: NonNullable<ShoppingItem['recipe']> = { id: 'lemon-pasta', title: 'Lemon pasta', servings: 2 };
export const FOR_PIE: ShoppingItem['recipe'] = { id: 'apple-pie', title: 'Apple pie', servings: 4 };

/** Three lines of the list: one to buy for a recipe, one to buy for nothing in particular, one to look for at home. */
export const FLOUR = shoppingItem({ id: 1, quantity: 200, unit: 'g', recipe: FOR_PASTA });
export const LEMON = shoppingItem({ id: 2, name: 'Lemon', aisle: 'produce' });
export const SALT = shoppingItem({ id: 3, name: 'Salt', aisle: 'at_home', status: 'to_check', recipe: FOR_PASTA });

/** What is in the list already for the pasta, three servings of it, and for the soup. */
export const PASTA_LISTED = shoppingItem({ id: 1, recipe: { ...FOR_PASTA, servings: 3 } });
export const SOUP_LISTED = shoppingItem({ id: 2, recipe: { id: 'leek-soup', title: 'Leek soup', servings: 2 } });

/** Two rows of the page: one to take, made of two lines, and one taken. */
export const LEMONS_ROW: ShoppingRow = {
  key: 'lemon',
  ids: [2, 5],
  name: 'lemons',
  amount: '3',
  detail: 'Unwaxed',
  pressed: false,
};
export const SALT_ROW: ShoppingRow = { key: 'salt', ids: [7], name: 'Salt', amount: '', detail: '', pressed: true };
