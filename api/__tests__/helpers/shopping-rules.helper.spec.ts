import { describe, expect, it } from 'vitest';
import { shoppingAdditionProblems, shoppingStatusProblems } from '@helpers';
import type { FieldProblem, LooseShoppingItem, ShoppingAdditions } from '@models';

/**
 * @param changes - the fields that matter to the spec.
 * @returns something to buy that breaks no rule.
 */
function loose(changes: Partial<LooseShoppingItem> = {}): LooseShoppingItem {
  return { name: 'Bread', amountText: null, aisle: null, note: null, ...changes };
}

/**
 * @param problems - the problems found.
 * @returns each as the sentence the caller reads.
 */
function sentences(problems: readonly FieldProblem[]): string[] {
  return problems.map(({ field, problem }) => `${field} ${problem}`);
}

describe('Given the rules on what goes in the shopping list', () => {
  describe('When it follows them', () => {
    it.each<[string, ShoppingAdditions]>([
      ['nothing', { recipes: [], items: [] }],
      ['a recipe for one', { recipes: [{ id: 'ragu', servings: 1 }], items: [] }],
      ['a recipe for twenty', { recipes: [{ id: 'ragu', servings: 20 }], items: [] }],
      ['two things', { recipes: [], items: [loose(), loose({ name: 'Milk', amountText: '1 l', note: 'Fresh' })] }],
      ['a thing with the name of a recipe', { recipes: [{ id: 'bread', servings: 2 }], items: [loose()] }],
    ])('Then %s passes', (_case, additions) => {
      expect.assertions(1);

      expect(shoppingAdditionProblems(additions)).toEqual([]);
    });
  });

  describe('When it does not', () => {
    it('Then every problem is found, each with the place where it is', () => {
      expect.assertions(1);

      expect(
        sentences(
          shoppingAdditionProblems({
            recipes: [
              { id: 'ragu', servings: 0 },
              { id: 'toast', servings: 2 },
              { id: 'ragu', servings: 21 },
              { id: 'soup', servings: 1.5 },
            ],
            items: [
              loose(),
              loose({ name: ' ' }),
              loose({ name: 'Milk', amountText: '', note: ' ' }),
              loose({ name: ' bread' }),
            ],
          }),
        ),
      ).toEqual([
        'recipes.0.servings is 0: the number of servings goes from 1 to 20, in whole numbers',
        'recipes.2.servings is 21: the number of servings goes from 1 to 20, in whole numbers',
        'recipes.3.servings is 1.5: the number of servings goes from 1 to 20, in whole numbers',
        'recipes.2 repeats an earlier one: each goes once',
        'items.1.name is blank: write it, or leave it out',
        'items.2.amountText is blank: write it, or leave it out',
        'items.2.note is blank: write it, or leave it out',
        'items.3 repeats an earlier one: each goes once',
      ]);
    });
  });
});

describe('Given the rules on how some lines are now', () => {
  describe('When each line comes once', () => {
    it('Then they pass, whatever their status', () => {
      expect.assertions(1);

      expect(
        shoppingStatusProblems([
          { id: 1, status: 'taken' },
          { id: 11, status: 'taken' },
          { id: 2, status: 'to_check' },
        ]),
      ).toEqual([]);
    });
  });

  describe('When a line comes twice', () => {
    it('Then the second is a problem, even with the same status', () => {
      expect.assertions(1);

      expect(
        sentences(
          shoppingStatusProblems([
            { id: 1, status: 'taken' },
            { id: 1, status: 'taken' },
          ]),
        ),
      ).toEqual(['items.1 repeats an earlier one: each goes once']);
    });
  });
});
