import { describe, expect, it } from 'vitest';
import { ingredientLineOf } from '@helpers';
import type { RecipeIngredient } from '@models';

/**
 * An ingredient of a recipe, with what a case needs.
 *
 * @param given - the fields that matter to the case.
 * @returns the ingredient.
 */
function ingredient(given: Partial<RecipeIngredient>): RecipeIngredient {
  return { name: 'Flour', wholeOnly: false, aisle: 'shelf', ...given };
}

describe('Given an ingredient of a recipe', () => {
  describe('When the servings are the recipe’s own', () => {
    it.each<[string, Partial<RecipeIngredient>, string]>([
      ['grams as they are', { quantity: 12.5, unit: 'g' }, '12,5 g'],
      ['millilitres as they are', { quantity: 700, unit: 'ml' }, '700 ml'],
      ['litres from a thousand millilitres up', { quantity: 1200, unit: 'ml' }, '1,2 L'],
      ['a range', { quantity: 340, quantityMax: 450, unit: 'g' }, '340–450 g'],
      ['one spoon', { quantity: 1, unit: 'tablespoon' }, '1 cucchiaio'],
      ['more spoons', { quantity: 2.5, unit: 'teaspoon' }, '2½ cucchiaini'],
      ['part of a glass', { quantity: 0.5, unit: 'glass' }, '½ bicchiere'],
      ['pieces, with no word of their own', { quantity: 3 }, '3'],
    ])('Then it writes %s', (_case, given, amount) => {
      expect.assertions(1);

      expect(ingredientLineOf(ingredient(given), 1).amount).toBe(amount);
    });
  });

  it('Then a sum of more recipes is rounded, even when its servings are not others', () => {
    expect.assertions(1);

    expect(ingredientLineOf(ingredient({ quantity: 212.5, unit: 'g' }), 1, false).amount).toBe('215 g');
  });

  describe('When the servings are others', () => {
    it.each<[string, Partial<RecipeIngredient>, number, string]>([
      ['grams go to the nearest 5', { quantity: 100, unit: 'g' }, 1 / 3, '35 g'],
      ['a few grams go to the nearest one', { quantity: 10, unit: 'g' }, 1.25, '13 g'],
      ['grams never become none', { quantity: 1, unit: 'g' }, 0.25, '1 g'],
      ['a range stays one', { quantity: 340, quantityMax: 450, unit: 'g' }, 0.5, '170–225 g'],
      ['a range whose ends read the same is one number', { quantity: 100, quantityMax: 104, unit: 'g' }, 0.5, '50 g'],
      ['a thousand grams are a kilo', { quantity: 500, unit: 'g' }, 2, '1 kg'],
      ['so are the ones that round to it', { quantity: 499, unit: 'g' }, 2, '1 kg'],
      ['a range that gets to a kilo is all in kilos', { quantity: 350, quantityMax: 700, unit: 'g' }, 2, '0,7–1,4 kg'],
      ['spoons go to the fraction a kitchen measures', { quantity: 1, unit: 'tablespoon' }, 0.35, '⅓ cucchiaio'],
      ['a fraction next to a whole number becomes it', { quantity: 1, unit: 'tablespoon' }, 1.95, '2 cucchiai'],
      ['just over one still reads as one', { quantity: 0.7, unit: 'tablespoon' }, 1.5, '1 cucchiaio'],
      ['spoons never become none', { quantity: 0.5, unit: 'teaspoon' }, 0.05, '⅛ cucchiaino'],
      ['what is only whole goes up', { quantity: 1, wholeOnly: true }, 1.5, '2'],
      ['what is only whole stays at least one', { quantity: 1, wholeOnly: true }, 0.5, '1'],
      ['a third of three is one, not two', { quantity: 3, wholeOnly: true }, 1 / 3, '1'],
    ])('Then %s', (_case, given, factor, amount) => {
      expect.assertions(1);

      expect(ingredientLineOf(ingredient(given), factor).amount).toBe(amount);
    });
  });

  describe('When its name changes with the quantity', () => {
    it('Then what is weighed is never one', () => {
      expect.assertions(1);
      const potatoes = ingredient({ name: 'Potato', namePlural: 'Potatoes', quantity: 1000, unit: 'g' });

      expect(ingredientLineOf(potatoes, 1)).toEqual({ name: 'Potatoes', note: undefined, amount: '1 kg' });
    });

    it.each([
      [1, 1, 'Egg'],
      [1, 2, 'Eggs'],
      [2, 0.5, 'Egg'],
    ])('Then %d for %d times the servings reads %s', (quantity, factor, name) => {
      expect.assertions(1);
      const eggs = ingredient({ name: 'Egg', namePlural: 'Eggs', quantity, wholeOnly: true });

      expect(ingredientLineOf(eggs, factor).name).toBe(name);
    });
  });

  describe('When the recipe gives the amount in words, or not at all', () => {
    it('Then the words are the same for any servings', () => {
      expect.assertions(1);
      const salt = ingredient({ name: 'Salt', note: 'Coarse', amountText: 'to taste' });

      expect(ingredientLineOf(salt, 3)).toEqual({ name: 'Salt', note: 'Coarse', amount: 'to taste' });
    });

    it('Then without either the amount is empty', () => {
      expect.assertions(1);

      expect(ingredientLineOf(ingredient({}), 1).amount).toBe('');
    });
  });
});
