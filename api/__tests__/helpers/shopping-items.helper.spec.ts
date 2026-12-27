import { describe, expect, it } from 'vitest';
import { looseShoppingItem, recipeShoppingItems, shoppingListOf } from '@helpers';
import type { LooseShoppingItem } from '@models';
import { sampleIngredient, sampleRecipe } from '../support/sample-recipe.ts';
import { sampleItem } from '../support/sample-shopping.ts';

/** Something to buy by its name alone. */
const BREAD: LooseShoppingItem = { name: 'Bread', amountText: null, aisle: null, note: null };

describe('Given the ingredients of a recipe', () => {
  describe('When they go in the shopping list for the servings of the recipe', () => {
    it('Then each is a line of the recipe, to check when it is usually at home and to buy when it is not', () => {
      expect.assertions(1);
      const recipe = sampleRecipe();
      const [eggs, peas, broth, salt] = recipe.ingredients;
      const forRecipe = { recipeId: 'egg-and-pea-soup', servings: 2 };

      expect(recipeShoppingItems(recipe, 2)).toStrictEqual([
        { ...eggs, ...forRecipe, status: 'to_buy' },
        { ...peas, ...forRecipe, status: 'to_buy' },
        { ...broth, ...forRecipe, status: 'to_check' },
        { ...salt, ...forRecipe, status: 'to_check' },
      ]);
    });

    it('Then what nobody buys is left out', () => {
      expect.assertions(1);
      const water = sampleIngredient({ name: 'Water', aisle: 'not_bought' });
      const recipe = sampleRecipe({ ingredients: [water, sampleIngredient()] });

      expect(recipeShoppingItems(recipe, 2).map(({ name }) => name)).toEqual(['Salt']);
    });
  });

  describe('When they go in for more servings', () => {
    it('Then the quantities grow with them, both ends of a range, and the pack to buy is no longer said', () => {
      expect.assertions(1);

      const items = recipeShoppingItems(sampleRecipe(), 5);

      expect(
        items.map(({ quantity, quantityMax, buyAs, servings }) => [quantity, quantityMax, buyAs, servings]),
      ).toEqual([
        [5, null, null, 5],
        [375, 500, null, 5],
        [expect.closeTo(5 / 6), null, null, 5],
        [null, null, null, 5],
      ]);
    });
  });

  describe('When they go in for fewer', () => {
    it('Then a part of something that comes whole stays a part, and the pack to buy is still enough', () => {
      expect.assertions(1);
      const egg = sampleIngredient({ name: 'Egg', quantity: 1, wholeOnly: true, aisle: 'shelf' });
      const peas = sampleIngredient({ name: 'Peas', quantity: 150, aisle: 'shelf', buyAs: '1 bag' });

      const items = recipeShoppingItems(sampleRecipe({ ingredients: [egg, peas] }), 1);

      expect(items.map(({ quantity, buyAs }) => [quantity, buyAs])).toEqual([
        [0.5, null],
        [75, '1 bag'],
      ]);
    });
  });
});

describe('Given something to buy for no recipe', () => {
  describe('When it goes in the shopping list', () => {
    it('Then it is a line with no recipe and no quantity, and its name without the spaces around it', () => {
      expect.assertions(1);

      expect(
        looseShoppingItem(
          { name: ' Paper towels ', amountText: '2 rolls', aisle: null, note: 'The long ones' },
          undefined,
        ),
      ).toStrictEqual({
        ...sampleIngredient({ name: 'Paper towels', amountText: '2 rolls', aisle: 'shelf', note: 'The long ones' }),
        status: 'to_buy',
        recipeId: null,
        servings: null,
      });
    });

    it.each([
      ['where it was said to be', { ...BREAD, aisle: 'produce' }, 'dairy_and_eggs', 'produce', 'to_buy'],
      ['where the recipes say', BREAD, 'dairy_and_eggs', 'dairy_and_eggs', 'to_buy'],
      ['on the shelves, when nobody says', BREAD, undefined, 'shelf', 'to_buy'],
      [
        'at home, to be checked, when it was said to be there',
        { ...BREAD, aisle: 'at_home' },
        'shelf',
        'at_home',
        'to_check',
      ],
    ] as const)('Then it is %s', (_case, item, usualAisle, aisle, status) => {
      expect.assertions(1);

      expect(looseShoppingItem(item, usualAisle)).toMatchObject({ aisle, status });
    });
  });
});

describe('Given the lines of the shopping list', () => {
  describe('When they are counted', () => {
    it('Then the list says how many wait for what, and keeps them as they are', () => {
      expect.assertions(2);
      const items = [
        sampleItem({ status: 'taken' }),
        sampleItem({ status: 'to_buy' }),
        sampleItem({ status: 'taken' }),
        sampleItem({ status: 'to_check' }),
        sampleItem({ status: 'taken' }),
        sampleItem({ status: 'to_buy' }),
      ];

      expect(shoppingListOf(items)).toStrictEqual({ items, toCheck: 1, toBuy: 2, taken: 3 });
      expect(shoppingListOf([])).toStrictEqual({ items: [], toCheck: 0, toBuy: 0, taken: 0 });
    });
  });
});
