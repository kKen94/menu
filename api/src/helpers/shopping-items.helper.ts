import type { LooseShoppingItem, NewShoppingItem, Recipe, ShoppingItem, ShoppingList } from '@models';

/**
 * Turns the ingredients of a recipe into lines of the shopping list. What is usually at home is there to be checked, and
 * what nobody buys, such as water, is left out.
 *
 * A quantity is not rounded, not even that of something that only comes whole: two recipes with half an egg each take
 * one egg, so whoever shows the list rounds it, after adding the lines up.
 *
 * @param recipe - the recipe.
 * @param servings - the servings to buy for.
 * @returns the lines, in the order of the recipe.
 */
export function recipeShoppingItems(recipe: Recipe, servings: number): NewShoppingItem[] {
  const factor = servings / recipe.servings;
  return recipe.ingredients
    .filter(({ aisle }) => aisle !== 'not_bought')
    .map(ingredient => ({
      ...ingredient,
      quantity: ingredient.quantity === null ? null : ingredient.quantity * factor,
      quantityMax: ingredient.quantityMax === null ? null : ingredient.quantityMax * factor,
      // The pack that is enough for the recipe may not be for more servings: then only the quantity says how much.
      buyAs: factor > 1 ? null : ingredient.buyAs,
      status: ingredient.aisle === 'at_home' ? 'to_check' : 'to_buy',
      recipeId: recipe.id,
      servings,
    }));
}

/**
 * Turns something to buy that is for no recipe into a line of the shopping list.
 *
 * @param item - what to buy.
 * @param usualAisle - where the recipes say it is bought, when some have it. Without it, and when nobody said where, it
 * is on the shelves of the supermarket, like most of what is not food.
 * @returns the line.
 */
export function looseShoppingItem(
  { name, amountText, aisle, note }: LooseShoppingItem,
  usualAisle: NewShoppingItem['aisle'] | undefined,
): NewShoppingItem {
  const place = aisle ?? usualAisle ?? 'shelf';
  return {
    name: name.trim(),
    namePlural: null,
    quantity: null,
    quantityMax: null,
    unit: null,
    amountText,
    wholeOnly: false,
    aisle: place,
    buyAs: null,
    note,
    status: place === 'at_home' ? 'to_check' : 'to_buy',
    recipeId: null,
    servings: null,
  };
}

/**
 * Counts the lines of the shopping list by what they wait for.
 *
 * @param items - the lines.
 * @returns the list, with its counts.
 */
export function shoppingListOf(items: ShoppingItem[]): ShoppingList {
  const count = (wanted: ShoppingItem['status']): number => items.filter(({ status }) => status === wanted).length;
  return { items, toCheck: count('to_check'), toBuy: count('to_buy'), taken: count('taken') };
}
