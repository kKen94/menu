import { describe, expect, it } from 'vitest';
import { mealChangeProblems } from '@helpers';
import type { MealChange } from '@models';
import { sampleChange } from '../support/sample-plan.ts';

describe('Given the rules on what a meal of the plan is said to be', () => {
  describe('When it follows them', () => {
    it.each<[string, MealChange[]]>([
      ['a meal for as many as its recipe', [sampleChange()]],
      ['a meal for twenty', [sampleChange({ servings: 20 })]],
      ['a meal with nothing to eat', [sampleChange({ recipes: [] })]],
      ['a meal with a side dish', [sampleChange({ recipes: ['stew', 'toast'] })]],
      ['the two meals of a day', [sampleChange(), sampleChange({ meal: 'dinner' })]],
      ['the same meal of two days', [sampleChange(), sampleChange({ day: '2026-12-29' })]],
    ])('Then %s passes', (_case, changes) => {
      expect.assertions(1);

      expect(mealChangeProblems(changes)).toEqual([]);
    });
  });

  describe('When it does not', () => {
    it('Then every problem is found, each with the place where it is', () => {
      expect.assertions(1);

      const problems = mealChangeProblems([
        sampleChange({ servings: 0 }),
        sampleChange({ day: '2026-02-30', servings: 21 }),
        sampleChange({ recipes: ['stew', 'toast', 'stew'], servings: 1.5 }),
      ]);

      expect(problems.map(({ field, problem }) => `${field} ${problem}`)).toEqual([
        'meals.0.servings is 0: the number of servings goes from 1 to 20, in whole numbers',
        'meals.1.day is not a day: write it as year, month and day, such as "2026-12-28"',
        'meals.1.servings is 21: the number of servings goes from 1 to 20, in whole numbers',
        'meals.2.servings is 1.5: the number of servings goes from 1 to 20, in whole numbers',
        'meals.2.recipes.2 repeats an earlier one: each goes once',
        'meals.2 repeats an earlier one: each goes once',
      ]);
    });
  });
});
