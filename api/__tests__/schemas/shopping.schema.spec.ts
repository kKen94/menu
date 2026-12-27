import { describe, expect, it } from 'vitest';
import { shoppingAdditionsSchema, shoppingCountsSchema } from '@schemas';
import { sampleItem } from '../support/sample-shopping.ts';

describe('Given the schema of what goes in the shopping list', () => {
  describe('When a thing to buy gives its name alone', () => {
    it('Then the rest is empty, and so are the recipes', () => {
      expect.assertions(1);

      expect(shoppingAdditionsSchema.parse({ items: [{ name: 'Bread' }] })).toStrictEqual({
        recipes: [],
        items: [{ name: 'Bread', amountText: null, aisle: null, note: null }],
      });
    });
  });

  describe('When a recipe is given', () => {
    it('Then its servings are asked, never guessed', () => {
      expect.assertions(2);

      expect(shoppingAdditionsSchema.parse({ recipes: [{ id: 'soup', servings: 2 }] })).toStrictEqual({
        recipes: [{ id: 'soup', servings: 2 }],
        items: [],
      });
      expect(shoppingAdditionsSchema.safeParse({ recipes: [{ id: 'soup' }] }).error?.issues).toMatchObject([
        { path: ['recipes', 0, 'servings'] },
      ]);
    });
  });

  describe('When something in it does not exist', () => {
    it.each([
      ['a field of the list', { recipe: [] }, []],
      ['a field of a recipe', { recipes: [{ id: 'soup', servings: 2, title: 'Soup' }] }, ['recipes', 0]],
      ['a field of a thing', { items: [{ name: 'Bread', quantity: 2 }] }, ['items', 0]],
      ['the place of what nobody buys', { items: [{ name: 'Water', aisle: 'not_bought' }] }, ['items', 0, 'aisle']],
    ])('Then %s is refused, with the place where it is', (_case, additions, path) => {
      expect.assertions(1);

      expect(shoppingAdditionsSchema.safeParse(additions).error?.issues).toMatchObject([{ path }]);
    });
  });
});

describe('Given the schema of the counts', () => {
  describe('When a whole list is read through it', () => {
    it('Then the lines are left out', () => {
      expect.assertions(1);

      expect(shoppingCountsSchema.parse({ items: [sampleItem()], toCheck: 1, toBuy: 2, taken: 3 })).toStrictEqual({
        toCheck: 1,
        toBuy: 2,
        taken: 3,
      });
    });
  });
});
