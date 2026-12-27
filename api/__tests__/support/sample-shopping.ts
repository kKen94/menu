import type { NewShoppingItem, ShoppingItem } from '@models';
import { sampleIngredient } from './sample-recipe.ts';

/**
 * @param changes - the fields that matter to the spec.
 * @returns a line to save: some bread to buy, for no recipe.
 */
export function sampleNewItem(changes: Partial<NewShoppingItem> = {}): NewShoppingItem {
  return {
    ...sampleIngredient({ name: 'Bread', aisle: 'shelf' }),
    status: 'to_buy',
    recipeId: null,
    servings: null,
    ...changes,
  };
}

/**
 * @param changes - the fields that matter to the spec.
 * @returns a line of the shopping list: some bread to buy, for no recipe.
 */
export function sampleItem(changes: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    ...sampleIngredient({ name: 'Bread', aisle: 'shelf' }),
    id: 1,
    status: 'to_buy',
    recipe: null,
    ...changes,
  };
}
